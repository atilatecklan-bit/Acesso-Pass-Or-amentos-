import { usuarioApi } from "@/lib/auth";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { criarPedido } from "@/lib/pedidos-repasse";
import { lerConta } from "@/lib/repo-repasses";
import { ipDe } from "@/lib/repo-contratos";

/** Pedido lançado pela equipe (quando o produtor pede por telefone/WhatsApp). */
export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const conta = await lerConta(Number((await c.params).id));
  if (!conta) return erro("Conta não encontrada.", 404);
  const r = await criarPedido(conta, await corpo(req), { origem: "painel", ip: ipDe(req), uid: u.id });
  return "erro" in r ? erro(r.erro) : ok(r);
}
