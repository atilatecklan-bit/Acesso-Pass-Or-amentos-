import { brl, dataBR } from "@/lib/format";
import type { Resumo } from "@/lib/repasses";

/** Cartões do saldo, com a conta explicada passo a passo. */
export default function ResumoRepasse({ r, compacto }: { r: Resumo; compacto?: boolean }) {
  return (
    <div className="rp-resumo">
      <div className={`rp-disp ${r.produtorDeve > 0 ? "deve" : ""}`}>
        {r.produtorDeve > 0 ? (
          <>
            <span>Valor a pagar à Acesso Pass</span>
            <strong>{brl(r.produtorDeve)}</strong>
            <small>O saldo não cobre o que é da Acesso Pass</small>
          </>
        ) : (
          <>
            <span>Disponível para pedir agora</span>
            <strong>{brl(r.disponivel)}</strong>
            {r.reservaLiberaEm && r.reservaSeguranca > 0.009 && <small>+ {brl(r.reservaSeguranca)} da reserva liberados em {dataBR(r.reservaLiberaEm)}</small>}
          </>
        )}
      </div>
      {!compacto && (
        <div className="rp-conta">
          <div><span>Vendas</span><b className="pos">{brl(r.vendas)}</b></div>
          {r.creditos - r.vendas > 0.009 && <div><span>Outros créditos</span><b className="pos">+ {brl(r.creditos - r.vendas)}</b></div>}
          {r.descontos > 0.009 && <div><span>Descontos (orçamento, taxas, reembolsos)</span><b className="neg">− {brl(r.descontos)}</b></div>}
          {r.repassado > 0.009 && <div><span>Já repassado / pago a terceiros</span><b className="neg">− {brl(r.repassado)}</b></div>}
          <div className="sub"><span>Saldo do evento</span><b>{brl(r.saldo)}</b></div>
          {r.reservaOrcamento > 0.009 && <div><span>Reservado: orçamento ainda não descontado</span><b className="neg">− {brl(r.reservaOrcamento)}</b></div>}
          {r.reservaSeguranca > 0.009 && <div><span>Reserva de segurança (reembolsos/chargebacks)</span><b className="neg">− {brl(r.reservaSeguranca)}</b></div>}
          {r.reservaLiberada > 0.009 && <div><span>✓ Reserva de segurança liberada{r.reservaLiberadaEm ? ` em ${dataBR(r.reservaLiberadaEm)}` : ""} (já somada no disponível)</span><b className="pos">{brl(r.reservaLiberada)}</b></div>}
          {r.emAnalise > 0.009 && <div><span>Pedidos em andamento</span><b className="neg">− {brl(r.emAnalise)}</b></div>}
          <div className="total"><span>Disponível</span><b>{brl(r.disponivel)}</b></div>
        </div>
      )}
    </div>
  );
}
