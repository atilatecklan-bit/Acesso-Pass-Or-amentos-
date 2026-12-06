import { usuarioApi, conferirSenha } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { erro, naoAutorizado } from "@/lib/http";

type Ctx = { params: Promise<{ versao: string }> };

async function entregar(id: number, senha: string | null) {
  const v = await q1<any>(
    `SELECT v.id, v.blob_url, v.url_externa, v.nome_arquivo, l.protegido, l.senha_hash, l.titulo, v.versao
     FROM link_versoes v JOIN links l ON l.id = v.link_id WHERE v.id = $1`,
    [id],
  );
  if (!v) return erro("Versão não encontrada.", 404);
  if (v.protegido) {
    if (!v.senha_hash) return pagina("Este programa está protegido, mas a senha de download ainda não foi definida. Peça ao administrador.");
    if (!senha || !(await conferirSenha(senha, v.senha_hash))) return pagina("Senha incorreta.", 403);
  }
  await q(`UPDATE link_versoes SET downloads = downloads + 1 WHERE id = $1`, [id]);
  if (v.url_externa) return Response.redirect(v.url_externa, 303);
  // O arquivo passa pelo sistema: o endereço real nunca aparece para quem baixa.
  const r = await fetch(v.blob_url);
  if (!r.ok || !r.body) return erro("Arquivo indisponível.", 502);
  const nome = (v.nome_arquivo || `${v.titulo} ${v.versao}`).replace(/["\\\r\n]/g, "");
  return new Response(r.body, {
    headers: {
      "Content-Type": r.headers.get("content-type") || "application/octet-stream",
      ...(r.headers.get("content-length") ? { "Content-Length": r.headers.get("content-length")! } : {}),
      "Content-Disposition": `attachment; filename="${nome.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(nome)}`,
      "Cache-Control": "no-store",
    },
  });
}

function pagina(msg: string, status = 400) {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Download</title>
     <body style="font-family:system-ui;padding:40px;text-align:center"><p style="font-size:18px">${msg}</p><p><a href="javascript:history.back()">Voltar</a></p></body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

/** Download sem senha (itens não protegidos). */
export async function GET(_req: Request, c: Ctx) {
  if (!(await usuarioApi())) return naoAutorizado();
  return entregar(Number((await c.params).versao), null);
}

/** Download com senha (formulário). */
export async function POST(req: Request, c: Ctx) {
  if (!(await usuarioApi())) return naoAutorizado();
  const f = await req.formData().catch(() => null);
  return entregar(Number((await c.params).versao), f ? String(f.get("senha") ?? "") : null);
}
