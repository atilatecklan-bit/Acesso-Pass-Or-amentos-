import { brl, dataHoraBR, rotuloAjuste, subtotalSecao, valorAjuste } from "@/lib/format";
import { PAPEL, ordinal, qualificacao, type Assinatura, type DadosContrato, type Papel, type StatusContrato } from "@/lib/contratos";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
function dataExtensa(v: string | Date) {
  const d = new Date(new Date(v).toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

function Texto({ t }: { t: string }) {
  const linhas = t.split("\n");
  const out: React.ReactNode[] = [];
  let lista: string[] = [];
  const fecha = (k: number) => {
    if (lista.length) out.push(<ul key={"u" + k}>{lista.map((l, i) => <li key={i}>{l}</li>)}</ul>);
    lista = [];
  };
  linhas.forEach((l, i) => {
    const s = l.trim();
    if (/^[•\-]\s/.test(s)) lista.push(s.replace(/^[•\-]\s+/, ""));
    else {
      fecha(i);
      if (s) out.push(<p key={i}>{s}</p>);
    }
  });
  fecha(linhas.length);
  return <>{out}</>;
}

function navegador(ua: string) {
  const so = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "";
  const nav = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [nav, so].filter(Boolean).join(" · ") || "—";
}

export default function ContratoDoc(p: {
  numero: string;
  dados: DadosContrato;
  status: StatusContrato;
  hash: string | null;
  assinaturas: Assinatura[];
  assinadoEm: string | null;
  logo?: string;
  empresa: { nome: string; rodape: string; site: string };
}) {
  const { dados: d } = p;
  const ass = (papel: Papel) => p.assinaturas.find((a) => a.papel === papel);
  const a = d.anexo;
  const marca = p.status === "rascunho" ? "RASCUNHO" : p.status === "cancelado" ? "CANCELADO" : "";
  return (
    <article className="doc contrato-doc">
      {marca && <div className="marca-dagua">{marca}</div>}
      <header className="cab">
        <img src={p.logo || "/logo.png"} alt={p.empresa.nome} />
        <div className="meta">
          Contrato <strong>{p.numero}</strong>
          {a?.evento?.nome && <><br />Evento <strong>{a.evento.nome}</strong></>}
        </div>
      </header>
      <h1>Contrato de prestação de serviços</h1>
      <p className="ct-intro">
        Pelo presente instrumento particular, de um lado, <strong>{qualificacao(d.contratante, "CONTRATANTE")}</strong> E, de outro lado,{" "}
        <strong>{qualificacao(d.contratada, "CONTRATADA")}</strong> As partes têm entre si justo e contratado o seguinte:
      </p>

      {d.clausulas.map((c, i) => (
        <section className="clausula" key={i}>
          <h3>Cláusula {ordinal(i + 1)} – {c.titulo}</h3>
          <Texto t={c.texto} />
        </section>
      ))}

      <div className="fim">
        <p className="ct-fecho">
          E, por estarem assim justas e contratadas, as partes assinam o presente contrato eletronicamente.
        </p>
        <p className="ct-local">{d.cidade}, {p.assinadoEm ? dataExtensa(p.assinadoEm) : "____ de ______________ de ______"}.</p>
        <div className="ct-assinaturas">
          {(["contratante", "contratada"] as Papel[]).map((papel) => {
            const s = ass(papel);
            const parte = papel === "contratante" ? d.contratante : d.contratada;
            return (
              <div key={papel}>
                <div className="ct-img">{s ? <img src={s.imagem} alt={`Assinatura de ${s.nome}`} /> : null}</div>
                <div className="traco" />
                <strong>{s?.nome || parte.representante || parte.nome || "________________"}</strong>
                <span>{s?.documento || ""}</span>
                <span>{PAPEL[papel]}{parte.nome ? ` · ${parte.nome}` : ""}</span>
                {s && <span className="ct-quando">Assinado eletronicamente em {dataHoraBR(s.criado_em)}</span>}
              </div>
            );
          })}
        </div>
        <footer className="rodape"><span>{p.empresa.rodape}</span><span>{p.empresa.site}</span></footer>
      </div>

      {a && (
        <section className="quebra anexo">
          <h2>Anexo I – Itens e valores do orçamento</h2>
          <table>
            <thead>
              <tr><th>Item</th><th className="r">Qtd</th><th className="r">Período</th><th className="r">Unitário</th><th className="r">Subtotal</th></tr>
            </thead>
            <tbody>
              {a.secoes.map((s, i) => [
                <tr key={"s" + i} className="cat-doc"><td colSpan={5}>{s.titulo}</td></tr>,
                ...s.itens.map((it, j) => (
                  <tr key={i + "-" + j}>
                    <td>{it.descricao}{it.detalhe ? <span className="det">{it.detalhe}</span> : null}</td>
                    <td className="r">{it.qtd}</td>
                    <td className="r">{s.colunaPeriodo === "UN" ? "—" : `${it.periodo} ${s.colunaPeriodo.toLowerCase()}`}</td>
                    <td className="r">{brl(it.unitario)}</td>
                    <td className="r">{brl(it.qtd * it.periodo * it.unitario)}</td>
                  </tr>
                )),
                <tr key={"t" + i} className="sub"><td colSpan={4}>Subtotal {s.titulo}</td><td className="r">{brl(subtotalSecao(s))}</td></tr>,
              ])}
              {Number(a.taxaSistemaEstimada) > 0 && (
                <tr><td colSpan={4}>Taxa do sistema (estimada)</td><td className="r">{brl(a.taxaSistemaEstimada)}</td></tr>
              )}
              {valorAjuste(a) !== 0 && (
                <tr><td colSpan={4}>{rotuloAjuste(a)}</td><td className="r">{valorAjuste(a) < 0 ? "− " : "+ "}{brl(Math.abs(valorAjuste(a)))}</td></tr>
              )}
              <tr className="total-ct"><td colSpan={4}>Valor total do contrato</td><td className="r">{brl(d.valor)}</td></tr>
            </tbody>
          </table>
          {a.taxas.length > 0 && (
            <>
              <h3 style={{ marginTop: 16 }}>Taxas sobre as vendas</h3>
              <table>
                <tbody>
                  {a.taxas.map((t, i) => (
                    <tr key={i}><td>{t.rotulo}{t.detalhe ? <span className="det">{t.detalhe}</span> : null}</td><td className="r">{t.valor}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      )}

      {p.status !== "rascunho" && p.hash && (
        <section className="quebra registro">
          <h2>Registro de assinaturas eletrônicas</h2>
          <p className="nota">
            Documento <strong>{p.numero}</strong> · código de integridade (SHA-256) do conteúdo assinado:
          </p>
          <p className="hash">{p.hash}</p>
          {p.assinaturas.length === 0 ? (
            <p className="nota">Aguardando assinaturas.</p>
          ) : (
            <table>
              <thead><tr><th>Parte</th><th>Signatário</th><th>Data e hora</th><th>IP · dispositivo</th></tr></thead>
              <tbody>
                {p.assinaturas.map((s) => (
                  <tr key={s.id}>
                    <td>{PAPEL[s.papel]}</td>
                    <td>{s.nome}<span className="det">{s.documento}{s.email ? ` · ${s.email}` : ""}</span></td>
                    <td>{dataHoraBR(s.criado_em)}<span className="det">horário de Brasília</span></td>
                    <td>{s.ip || "—"}<span className="det">{navegador(s.user_agent)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="nota" style={{ marginTop: 12 }}>
            Cada signatário confirmou ter lido o contrato, informou nome e CPF/CNPJ e desenhou sua assinatura. O código acima é calculado sobre o texto
            completo e os valores; qualquer alteração no conteúdo gera um código diferente.
          </p>
        </section>
      )}
    </article>
  );
}
