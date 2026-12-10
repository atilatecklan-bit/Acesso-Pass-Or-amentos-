import { corpo, erro, ok } from "@/lib/http";
import { criarPedido } from "@/lib/pedidos-repasse";
import { acessoLiberado, contaPorToken } from "@/lib/repo-repasses";
import { ipDe } from "@/lib/repo-contratos";
import { origem } from "@/lib/google";

export async function POST(req: Request, c: { params: Promise<{ token: string }> }) {
  const conta = await contaPorToken((await c.params).token);
  if (!conta) return erro("Link inválido.", 404);
  if (!(await acessoLiberado(conta.id))) return erro("Sessão expirada. Digite o PIN de novo.", 401);
  const r = await criarPedido(conta, await corpo(req), { origem: "produtor", ip: ipDe(req), uid: null, base: origem(req) });
  return "erro" in r ? erro(r.erro) : ok(r);
}
