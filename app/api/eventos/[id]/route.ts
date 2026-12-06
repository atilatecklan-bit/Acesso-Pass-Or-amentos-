import { usuarioApi } from "@/lib/auth";
import { q, q1, json } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { validarEvento } from "@/lib/validar-evento";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, c: Ctx) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const b = await corpo(req);
  const v = validarEvento(b);
  if (typeof v === "string") return erro(v);
  // Colaborador não mexe no financeiro, e um envio sem financeiro não apaga o que está salvo.
  if (u.papel !== "admin" || !b?.dados?.financeiro) {
    const atual = await q1<{ dados: unknown }>(`SELECT dados FROM eventos WHERE id = $1`, [id]);
    if (atual) v.dados.financeiro = json<any>(atual.dados)?.financeiro ?? v.dados.financeiro;
  }
  const r = await q1(
    `UPDATE eventos SET nome=$1, data=$2, local=$3, status=$4, proposta_id=$5, site_id=$6, dados=$7::jsonb, atualizado_em=NOW() WHERE id=$8 RETURNING id`,
    [v.nome, v.data, v.local, v.status, v.proposta_id, v.site_id, JSON.stringify(v.dados), id],
  );
  if (!r) return erro("Evento não encontrado.", 404);
  return ok();
}

export async function DELETE(_req: Request, c: Ctx) {
  if (!(await usuarioApi(true))) return erro("Só administradores podem excluir eventos.", 403);
  await q(`DELETE FROM eventos WHERE id = $1`, [Number((await c.params).id)]);
  return ok();
}
