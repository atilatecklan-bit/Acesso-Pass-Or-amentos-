import { brl, dataBR, preencher, totalProposta } from "@/lib/format";
import { MODOS, cronograma, destaques } from "@/lib/repasse";
import type { Configuracoes, DadosProposta, RegraRepasse } from "@/lib/types";

/** Documento "Regras de repasse" enviado ao produtor, com as regras em destaque. */
export default function DocumentoRepasse({ d, r, numero, cfg }: { d: DadosProposta; r: RegraRepasse; numero?: string; cfg: Configuracoes }) {
  const pt = r.modo === "produtor_ticketeira";
  const linhas = cronograma(d, r);
  const total = totalProposta(d);
  const somaParcelas = linhas.reduce((t, l) => t + l.parcela, 0);

  return (
    <article className="doc repasse">
      <header className="cab">
        <img src={cfg.logo || "/logo.png"} alt={cfg.empresa.nome} />
        <div className="meta">
          {numero ? <>Referente à proposta Nº <strong>{numero}</strong><br /></> : null}
          Emitido em <strong>{dataBR(d.emissao)}</strong>
        </div>
      </header>

      <h1>Regras de repasse</h1>
      <p className="para">
        <strong>{d.evento.nome || "Evento"}</strong>
        {d.evento.datas ? <> · {d.evento.datas}</> : null}
        <br />
        Contratante: <strong>{d.cliente.nome || "—"}</strong>
        {d.cliente.contato ? <> · a/c {d.cliente.contato}</> : null}
      </p>

      <div className="modo-faixa">
        <span className="k">Modalidade</span>
        <strong>{MODOS[r.modo].titulo}</strong>
        <span>{MODOS[r.modo].explica}</span>
      </div>

      <div className="destaques">
        {destaques(d, r).map((x, i) => (
          <div className="destaque bloco" key={x.titulo}>
            <span className="num">{i + 1}</span>
            <div>
              <strong>{x.titulo}</strong>
              <p>{x.texto}</p>
            </div>
          </div>
        ))}
      </div>

      {linhas.length > 0 && (
        <section>
          <div className="rot">Cronograma de repasses</div>
          <table>
            <thead>
              <tr>
                <th>Repasse</th>
                <th>Data prevista</th>
                <th className="r">{pt ? "Parcela do orçamento" : "Abatimento do orçamento"}</th>
                <th className="r">{pt ? "Taxas sobre as vendas" : "Vendas do período"}</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.n}>
                  <td>{l.n}º</td>
                  <td>{l.quando}</td>
                  <td className="r">{l.parcela ? brl(l.parcela) : "—"}</td>
                  <td className="r">{l.taxas ? "conforme relatório do período" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {somaParcelas > 0 && (
            <div className="total"><span>Total do orçamento {pt ? "a repassar" : "a abater"}</span><span>{brl(total)}</span></div>
          )}
          {!r.inicioVendas && <p className="nota">As datas exatas serão definidas a partir do início das vendas.</p>}
        </section>
      )}

      {r.incluirTaxasVendas && d.taxas.length > 0 && (
        <section>
          <div className="rot">Taxas apuradas no relatório de vendas</div>
          <table className="taxas">
            <tbody>
              {d.taxas.map((x, i) => (
                <tr key={i}>
                  <td>{x.rotulo}{x.detalhe && <span className="det">{preencher(x.detalhe, d)}</span>}</td>
                  <td className="r" style={{ whiteSpace: "nowrap" }}>{x.valor}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="nota">
            {pt
              ? "A cada período, o relatório de vendas do sistema mostra os ingressos vendidos, cortesias e cancelamentos, e o valor das taxas a repassar."
              : "A cada período, o relatório de vendas do sistema mostra o valor vendido, as taxas descontadas e o valor líquido repassado."}
          </p>
        </section>
      )}

      {pt && (
        <section className="bloco exemplo">
          <div className="rot">Como fica cada repasse</div>
          <p>
            <strong>Valor do repasse do mês</strong> ={" "}
            {r.parcelasOrcamento > 0 ? <>parcela do orçamento ({brl(linhas[0]?.parcela ?? 0)})</> : null}
            {r.parcelasOrcamento > 0 && r.incluirTaxasVendas ? " + " : null}
            {r.incluirTaxasVendas ? "taxas das vendas do período (relatório)" : null}
          </p>
        </section>
      )}

      {r.observacoes.length > 0 && (
        <section className="bloco">
          <div className="rot">Condições</div>
          <ul className="bolas">{r.observacoes.map((x, i) => <li key={i}>{preencher(x, d)}</li>)}</ul>
        </section>
      )}

      <div className="fim">
      <div className="assinatura">
        <div className="traco">{d.cliente.nome || "Contratante"}</div>
        Ciente e de acordo — data ___/___/______
      </div>

      <footer className="rodape">
        <span>{cfg.empresa.rodape}</span>
        <span>{cfg.empresa.site}</span>
      </footer>
      </div>
    </article>
  );
}
