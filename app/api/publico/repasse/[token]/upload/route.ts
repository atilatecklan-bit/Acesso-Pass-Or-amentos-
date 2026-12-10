import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { acessoLiberado, contaPorToken } from "@/lib/repo-repasses";

/** Upload de nota, boleto ou recibo pelo produtor (só com PIN validado). */
export async function POST(req: Request, c: { params: Promise<{ token: string }> }) {
  const conta = await contaPorToken((await c.params).token);
  if (!conta) return NextResponse.json({ erro: "Link inválido." }, { status: 404 });
  try {
    const body = (await req.json()) as HandleUploadBody;
    const r = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!(await acessoLiberado(conta.id))) throw new Error("Sessão expirada. Digite o PIN de novo.");
        if (!pathname.startsWith(`repasses/${conta.id}/`)) throw new Error("Caminho inválido.");
        return {
          maximumSizeInBytes: 15 * 1024 * 1024,
          allowedContentTypes: ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic"],
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ erro: e.message || "Falha no envio." }, { status: 400 });
  }
}
