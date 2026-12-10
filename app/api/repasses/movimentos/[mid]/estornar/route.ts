import { usuarioApi } from "@/lib/auth";
import { q1 } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { brl } from "@/lib/format";
import { TIPOS_MOV } from "@/lib/repasses";
import { hojeBR, lancar, registrarRep } from "@/lib/repo-repasses";

/** Nada é apagado do extrato: um lançamento errado é anulado com um lançamento contrário. */
export async function POST(req: Request, c: { params: Promise<{ mid: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const mid = Number((await c.params).mid);
  const m = await q1<{ id: number; conta_id: number; tipo: string; valor: number; descricao: string; solicitacao_id: number | null; estorno_de: number | null }>(
    `SELECT id, conta_id, tipo, valor::float AS valor, descricao, solicitacao_id, estorno_de FROM repasse_movimentos WHERE id = $1`,
    [mid],
  );
  if (!m) return erro("Lançamento não encontrado.", 404);
  if (m.estorno_de) return erro("Este lançamento já é um estorno.");
  if (await q1(`SELECT 1 FROM repasse_movimentos WHERE estorno_de = $1`, [mid])) return erro("Este lançamento já foi estornado.");
  const motivo = String((await corpo(req))?.motivo ?? "").trim().slice(0, 200);
  const tipo = TIPOS_MOV[m.tipo]?.natureza === "credito" ? "ajuste_debito" : "ajuste_credito";
  await lancar(m.conta_id, { data: hojeBR(), tipo, descricao: `Estorno de: ${TIPOS_MOV[m.tipo]?.rotulo ?? m.tipo}${m.descricao ? ` (${m.descricao})` : ""}${motivo ? ` — ${motivo}` : ""}`, valor: m.valor, estorno_de: mid }, u.id);
  await registrarRep(m.conta_id, "Lançamento estornado", `${TIPOS_MOV[m.tipo]?.rotulo}: ${brl(m.valor)}${motivo ? ` · ${motivo}` : ""}`, { uid: u.id, pedido: m.solicitacao_id });
  return ok();
}
