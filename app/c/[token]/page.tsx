import { headers } from "next/headers";
import { notFound } from "next/navigation";
import ContratoTela from "@/components/ContratoTela";
import PainelAssinatura from "@/components/PainelAssinatura";
import { q1 } from "@/lib/db";
import { dataHoraBR } from "@/lib/format";
import { contratoPorToken, hashContrato, listarAssinaturas, registrar } from "@/lib/repo-contratos";
import "../../imprimir/doc.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assinatura de contrato · Acesso Pass", robots: { index: false, follow: false } };

/** Link enviado ao contratante: lê o contrato e assina online (sem login). */
export default async function ContratoPublico({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await contratoPorToken(token);
  if (!c) notFound();
  const ass = await listarAssinaturas(c.id);
  const minha = ass.find((a) => a.papel === "contratante");

  // registra a visualização (no máximo uma vez a cada 30 min por IP)
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? "").trim().slice(0, 64);
  const recente = await q1(
    `SELECT 1 FROM contrato_historico WHERE contrato_id = $1 AND acao = 'Aberto pelo link' AND ip = $2 AND criado_em > NOW() - INTERVAL '30 minutes'`,
    [c.id, ip],
  );
  if (!recente) await registrar(c.id, "Aberto pelo link", (h.get("user-agent") ?? "").slice(0, 120), ip);

  const integro = c.hash && hashContrato(c.numero, c.dados) === c.hash;
  let aviso: React.ReactNode = null;
  if (c.status === "cancelado") aviso = <div className="faixa-ct cancelado">Este contrato foi cancelado.</div>;
  else if (c.status === "rascunho") aviso = <div className="faixa-ct">Este contrato está sendo revisado pela Acesso Pass. Aguarde um novo envio.</div>;
  else if (minha)
    aviso = (
      <div className="faixa-ct ok">
        ✓ Você assinou em {dataHoraBR(minha.criado_em)}.{" "}
        {c.status === "assinado" ? "Contrato assinado por todas as partes — baixe o PDF acima." : "Aguardando a assinatura da Acesso Pass."}
      </div>
    );

  return (
    <div className="pagina-contrato">
      {aviso}
      {c.status === "enviado" && !minha && integro && (
        <div className="faixa-ct">Leia o contrato abaixo e assine no final da página.</div>
      )}
      <ContratoTela c={c} leitura />
      {c.status === "enviado" && !minha && integro && (
        <div className="assinar-wrap">
          <PainelAssinatura
            url={`/api/publico/contratos/${token}/assinar`}
            hash={c.hash!}
            papel="contratante"
            nomeInicial={c.dados.contratante.representante || ""}
            emailInicial={c.dados.contratante.email}
          />
        </div>
      )}
    </div>
  );
}
