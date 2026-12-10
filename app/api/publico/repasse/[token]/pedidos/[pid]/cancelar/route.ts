import { q } from "@/lib/db";
import { erro, ok } from "@/lib/http";
import { acessoLiberado, contaPorToken, lerPedido, registrarRep } from "@/lib/repo-repasses";
import { ipDe } from "@/lib/repo-contratos";

export async function POST(req: Request, c: { params: Promise<{ token: string; pid: string }> }) {
  const { token, pid } = await c.params;
  const conta = await contaPorToken(token);
  if (!conta) return erro("Link inválido.", 404);
  if (!(await acessoLiberado(conta.id))) return erro("Sessão expirada. Digite o PIN de novo.", 401);
  const p = await lerPedido(Number(pid));
  if (!p || p.conta_id !== conta.id) return erro("Pedido não encontrado.", 404);
  if (p.status !== "pendente") return erro("Só dá para cancelar pedidos ainda em análise.");
  await q(`UPDATE repasse_pedidos SET status='cancelado', motivo='Cancelado pelo produtor', decidido_em=NOW() WHERE id=$1`, [p.id]);
  await registrarRep(conta.id, `Pedido nº ${p.numero} cancelado pelo produtor`, "", { pedido: p.id, ip: ipDe(req) });
  return ok();
}
