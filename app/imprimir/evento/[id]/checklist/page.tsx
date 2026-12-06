import { notFound } from "next/navigation";
import BarraImpressao from "@/components/BarraImpressao";
import { exigirUsuario } from "@/lib/auth";
import { lerEvento } from "@/lib/repo-eventos";
import { lerConfig } from "@/lib/repo";
import { dataBR } from "@/lib/format";
import { MODOS_OPERACAO, ordenarItens } from "@/lib/eventos";
import "../../../doc.css";

export const dynamic = "force-dynamic";

export default async function ImprimirChecklist({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ produtor?: string }> }) {
  await exigirUsuario();
  const id = Number((await params).id);
  const produtor = (await searchParams).produtor === "1";
  const ev = Number.isInteger(id) ? await lerEvento(id) : undefined;
  const c = ev?.dados.checklist;
  if (!ev || !c) notFound();
  const cfg = await lerConfig();
  const itens = ordenarItens(c.itens).filter((i) => i.qtd > 0);
  const total = itens.reduce((t, i) => t + i.qtd, 0);
  let cat = "";
  const titulo = produtor ? "Equipamentos utilizados no evento" : "Checklist de equipamentos";
  return (
    <>
      <BarraImpressao titulo={`${titulo} - ${ev.nome}`} voltar={`/eventos/${id}?aba=checklist`} numero={String(ev.id)} cliente={ev.nome} />
      <div className="doc-wrap">
        <article className="doc checklist-doc">
          <header className="cab">
            <img src={cfg.logo || "/logo.png"} alt={cfg.empresa.nome} />
            <div className="meta">
              {dataBR(ev.data) && <>Data do evento <strong>{dataBR(ev.data)}</strong><br /></>}
              Emitido em <strong>{dataBR(new Date().toISOString().slice(0, 10))}</strong>
            </div>
          </header>
          <h1>{titulo}</h1>
          <p className="para">
            <strong>{ev.nome}</strong>{ev.local ? <> · {ev.local}</> : null}
            <br />
            {c.catracas} catracas · {MODOS_OPERACAO[c.modo]}{!produtor && c.responsavel ? <> · Responsável: {c.responsavel}</> : null}
          </p>
          {c.obs && !produtor && <p className="nota" style={{ marginTop: -8, marginBottom: 12 }}>Obs.: {c.obs}</p>}
          {produtor && (
            <p className="nota" style={{ marginTop: -8, marginBottom: 12 }}>
              Relação dos equipamentos da Acesso Pass utilizados neste evento, para referência e planejamento das próximas edições.
            </p>
          )}
          <table>
            <thead>
              <tr>
                {!produtor && <th style={{ width: "9%" }}>Saída</th>}
                {!produtor && <th style={{ width: "10%" }}>Retorno</th>}
                <th className="r" style={{ width: "9%" }}>Qtd</th>
                <th style={{ width: "8%" }}>Un.</th>
                <th>Item</th>
                {!produtor && <th>Observação</th>}
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => {
                const cab = i.categoria !== cat ? (cat = i.categoria) : null;
                const k = c.chk[i.k] ?? {};
                return [
                  cab ? <tr key={"c" + i.k} className="cat-doc"><td colSpan={produtor ? 3 : 6}>{cab}</td></tr> : null,
                  <tr key={i.k}>
                    {!produtor && <td><span className={`caixa ${k.sep ? "x" : ""}`} /></td>}
                    {!produtor && <td><span className={`caixa ${k.ret ? "x" : ""}`} /></td>}
                    <td className="r"><strong>{i.qtd}</strong></td>
                    <td>{i.unidade}</td>
                    <td>{i.nome}</td>
                    {!produtor && <td className="det-obs">{i.obs}</td>}
                  </tr>,
                ];
              })}
            </tbody>
          </table>
          <p className="nota">{itens.length} itens · {total} unidades no total</p>
          <div className="fim">
            {!produtor ? (
              <div className="assinaturas">
                <div><div className="traco" />Separado por / data</div>
                <div><div className="traco" />Conferido na montagem</div>
                <div><div className="traco" />Retorno conferido por / data</div>
              </div>
            ) : null}
            <footer className="rodape"><span>{cfg.empresa.rodape}</span><span>{cfg.empresa.site}</span></footer>
          </div>
        </article>
      </div>
    </>
  );
}
