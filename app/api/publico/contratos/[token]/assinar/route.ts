import { assinar } from "@/lib/assinar";
import { corpo, erro, ok } from "@/lib/http";
import { contratoPorToken, ipDe } from "@/lib/repo-contratos";

/** Assinatura do contratante, pelo link enviado (sem login). */
export async function POST(req: Request, c: { params: Promise<{ token: string }> }) {
  const ct = await contratoPorToken((await c.params).token);
  if (!ct) return erro("Link inválido.", 404);
  const e = await assinar(ct.id, "contratante", await corpo(req), { ip: ipDe(req), ua: req.headers.get("user-agent") ?? "", uid: null });
  return e ? erro(e) : ok();
}
