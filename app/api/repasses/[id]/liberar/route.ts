import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { naoAutorizado, ok } from "@/lib/http";
import { brl } from "@/lib/format";
import { registrarRep } from "@/lib/repo-repasses";

/** Libera de uma vez todos os créditos conferidos da conta. */
export async function POST(_req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const r = await q<{ valor: number }>(
    `UPDATE repasse_movimentos SET liberado = TRUE, liberado_em = NOW(), liberado_por = $1 WHERE conta_id = $2 AND NOT liberado RETURNING valor::float AS valor`,
    [u.id, id],
  );
  if (r.length) await registrarRep(id, "Valores liberados pelo financeiro", `${r.length} lançamento(s) · ${brl(r.reduce((t, x) => t + x.valor, 0))}`, { uid: u.id });
  return ok({ liberados: r.length });
}
