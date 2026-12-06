import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { usuarioApi } from "@/lib/auth";

/** Gera a autorização para o navegador enviar o arquivo direto ao armazenamento (aceita arquivos grandes). */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const r = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => {
        const u = await usuarioApi();
        if (!u) throw new Error("Sessão expirada. Entre de novo.");
        return { maximumSizeInBytes: 500 * 1024 * 1024, addRandomSuffix: true, tokenPayload: JSON.stringify({ uid: u.id }) };
      },
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ erro: e.message || "Falha no envio." }, { status: 400 });
  }
}
