import { usuarioApi } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";

/** Registra uma versão nova (arquivo já enviado ao armazenamento, ou um link externo). As antigas ficam guardadas. */
export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const l = await q1<{ protegido: boolean }>(`SELECT protegido FROM links WHERE id = $1`, [id]);
  if (!l) return erro("Não encontrado.", 404);
  if (l.protegido && u.papel !== "admin") return erro("Só administradores publicam versões de itens protegidos.", 403);
  const b = await corpo(req);
  const blob = b.blob_url ? String(b.blob_url) : null;
  if (blob && !/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//i.test(blob)) return erro("Arquivo inválido.");
  const ext = b.url_externa ? String(b.url_externa).slice(0, 800) : null;
  if (!blob && !ext) return erro("Envie um arquivo ou informe um link.");
  if (ext && !/^https?:\/\//i.test(ext)) return erro("O link precisa começar com http:// ou https://");
  const r = await q1<{ id: number }>(
    `INSERT INTO link_versoes (link_id, versao, notas, blob_url, url_externa, nome_arquivo, tamanho, criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [id, String(b.versao ?? "").slice(0, 40), String(b.notas ?? "").slice(0, 1000), blob, ext, b.nome_arquivo ? String(b.nome_arquivo).slice(0, 200) : null, Number(b.tamanho) || null, u.id],
  );
  await q(`UPDATE links SET atualizado_em = NOW() WHERE id = $1`, [id]);
  return ok({ id: r!.id });
}
