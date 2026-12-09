import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { lerContrato, registrar } from "@/lib/repo-contratos";

export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const ct = await lerContrato(id);
  if (!ct) return erro("Contrato não encontrado.", 404);
  const { motivo } = await corpo(req);
  await q(`UPDATE contratos SET status = 'cancelado', atualizado_em = NOW() WHERE id = $1`, [id]);
  await registrar(id, "Cancelado", String(motivo || "").slice(0, 300), "", u.id);
  return ok();
}
