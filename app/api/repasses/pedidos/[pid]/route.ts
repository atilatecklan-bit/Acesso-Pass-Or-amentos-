import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { brl } from "@/lib/format";
import { hojeBR, lancar, lerPedido, registrarRep } from "@/lib/repo-repasses";
import { validarAnexos } from "@/lib/validar-repasse";

/** Ações da Acesso Pass sobre um pedido: aprovar, recusar, cancelar, marcar como pago. */
export async function POST(req: Request, c: { params: Promise<{ pid: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const p = await lerPedido(Number((await c.params).pid));
  if (!p) return erro("Pedido não encontrado.", 404);
  const b = await corpo(req);
  const acao = String(b?.acao ?? "");
  const aberto = p.status === "pendente" || p.status === "aprovado";
  const reg = (a: string, d = "") => registrarRep(p.conta_id, `Pedido nº ${p.numero} ${a}`, d, { pedido: p.id, uid: u.id });

  if (acao === "aprovar") {
    if (p.status !== "pendente") return erro("Só pedidos em análise podem ser aprovados.");
    await q(`UPDATE repasse_pedidos SET status='aprovado', decidido_em=NOW(), decidido_por=$1 WHERE id=$2`, [u.id, p.id]);
    await reg("aprovado", brl(p.valor));
    return ok();
  }
  if (acao === "recusar" || acao === "cancelar") {
    if (!aberto) return erro("Este pedido já foi concluído.");
    const motivo = String(b?.motivo ?? "").trim().slice(0, 500);
    if (acao === "recusar" && !motivo) return erro("Informe o motivo — o produtor vai ver.");
    await q(`UPDATE repasse_pedidos SET status=$1, motivo=$2, decidido_em=NOW(), decidido_por=$3 WHERE id=$4`, [acao === "recusar" ? "recusado" : "cancelado", motivo, u.id, p.id]);
    await reg(acao === "recusar" ? "recusado" : "cancelado", motivo);
    return ok();
  }
  if (acao === "pagar") {
    if (!aberto) return erro("Este pedido já foi concluído.");
    const valor = Math.round(Number(b?.valor ?? p.valor) * 100) / 100;
    if (!Number.isFinite(valor) || valor <= 0) return erro("Valor pago inválido.");
    const data = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.data)) ? String(b.data) : hojeBR();
    const comp = validarAnexos(b?.comprovante ? [b.comprovante] : []);
    if (typeof comp === "string") return erro(comp);
    const pago = { data, valor, idTransacao: String(b?.idTransacao ?? "").trim().slice(0, 80), comprovante: comp[0] ?? null };
    await q(`UPDATE repasse_pedidos SET status='pago', pago=$1::jsonb, decidido_em=NOW(), decidido_por=$2 WHERE id=$3`, [JSON.stringify(pago), u.id, p.id]);
    const quem = p.tipo === "saque" ? `Pedido nº ${p.numero} · Pix para ${p.beneficiario.nome}` : `Pedido nº ${p.numero} · ${p.categoria}: ${p.beneficiario.nome}`;
    await lancar(p.conta_id, { data, tipo: p.tipo === "saque" ? "repasse" : "terceiro", descricao: quem, valor, solicitacao: p.id }, u.id);
    await reg("pago", `${brl(valor)} em ${data.split("-").reverse().join("/")}${pago.idTransacao ? ` · ID ${pago.idTransacao}` : ""}${valor !== p.valor ? ` (pedido era ${brl(p.valor)})` : ""}`);
    return ok();
  }
  return erro("Ação inválida.");
}
