import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { brl } from "@/lib/format";
import { TIPOS_MOV } from "@/lib/repasses";
import { registrarRep } from "@/lib/repo-repasses";

/** Financeiro conferiu o crédito: passa a contar no disponível do produtor. */
export async function POST(_req: Request, c: { params: Promise<{ mid: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const r = await q<{ conta_id: number; tipo: string; valor: number; descricao: string }>(
    `UPDATE repasse_movimentos SET liberado = TRUE, liberado_em = NOW(), liberado_por = $1 WHERE id = $2 AND NOT liberado
     RETURNING conta_id, tipo, valor::float AS valor, descricao`,
    [u.id, Number((await c.params).mid)],
  );
  if (!r.length) return erro("Lançamento não encontrado ou já liberado.");
  const m = r[0];
  await registrarRep(m.conta_id, "Valor liberado pelo financeiro", `${TIPOS_MOV[m.tipo]?.rotulo ?? m.tipo}: ${brl(m.valor)}${m.descricao ? ` · ${m.descricao}` : ""}`, { uid: u.id });
  return ok();
}
