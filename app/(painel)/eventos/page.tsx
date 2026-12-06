import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { listarEventos, listarLancamentos } from "@/lib/repo-eventos";
import { brl, dataBR } from "@/lib/format";
import { STATUS_EVENTO, progresso, resultadoEvento } from "@/lib/eventos";

export const metadata = { title: "Eventos" };

export default async function Eventos() {
  const u = await exigirUsuario();
  const admin = u.papel === "admin";
  const [eventos, lancs] = await Promise.all([listarEventos(), admin ? listarLancamentos() : Promise.resolve([])]);
  const anos = [...new Set(eventos.map((e) => (e.data || "").slice(0, 4) || "Sem data"))];
  const rot = (s: string) => STATUS_EVENTO.find((x) => x.valor === s)?.rotulo ?? s;
  const proximos = eventos.filter((e) => e.status !== "realizado" && e.status !== "cancelado").length;

  return (
    <>
      <div className="topo">
        <div>
          <h1>Eventos</h1>
          <p>Cada evento da Acesso Pass com checklist de equipamentos, orçamento e financeiro.</p>
        </div>
        <div className="acoes">
          <Link href="/equipamentos" className="btn">Equipamentos</Link>
          <Link href="/eventos/novo" className="btn primario">+ Novo evento</Link>
        </div>
      </div>

      <div className="resumo">
        <div className="cartao"><div className="rot">Eventos cadastrados</div><div className="val">{eventos.length}</div></div>
        <div className="cartao"><div className="rot">Próximos / em vendas</div><div className="val">{proximos}</div></div>
        <div className="cartao"><div className="rot">Com checklist</div><div className="val">{eventos.filter((e) => e.dados.checklist).length}</div></div>
        <div className="cartao"><div className="rot">Ingressos vendidos</div><div className="val">{eventos.reduce((t, e) => t + (e.dados.financeiro.ingressos || 0), 0).toLocaleString("pt-BR")}</div></div>
      </div>

      {anos.map((ano) => (
        <section key={ano} style={{ marginBottom: 18 }}>
          <h2 className="ano">{ano}</h2>
          <div className="eventos-grade">
            {eventos.filter((e) => ((e.data || "").slice(0, 4) || "Sem data") === ano).map((e) => {
              const p = progresso(e.dados.checklist);
              const r = resultadoEvento(e.dados.financeiro, lancs.filter((l) => l.evento_id === e.id));
              return (
                <Link key={e.id} href={`/eventos/${e.id}`} className="evento-card">
                  <div className="ev-data">
                    <strong>{e.data ? dataBR(e.data).slice(0, 5) : "—"}</strong>
                    <span className={`selo ${e.status === "realizado" ? "aprovada" : e.status === "vendendo" ? "enviada" : e.status === "cancelado" ? "cancelada" : "rascunho"}`}>{rot(e.status)}</span>
                  </div>
                  <div className="ev-nome">{e.nome}</div>
                  <div className="mudo">{e.local || "Local não informado"}{e.proposta_numero ? ` · Orçamento ${e.proposta_numero}` : ""}</div>
                  <div className="ev-rodape">
                    <span className="mudo">{e.dados.checklist ? `Checklist: saída ${p.sep}/${p.tot}` : "Sem checklist"}</span>
                    {admin && <span className={r.lucro < 0 ? "neg" : "pos"}>{brl(r.lucro)}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
