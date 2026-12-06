import { usuarioApi } from "@/lib/auth";
import { q1 } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { validarEvento } from "@/lib/validar-evento";

export async function POST(req: Request) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const v = validarEvento(await corpo(req));
  if (typeof v === "string") return erro(v);
  const r = await q1<{ id: number }>(
    `INSERT INTO eventos (nome, data, local, status, proposta_id, site_id, dados, criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8) RETURNING id`,
    [v.nome, v.data, v.local, v.status, v.proposta_id, v.site_id, JSON.stringify(v.dados), u.id],
  );
  return ok({ id: r!.id });
}
