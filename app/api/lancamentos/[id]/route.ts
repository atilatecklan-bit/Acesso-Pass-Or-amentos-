import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, ok } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, c: Ctx) {
  if (!(await usuarioApi(true))) return erro("Só administradores.", 403);
  const b = await corpo(req);
  if (b.pago !== undefined) await q(`UPDATE lancamentos SET pago = $1 WHERE id = $2`, [Boolean(b.pago), Number((await c.params).id)]);
  return ok();
}

export async function DELETE(_req: Request, c: Ctx) {
  if (!(await usuarioApi(true))) return erro("Só administradores.", 403);
  await q(`DELETE FROM lancamentos WHERE id = $1`, [Number((await c.params).id)]);
  return ok();
}
