import { q } from "@/lib/db";
import { erro, ok } from "@/lib/http";
import { origem } from "@/lib/google";
import { TIPOS_PIX } from "@/lib/repasses";
import { acessoLiberado, contaPorToken, registrarRep } from "@/lib/repo-repasses";
import { ipDe } from "@/lib/repo-contratos";
import { avisarEquipe } from "@/lib/notificar";

export async function DELETE(req: Request, c: { params: Promise<{ token: string; cid: string }> }) {
  const { token, cid } = await c.params;
  const conta = await contaPorToken(token);
  if (!conta) return erro("Link inválido.", 404);
  if (!(await acessoLiberado(conta.id))) return erro("Sessão expirada. Digite o PIN de novo.", 401);
  const k = conta.chaves.find((x) => x.id === cid);
  if (!k) return erro("Chave não encontrada.", 404);
  await q(`UPDATE repasse_contas SET chaves = $1::jsonb, atualizado_em = NOW() WHERE id = $2`, [JSON.stringify(conta.chaves.filter((x) => x.id !== cid)), conta.id]);
  const det = `${TIPOS_PIX[k.tipo]} ${k.chave} · ${k.titular}`;
  await registrarRep(conta.id, "Chave Pix removida pelo produtor", det, { ip: ipDe(req) });
  try {
    await avisarEquipe({ titulo: "Chave Pix removida pelo produtor", texto: `${conta.titulo}\n${det}`, url: `/repasses/${conta.id}?aba=config`, base: origem(req) });
  } catch {}
  return ok();
}
