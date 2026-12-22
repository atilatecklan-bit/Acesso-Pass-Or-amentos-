import { brl, dataBR, dataHoraBR } from "@/lib/format";
import { STATUS_PEDIDO, TIPOS_MOV, extrato, natureza, textoRegras, type Movimento, type Pedido, type Resumo } from "@/lib/repasses";
import type { Conta } from "@/lib/repo-repasses";

/** Prestação de contas em PDF (mesmo documento para a equipe e para o produtor). */
export default function ExtratoDoc({ c, r, movs, pedidos, logo, empresa }: { c: Conta; r: Resumo; movs: Movimento[]; pedidos: Pedido[]; logo?: string; empresa: { nome: string; rodape: string; site: string } }) {
  // Lançamentos corrigidos (estornados) e os próprios estornos não entram no documento do produtor:
  // eles se anulam e só confundem. O histórico completo continua no painel.
  const anulados = new Set<number>();
  for (const m of movs) if (m.estorno_de && movs.some((o) => o.id === m.estorno_de)) { anulados.add(m.id); anulados.add(m.estorno_de); }
  const linhas = extrato(movs.filter((m) => !anulados.has(m.id)));
  return (
    <article className="doc rp-doc">
      <header className="cab">
        <img src={logo || "/logo.png"} alt={empresa.nome} />
        <div className="meta">Emitido em <strong>{dataHoraBR(new Date().toISOString())}</strong></div>
      </header>
      <h1>Extrato de repasses</h1>
      <p className="para"><strong>{c.titulo}</strong>{c.data_evento ? ` · ${dataBR(c.data_evento)}` : ""}<br />Produtor: {c.produtor.nome}{c.produtor.documento ? ` · ${c.produtor.documento}` : ""}</p>
      <table>
        <tbody>
          <tr><td>Vendas</td><td className="r">{brl(r.vendas)}</td></tr>
          {r.creditos - r.vendas > 0.009 && <tr><td>Outros créditos</td><td className="r">+ {brl(r.creditos - r.vendas)}</td></tr>}
          <tr><td>Descontos (orçamento, taxas, reembolsos, chargebacks)</td><td className="r">− {brl(r.descontos)}</td></tr>
          <tr><td>Repassado ao produtor e pago a terceiros</td><td className="r">− {brl(r.repassado)}</td></tr>
          <tr className="sub"><td>Saldo do evento</td><td className="r">{brl(r.saldo)}</td></tr>
          {r.reservaOrcamento > 0.009 && <tr><td>Reservado: orçamento ainda não descontado</td><td className="r">− {brl(r.reservaOrcamento)}</td></tr>}
          {r.reservaSeguranca > 0.009 && <tr><td>Reserva de segurança{r.reservaLiberaEm ? ` (libera em ${dataBR(r.reservaLiberaEm)})` : ""}</td><td className="r">− {brl(r.reservaSeguranca)}</td></tr>}
          {r.emAnalise > 0.009 && <tr><td>Pedidos em andamento</td><td className="r">− {brl(r.emAnalise)}</td></tr>}
          <tr className="total-ct"><td>{r.produtorDeve > 0 ? "Valor a pagar à Acesso Pass" : "Disponível para repasse"}</td><td className="r">{brl(r.produtorDeve > 0 ? r.produtorDeve : r.disponivel)}</td></tr>
        </tbody>
      </table>

      <h2 style={{ marginTop: 18 }}>Como chegamos nesse valor</h2>
      <p className="nota" style={{ marginBottom: 8 }}>
        Cada linha abaixo é um valor que entrou a seu favor (+) ou foi descontado (−), com a explicação ao lado. O saldo vai sendo somado linha a linha
        até chegar no valor do evento.
      </p>
      <table>
        <thead><tr><th className="data">Data</th><th>Lançamento</th><th className="r">Valor</th><th className="r">Saldo</th></tr></thead>
        <tbody>
          {linhas.map((m) => (
            <tr key={m.id}>
              <td className="data">{dataBR(m.data)}</td>
              <td>{m.descricao ? <><strong>{m.descricao.split(":")[0].length < 60 && m.descricao.includes(":") ? m.descricao.split(":")[0] : TIPOS_MOV[m.tipo]?.rotulo ?? m.tipo}</strong><span className="det">{m.descricao.includes(":") && m.descricao.split(":")[0].length < 60 ? m.descricao.slice(m.descricao.indexOf(":") + 1).trim() : m.descricao}</span></> : TIPOS_MOV[m.tipo]?.rotulo ?? m.tipo}</td>
              <td className="r">{natureza(m) === "credito" ? "+" : "−"} {brl(m.valor)}</td>
              <td className="r">{brl(m.saldo)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {pedidos.length > 0 && (
        <>
          <h2 style={{ marginTop: 18 }}>Pedidos de repasse</h2>
          <table>
            <thead><tr><th>Nº</th><th>Pedido em</th><th>Para</th><th className="r">Valor</th><th>Situação</th></tr></thead>
            <tbody>
              {pedidos.map((p) => (
                <tr key={p.id}>
                  <td>{p.numero}</td>
                  <td>{dataHoraBR(p.criado_em)}</td>
                  <td>{p.tipo === "saque" ? "Repasse ao produtor" : p.categoria}<span className="det">{p.beneficiario.nome} · {p.beneficiario.documento}</span></td>
                  <td className="r">{brl(p.pago?.valor ?? p.valor)}</td>
                  <td>{STATUS_PEDIDO[p.status]}{p.pago ? <span className="det">em {dataBR(p.pago.data)}{p.pago.idTransacao ? ` · ID ${p.pago.idTransacao}` : ""}</span> : p.motivo ? <span className="det">{p.motivo}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {c.regras.observacoes && (
        <>
          <h2 style={{ marginTop: 18 }}>Observações</h2>
          <p className="para" style={{ whiteSpace: "pre-line" }}>{c.regras.observacoes}</p>
        </>
      )}

      <h2 style={{ marginTop: 18 }}>Regras</h2>
      <ul className="lista-doc">{textoRegras(c.regras, c.data_evento, brl).map((t, i) => <li key={i}>{t}</li>)}</ul>
      <div className="fim"><footer className="rodape"><span>{empresa.rodape}</span><span>{empresa.site}</span></footer></div>
    </article>
  );
}
