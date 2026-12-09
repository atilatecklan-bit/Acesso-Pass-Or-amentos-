import Link from "next/link";
import { notFound } from "next/navigation";
import ContratoEditor from "@/components/ContratoEditor";
import { exigirUsuario } from "@/lib/auth";
import { lerContrato, listarAssinaturas, listarHistorico } from "@/lib/repo-contratos";

export const dynamic = "force-dynamic";

export default async function VerContrato({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  const c = Number.isInteger(id) ? await lerContrato(id) : undefined;
  if (!c) notFound();
  const [ass, hist] = await Promise.all([listarAssinaturas(id), listarHistorico(id)]);
  return (
    <>
      <div className="topo">
        <div>
          <h1>Contrato {c.numero}</h1>
          <p>{c.contratante || "Sem contratante"}{c.evento ? ` · ${c.evento}` : ""}</p>
        </div>
        <Link className="btn" href="/contratos">← Contratos</Link>
      </div>
      <ContratoEditor
        id={c.id}
        numero={c.numero}
        status={c.status}
        token={c.token}
        hash={c.hash}
        propostaId={c.proposta_id}
        propostaNumero={c.proposta_numero}
        propostaVersao={c.proposta_versao}
        dados={c.dados}
        assinaturas={ass.map(({ imagem, user_agent, ...r }) => ({ ...r, criado_em: String(r.criado_em) }))}
        historico={hist.map((h) => ({ ...h, criado_em: String(h.criado_em) }))}
        admin={u.papel === "admin"}
      />
    </>
  );
}
