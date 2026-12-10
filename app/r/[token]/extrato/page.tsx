import { notFound, redirect } from "next/navigation";
import { atualizarDoEvento } from "@/lib/sincronizar-repasse";
import BarraImpressao from "@/components/BarraImpressao";
import ExtratoDoc from "@/components/repasse/ExtratoDoc";
import { lerConfig } from "@/lib/repo";
import { acessoLiberado, contaPorToken, resumoConta } from "@/lib/repo-repasses";
import "../../../imprimir/doc.css";

export const dynamic = "force-dynamic";

export default async function ExtratoProdutor({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await contaPorToken(token);
  if (!c) notFound();
  if (!(await acessoLiberado(c.id))) redirect(`/r/${token}`);
  await atualizarDoEvento(c);
  const [{ resumo, movimentos, pedidos }, cfg] = await Promise.all([resumoConta(c), lerConfig()]);
  const nome = `Extrato de repasses - ${c.titulo}`.replace(/[\\/:*?"<>|]/g, "");
  return (
    <>
      <BarraImpressao titulo={nome} voltar={`/r/${token}`} numero="" cliente={c.produtor.nome} nomeArquivo={`${nome}.pdf`} textoEnvio={nome} />
      <div className="doc-wrap"><ExtratoDoc c={c} r={resumo} movs={movimentos} pedidos={pedidos} logo={cfg.logo} empresa={cfg.empresa} /></div>
    </>
  );
}
