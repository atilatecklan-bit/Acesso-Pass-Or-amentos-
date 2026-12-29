import Link from "next/link";
import NovaConta from "@/components/repasse/NovaConta";
import AtivarNotificacoes from "@/components/AtivarNotificacoes";
import Pedidos from "@/components/repasse/Pedidos";
import { exigirUsuario } from "@/lib/auth";
import { q } from "@/lib/db";
import { brl, dataBR } from "@/lib/format";
import { idadeHoras, listarContas, pedidosPendentesGerais, vendasAtualizadasEm } from "@/lib/repo-repasses";
import { atualizarDoEvento } from "@/lib/sincronizar-repasse";

export const metadata = { title: "Repasses" };
export const dynamic = "force-dynamic";

export default async function Repasses() {
  await exigirUsuario(true);
  for (const c of await q<{ id: number; evento_id: number | null; ativo: boolean }>(`SELECT id, evento_id, ativo FROM repasse_contas WHERE ativo AND evento_id IS NOT NULL`)) await atualizarDoEvento(c);
  const [contas, fila, livres] = await Promise.all([
    listarContas(),
    pedidosPendentesGerais(),
    q<{ id: number; nome: string; data: string }>(`SELECT id, nome, data FROM eventos WHERE id NOT IN (SELECT evento_id FROM repasse_contas WHERE evento_id IS NOT NULL) ORDER BY data DESC`),
  ]);
  const idades = new Map(await Promise.all(contas.map(async (c) => [c.id, idadeHoras(await vendasAtualizadasEm(c))] as const)));
  const tot = (k: "saldo" | "disponivel" | "repassado") => contas.filter((c) => c.ativo).reduce((t, c) => t + c.resumo[k], 0);
  const devendo = contas.filter((c) => c.resumo.produtorDeve > 0);
  return (
    <>
      <div className="topo">
        <div>
          <h1>Repasses</h1>
          <p>Conta corrente de cada evento: vendas, descontos, reservas e os pedidos de repasse dos produtores.</p>
        </div>
        <div className="acoes">
          <AtivarNotificacoes compacto />
          <NovaConta eventos={livres} />
        </div>
      </div>
      <div className="resumo">
        <div className="cartao"><div className="rot">Pedidos aguardando</div><div className="val">{fila.length}<small>{brl(fila.reduce((t, p) => t + p.valor, 0))}</small></div></div>
        <div className="cartao"><div className="rot">Saldo dos produtores</div><div className="val">{brl(tot("saldo"))}<small>disponível {brl(tot("disponivel"))}</small></div></div>
        <div className="cartao"><div className="rot">Já repassado</div><div className="val">{brl(tot("repassado"))}</div></div>
        {devendo.length > 0 && <div className="cartao"><div className="rot">Produtores devendo</div><div className="val neg">{brl(devendo.reduce((t, c) => t + c.resumo.produtorDeve, 0))}<small>{devendo.length} evento(s)</small></div></div>}
      </div>

      {fila.length > 0 && (
        <section className="cartao">
          <h2 className="ct-sec">Fila de pedidos</h2>
          <Pedidos pedidos={fila} modo="admin" mostrarConta />
        </section>
      )}

      <section className="cartao" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table className="lista">
            <thead><tr><th>Evento</th><th>Produtor</th><th className="num">Vendas</th><th className="num">Saldo</th><th className="num">Disponível</th><th>Pedidos</th></tr></thead>
            <tbody>
              {contas.length === 0 && <tr><td colSpan={6} className="vazio">Nenhuma conta de repasse ainda.</td></tr>}
              {contas.map((c) => (
                <tr key={c.id} className={c.ativo ? "" : "inativo"}>
                  <td><Link href={`/repasses/${c.id}`}><strong>{c.titulo}</strong></Link><span className="mudo" style={{ display: "block", fontSize: 12 }}>{c.data_evento ? dataBR(c.data_evento) : ""}{c.ativo ? "" : " · encerrada"}{c.tem_pin ? "" : " · sem PIN"}{c.evento_id && (idades.get(c.id) ?? 999) > 24 ? <b className="neg"> · vendas desatualizadas</b> : null}</span></td>
                  <td>{c.produtor.nome || "—"}</td>
                  <td className="num">{brl(c.resumo.vendas)}</td>
                  <td className={`num ${c.resumo.saldo < 0 ? "neg" : ""}`}>{brl(c.resumo.saldo)}</td>
                  <td className="num">{c.resumo.produtorDeve > 0 ? <span className="neg">deve {brl(c.resumo.produtorDeve)}</span> : brl(c.resumo.disponivel)}</td>
                  <td>
                    {c.pendentes > 0 && <span className="selo enviada">{c.pendentes} em análise</span>}
                    {c.resumo.aLiberar > 0.009 && <span className="rp-conferir" style={{ display: "block" }}>⏳ {brl(c.resumo.aLiberar)} a liberar</span>}
                    {!c.pendentes && !(c.resumo.aLiberar > 0.009) && <span className="mudo">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
