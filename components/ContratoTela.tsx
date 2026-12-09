import ContratoDoc from "./ContratoDoc";
import BarraImpressao from "./BarraImpressao";
import { lerConfig } from "@/lib/repo";
import { listarAssinaturas, type Contrato } from "@/lib/repo-contratos";

export const nomeArquivoContrato = (c: Contrato) => `Contrato ${c.numero} - ${c.contratante || "Acesso Pass"}`.replace(/[\\/:*?"<>|]/g, "").trim() + ".pdf";

/** Documento do contrato com a barra de PDF (usado no painel e no link público). */
export default async function ContratoTela({ c, voltar, leitura }: { c: Contrato; voltar?: string; leitura?: boolean }) {
  const [cfg, ass] = await Promise.all([lerConfig(), listarAssinaturas(c.id)]);
  return (
    <>
      <BarraImpressao
        titulo={`Contrato ${c.numero} - ${c.contratante}`}
        voltar={voltar}
        numero={c.numero}
        cliente={c.contratante}
        nomeArquivo={nomeArquivoContrato(c)}
        textoEnvio={`Contrato ${c.numero} – ${c.contratante}`}
      />
      <div className={`doc-wrap ${leitura ? "leitura" : ""}`}>
        <ContratoDoc numero={c.numero} dados={c.dados} status={c.status} hash={c.hash} assinaturas={ass} assinadoEm={c.assinado_em} logo={cfg.logo} empresa={cfg.empresa} />
      </div>
    </>
  );
}
