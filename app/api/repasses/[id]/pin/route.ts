import { hashSenha, usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { registrarRep } from "@/lib/repo-repasses";

export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const pin = String((await corpo(req))?.pin ?? "");
  if (!/^\d{4,8}$/.test(pin)) return erro("O PIN deve ter de 4 a 8 números.");
  if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) return erro("PIN fácil demais. Evite números repetidos ou em sequência.");
  await q(`UPDATE repasse_contas SET pin_hash = $1, atualizado_em = NOW() WHERE id = $2`, [await hashSenha(pin), id]);
  await registrarRep(id, "PIN do produtor definido", "Acessos anteriores foram encerrados", { uid: u.id });
  return ok();
}
