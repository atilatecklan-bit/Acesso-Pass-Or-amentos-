import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { brl, dataHoraBR } from "@/lib/format";
import { STATUS_CONTRATO, type StatusContrato } from "@/lib/contratos";
import { listarContratos } from "@/lib/repo-contratos";

export const metadata = { title: "Contratos" };
export const dynamic = "force-dynamic";
const SELO: Record<StatusContrato, string> = { rascunho: "rascunho", enviado: "enviada", assinado: "aprovada", cancelado: "cancelada" };

export default async function Contratos() {
  const u = await exigirUsuario();
  const lista = await listarContratos();
  const n = (s: StatusContrato) => lista.filter((c) => c.status === s).length;
  return (
    <>
      <div className="topo">
        <div>
          <h1>Contratos</h1>
          <p>Gerados a partir do orçamento, enviados pelo WhatsApp e assinados online pelo contratante.</p>
        </div>
        <div className="acoes">
          {u.papel === "admin" && <Link className="btn" href="/contratos/modelo">Modelo do contrato</Link>}
          <Link className="btn primario" href="/contratos/novo">+ Novo contrato</Link>
        </div>
      </div>
      <div className="resumo">
        <div className="cartao"><div className="rot">Rascunhos</div><div className="val">{n("rascunho")}</div></div>
        <div className="cartao"><div className="rot">Aguardando assinatura</div><div className="val">{n("enviado")}</div></div>
        <div className="cartao"><div className="rot">Assinados</div><div className="val">{n("assinado")}<small>{brl(lista.filter((c) => c.status === "assinado").reduce((t, c) => t + (c.valor || 0), 0))}</small></div></div>
      </div>
      {lista.length === 0 ? (
        <div className="cartao vazio">Nenhum contrato ainda. Aprove um orçamento e clique em “Gerar contrato”, ou use “+ Novo contrato”.</div>
      ) : (
        <div className="cartao" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table className="lista">
              <thead><tr><th>Nº</th><th>Contratante</th><th>Evento</th><th className="num">Valor</th><th>Status</th><th>Atualizado</th></tr></thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id}>
                    <td><Link href={`/contratos/${c.id}`}><strong>{c.numero}</strong></Link></td>
                    <td><Link href={`/contratos/${c.id}`}>{c.contratante || "—"}</Link></td>
                    <td>{c.evento || "—"}</td>
                    <td className="num">{brl(c.valor || 0)}</td>
                    <td>
                      <span className={`selo ${SELO[c.status]}`}>{STATUS_CONTRATO[c.status]}</span>
                      {c.status === "enviado" && <span className="mudo" style={{ display: "block", fontSize: 12 }}>{c.assinaturas}/2 assinaturas</span>}
                    </td>
                    <td className="mudo">{dataHoraBR(c.atualizado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
