import Link from "next/link";
import SociosForm from "@/components/SociosForm";
import { exigirUsuario } from "@/lib/auth";
import { listarEventos, listarLancamentos } from "@/lib/repo-eventos";
import { lerSocios } from "@/lib/seed-eventos";
import { brl, dataBR } from "@/lib/format";
import { divisao, resultadoEvento } from "@/lib/eventos";

export const metadata = { title: "Financeiro" };

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  await exigirUsuario(true);
  const { ano = "" } = await searchParams;
  const [todos, lancs, socios] = await Promise.all([listarEventos(), listarLancamentos(), lerSocios()]);
  const anos = [...new Set(todos.map((e) => (e.data || "").slice(0, 4)).filter(Boolean))].sort().reverse();
  const eventos = todos.filter((e) => e.status !== "cancelado" && (!ano || (e.data || "").startsWith(ano)));
  const linhas = eventos.map((e) => ({ e, r: resultadoEvento(e.dados.financeiro, lancs.filter((l) => l.evento_id === e.id)) }));
  const t = linhas.reduce(
    (a, { r }) => ({
      movimentado: a.movimentado + r.movimentado, taxas: a.taxas + r.taxaOnline + r.taxaBilheteria, orcamento: a.orcamento + r.orcamento,
      outras: a.outras + r.outrasReceitas, receita: a.receita + r.receita, despesas: a.despesas + r.despesas, lucro: a.lucro + r.lucro, aReceber: a.aReceber + r.aReceber,
    }),
    { movimentado: 0, taxas: 0, orcamento: 0, outras: 0, receita: 0, despesas: 0, lucro: 0, aReceber: 0 },
  );

  return (
    <>
      <div className="topo">
        <div>
          <h1>Financeiro</h1>
          <p>Lucros e despesas por evento, com a divisão entre os sócios. Só administradores veem esta tela.</p>
        </div>
        <form className="acoes">
          <select name="ano" defaultValue={ano} style={{ width: 160 }}>
            <option value="">Todos os anos</option>
            {anos.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <button className="btn">Filtrar</button>
        </form>
      </div>

      <div className="resumo">
        <div className="cartao"><div className="rot">Vendas movimentadas</div><div className="val">{brl(t.movimentado)}</div></div>
        <div className="cartao"><div className="rot">Receita Acesso Pass</div><div className="val">{brl(t.receita)}</div></div>
        <div className="cartao"><div className="rot">Despesas</div><div className="val">{brl(t.despesas)}</div></div>
        <div className="cartao"><div className="rot">Lucro</div><div className={`val ${t.lucro < 0 ? "neg" : "pos"}`}>{brl(t.lucro)}</div></div>
      </div>

      <div className="cartao">
        <h2>Por evento</h2>
        <div style={{ overflowX: "auto" }}>
          <table className="lista">
            <thead>
              <tr>
                <th>Evento</th><th className="num ocultar-m">Vendas</th><th className="num">Taxas</th><th className="num ocultar-m">Orçamento recebido</th>
                <th className="num ocultar-m">Outras receitas</th><th className="num">Despesas</th><th className="num">Lucro</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map(({ e, r }) => (
                <tr key={e.id}>
                  <td>
                    <Link className="link" href={`/eventos/${e.id}?aba=financeiro`}>{e.nome}</Link>
                    <div className="mudo">{dataBR(e.data)}{e.dados.financeiro.taxaBilheteriaPct === 0 && e.dados.financeiro.vendasBilheteria > 0 ? " · festa parceira" : ""}{r.aReceber > 0 ? ` · a receber ${brl(r.aReceber)}` : ""}</div>
                  </td>
                  <td className="num ocultar-m">{brl(r.movimentado)}</td>
                  <td className="num">{brl(r.taxaOnline + r.taxaBilheteria)}</td>
                  <td className="num ocultar-m">{brl(r.orcamento)}</td>
                  <td className="num ocultar-m">{brl(r.outrasReceitas)}</td>
                  <td className="num">{brl(r.despesas)}</td>
                  <td className={`num ${r.lucro < 0 ? "neg" : "pos"}`}><strong>{brl(r.lucro)}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td><strong>Total</strong></td><td className="num ocultar-m">{brl(t.movimentado)}</td><td className="num">{brl(t.taxas)}</td>
                <td className="num ocultar-m">{brl(t.orcamento)}</td><td className="num ocultar-m">{brl(t.outras)}</td><td className="num">{brl(t.despesas)}</td>
                <td className={`num ${t.lucro < 0 ? "neg" : "pos"}`}><strong>{brl(t.lucro)}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>
        {t.aReceber > 0 && <p className="ajuda" style={{ marginTop: 10 }}>Ainda a receber de orçamentos: <strong>{brl(t.aReceber)}</strong> (não entra no lucro até ser recebido).</p>}
      </div>

      <div className="grade g2">
        <div className="cartao">
          <h2>Divisão do lucro {ano ? `de ${ano}` : "total"}</h2>
          <div className="linhas-resultado">
            {divisao(t.lucro, socios).map((s) => (
              <div key={s.nome} className="socio"><span>{s.nome} ({String(s.pct).replace(".", ",")}%)</span><span>{brl(s.valor)}</span></div>
            ))}
            <div className="total-l"><span>Lucro</span><span>{brl(t.lucro)}</span></div>
          </div>
        </div>
        <div className="cartao">
          <h2>Sócios e porcentagens</h2>
          <SociosForm inicial={socios} />
        </div>
      </div>
    </>
  );
}
