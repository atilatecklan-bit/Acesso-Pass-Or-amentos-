import { brl, dataBR } from "@/lib/format";
import type { Resumo } from "@/lib/repasses";

/** Cartões do saldo, com a conta explicada passo a passo. */
export default function ResumoRepasse({ r, compacto, produtor }: { r: Resumo; compacto?: boolean; produtor?: boolean }) {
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
            {r.aLiberar > 0.009 && <small>+ {brl(r.aLiberar)} em conferência pela Acesso Pass</small>}
            {r.reservaLiberaEm && r.reservaSeguranca > 0.009 && <small>+ {brl(r.reservaSeguranca)} da reserva liberados em {dataBR(r.reservaLiberaEm)}</small>}
          </>
        )}
      </div>
      {!compacto && produtor && (
        // produtor: conta em palavras simples, sem termos de contabilidade
        <div className="rp-conta">
          <div><span>Tudo o que você vendeu (site + bilheteria)</span><b className="pos">{brl(r.vendas)}</b></div>
          {r.creditos - r.vendas > 0.009 && <div><span>Acertos a seu favor</span><b className="pos">+ {brl(r.creditos - r.vendas)}</b></div>}
          {r.descontos > 0.009 && <div><span>Taxas da Acesso Pass (impressão de ingressos e serviços)</span><b className="neg">− {brl(r.descontos)}</b></div>}
          {r.repassado > 0.009 && <div><span>Dinheiro que já enviamos para você</span><b className="neg">− {brl(r.repassado)}</b></div>}
          {r.reservaOrcamento > 0.009 && <div><span>Guardado para os serviços contratados</span><b className="neg">− {brl(r.reservaOrcamento)}</b></div>}
          {r.reservaSeguranca > 0.009 && <div><span>Guardado por segurança até {r.reservaLiberaEm ? dataBR(r.reservaLiberaEm) : "o fim do prazo"} (caso alguém cancele a compra)</span><b className="neg">− {brl(r.reservaSeguranca)}</b></div>}
          {r.reservaLiberada > 0.009 && <div><span>✓ A parte guardada por segurança já foi liberada{r.reservaLiberadaEm ? ` em ${dataBR(r.reservaLiberadaEm)}` : ""}</span><b className="pos">{brl(r.reservaLiberada)}</b></div>}
          {r.emAnalise > 0.009 && <div><span>Pedidos que você fez e estão em andamento</span><b className="neg">− {brl(r.emAnalise)}</b></div>}
          {r.aLiberar > 0.009 && <div><span>Vendas que a Acesso Pass ainda está conferindo (ficam disponíveis assim que forem conferidas)</span><b className="neg">− {brl(r.aLiberar)}</b></div>}
          <div className="total"><span>Você pode pedir agora</span><b>{brl(r.disponivel)}</b></div>
        </div>
      )}
      {!compacto && !produtor && (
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
          {r.aLiberar > 0.009 && <div><span>⏳ Aguardando conferência do financeiro</span><b className="neg">− {brl(r.aLiberar)}</b></div>}
          <div className="total"><span>Disponível</span><b>{brl(r.disponivel)}</b></div>
        </div>
      )}
    </div>
  );
}
