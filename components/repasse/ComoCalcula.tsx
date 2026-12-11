import { brl } from "@/lib/format";
import type { InfoVendas } from "@/lib/repo-repasses";

/** Explica, em linguagem simples, de onde sai o valor das vendas do produtor. */
export default function ComoCalcula({ i }: { i: InfoVendas }) {
  if (!i.vendasOnline && !i.pendente) return null;
  return (
    <details className="cartao rp-como">
      <summary><strong>Como chegamos no valor das suas vendas</strong></summary>
      <div className="rp-conta" style={{ marginTop: 10 }}>
        <div><span>Pago pelos compradores no site</span><b>{brl(i.vendasOnline + i.taxa)}</b></div>
        <div><span>Taxa de serviço da Acesso Pass ({i.taxaPct}% — paga pelo comprador, não sai do seu valor)</span><b className="neg">− {brl(i.taxa)}</b></div>
        <div className="sub"><span>Suas vendas</span><b className="pos">{brl(i.vendasOnline)}</b></div>
        {i.pendente > 0 && <div><span>Em aberto: Pix gerados e ainda não pagos (entram quando o comprador pagar; se expirarem, não contam)</span><b className="mudo">{brl(i.pendente)}</b></div>}
      </div>
      <p className="ajuda" style={{ marginTop: 8 }}>
        No relatório da ticketeira, “Valor total” soma pagos e em aberto, e “Discrepância” é a taxa de {i.taxaPct}% mais as cobranças em aberto ou expiradas. Aqui mostramos só o que já foi pago e é seu.
      </p>
    </details>
  );
}
