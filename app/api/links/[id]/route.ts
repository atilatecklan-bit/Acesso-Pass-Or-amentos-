import { del } from "@vercel/blob";
import { hashSenha, usuarioApi } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, c: Ctx) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const atual = await q1<{ protegido: boolean }>(`SELECT protegido FROM links WHERE id = $1`, [id]);
  if (!atual) return erro("Não encontrado.", 404);
  if (atual.protegido && u.papel !== "admin") return erro("Só administradores alteram itens protegidos.", 403);
  const b = await corpo(req);
  await q(`UPDATE links SET titulo=$1, categoria=$2, url=CASE WHEN protegido AND $3 = '' THEN url ELSE $3 END, descricao=$4, atualizado_em=NOW() WHERE id=$5`, [
    String(b.titulo ?? "").slice(0, 120) || "Sem nome", String(b.categoria || "Sistemas").slice(0, 60), String(b.url ?? "").slice(0, 600), String(b.descricao ?? "").slice(0, 400), id,
  ]);
  if (u.papel === "admin" && b.protegido !== undefined) {
    if (b.protegido && b.senha && String(b.senha).length < 4) return erro("A senha precisa ter pelo menos 4 caracteres.");
    await q(`UPDATE links SET protegido = $1 WHERE id = $2`, [Boolean(b.protegido), id]);
    if (b.protegido && b.senha) await q(`UPDATE links SET senha_hash = $1 WHERE id = $2`, [await hashSenha(String(b.senha)), id]);
    if (!b.protegido) await q(`UPDATE links SET senha_hash = NULL WHERE id = $1`, [id]);
  }
  return ok();
}

export async function DELETE(_req: Request, c: Ctx) {
  if (!(await usuarioApi(true))) return erro("Só administradores excluem.", 403);
  const id = Number((await c.params).id);
  const arquivos = await q<{ blob_url: string }>(`SELECT blob_url FROM link_versoes WHERE link_id = $1 AND blob_url IS NOT NULL`, [id]);
  if (arquivos.length && process.env.BLOB_READ_WRITE_TOKEN) await del(arquivos.map((a) => a.blob_url)).catch(() => {});
  await q(`DELETE FROM links WHERE id = $1`, [id]);
  return ok();
}
