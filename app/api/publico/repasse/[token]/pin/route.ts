import { conferirSenha } from "@/lib/auth";
import { corpo, erro, ok } from "@/lib/http";
import { contaPorToken, liberarAcesso, pinBloqueado, pinHash, registrarRep } from "@/lib/repo-repasses";
import { ipDe } from "@/lib/repo-contratos";

export async function POST(req: Request, c: { params: Promise<{ token: string }> }) {
  const conta = await contaPorToken((await c.params).token);
  if (!conta) return erro("Link inválido.", 404);
  const ph = await pinHash(conta.id);
  if (!ph) return erro("A Acesso Pass ainda não liberou este link. Fale com a equipe.");
  if (await pinBloqueado(conta.id)) return erro("Muitas tentativas. Aguarde 15 minutos.", 429);
  const pin = String((await corpo(req))?.pin ?? "");
  const ip = ipDe(req);
  if (!/^\d{4,8}$/.test(pin) || !(await conferirSenha(pin, ph))) {
    await registrarRep(conta.id, "PIN incorreto", "", { ip });
    return erro("PIN incorreto.");
  }
  await liberarAcesso(conta.id, ph);
  await registrarRep(conta.id, "Produtor acessou o link", (req.headers.get("user-agent") ?? "").slice(0, 120), { ip });
  return ok();
}
