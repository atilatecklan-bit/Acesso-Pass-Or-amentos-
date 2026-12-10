import { randomBytes } from "crypto";
import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { registrarRep } from "@/lib/repo-repasses";

/** Gera um link novo — o anterior para de funcionar. */
export async function POST(_req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const t = randomBytes(24).toString("base64url");
  const r = await q(`UPDATE repasse_contas SET token = $1, atualizado_em = NOW() WHERE id = $2 RETURNING id`, [t, id]);
  if (!r.length) return erro("Conta não encontrada.", 404);
  await registrarRep(id, "Link do produtor trocado", "O link anterior foi desativado", { uid: u.id });
  return ok({ token: t });
}
