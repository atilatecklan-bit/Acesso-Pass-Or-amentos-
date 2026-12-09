import { usuarioApi } from "@/lib/auth";
import { assinar } from "@/lib/assinar";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { ipDe } from "@/lib/repo-contratos";

/** Assinatura da Acesso Pass (contratada), feita por um administrador logado. */
export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const e = await assinar(Number((await c.params).id), "contratada", await corpo(req), { ip: ipDe(req), ua: req.headers.get("user-agent") ?? "", uid: u.id });
  return e ? erro(e) : ok();
}
