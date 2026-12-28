import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { brl } from "@/lib/format";
import { hojeBR, lancar, lerPedido, registrarRep } from "@/lib/repo-repasses";
import { validarAnexos } from "@/lib/validar-repasse";
import { lerValor, type ParteRepasse } from "@/lib/repasses";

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
    // um pagamento ou várias partes (cada uma saindo de uma conta)
    const brutas: any[] = Array.isArray(b?.partes) && b.partes.length ? b.partes : [{ valor: b?.valor ?? p.valor, data: b?.data, idTransacao: b?.idTransacao, comprovantes: b?.comprovante ? [b.comprovante] : [] }];
    if (brutas.length > 10) return erro("No máximo 10 partes por pagamento.");
    const partes: ParteRepasse[] = [];
    for (const [i, x] of brutas.entries()) {
      const valor = lerValor(x?.valor);
      if (!(valor > 0)) return erro(`Informe o valor da parte ${i + 1}.`);
      const comps = validarAnexos(x?.comprovantes ?? []);
      if (typeof comps === "string") return erro(comps);
      partes.push({
        conta: String(x?.conta ?? "").trim().slice(0, 60),
        valor,
        data: /^\d{4}-\d{2}-\d{2}$/.test(String(x?.data)) ? String(x.data) : hojeBR(),
        idTransacao: String(x?.idTransacao ?? "").trim().slice(0, 80),
        comprovantes: comps,
      });
    }
    const valor = Math.round(partes.reduce((t, x) => t + x.valor, 0) * 100) / 100;
    const ultima = partes.map((x) => x.data).sort().at(-1)!;
    const pago = { data: ultima, valor, idTransacao: partes.map((x) => x.idTransacao).filter(Boolean).join(" · "), comprovante: partes.flatMap((x) => x.comprovantes)[0] ?? null, partes };
    await q(`UPDATE repasse_pedidos SET status='pago', pago=$1::jsonb, decidido_em=NOW(), decidido_por=$2 WHERE id=$3`, [JSON.stringify(pago), u.id, p.id]);
    const quem = p.tipo === "saque" ? `Pedido nº ${p.numero} · Pix para ${p.beneficiario.nome}` : `Pedido nº ${p.numero} · ${p.categoria}: ${p.beneficiario.nome}`;
    for (const [i, x] of partes.entries()) {
      const parte = partes.length > 1 ? ` · parte ${i + 1} de ${partes.length}` : "";
      await lancar(p.conta_id, { data: x.data, tipo: p.tipo === "saque" ? "repasse" : "terceiro", descricao: `${quem}${parte}${x.conta ? ` · saiu da conta ${x.conta}` : ""}`, valor: x.valor, solicitacao: p.id }, u.id);
    }
    const det = partes.map((x) => `${brl(x.valor)}${x.conta ? ` (${x.conta})` : ""} em ${x.data.split("-").reverse().join("/")}${x.idTransacao ? ` · ID ${x.idTransacao}` : ""}`).join(" + ");
    await reg("pago", `${det}${Math.abs(valor - p.valor) > 0.009 ? ` — total ${brl(valor)} (pedido era ${brl(p.valor)})` : ""}`);
    return ok();
  }
  return erro("Ação inválida.");
}
