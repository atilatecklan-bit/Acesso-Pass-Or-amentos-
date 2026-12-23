import { usuarioApi } from "@/lib/auth";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { lerConta } from "@/lib/repo-repasses";
import { puxarDoPdv, sincronizarConta } from "@/lib/sincronizar-repasse";

/** Puxa as vendas online e os reembolsos do financeiro do evento e lança só a diferença. */
export async function POST(_req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const conta = await lerConta(Number((await c.params).id));
  if (!conta) return erro("Conta não encontrada.", 404);
  if (!conta.evento_id) return erro("Esta conta não está ligada a um evento.");
  try { await puxarDoPdv(conta.evento_id, true); } catch (e: any) { return erro(`Não consegui ler as vendas no PDV/site: ${e?.message || e}. Nada foi lançado.`, 502); }
  return ok({ feitos: await sincronizarConta(conta.id, conta.evento_id, u.id) });
}
