import { notFound } from "next/navigation";
import { atualizarDoEvento } from "@/lib/sincronizar-repasse";
import BarraImpressao from "@/components/BarraImpressao";
import ExtratoDoc from "@/components/repasse/ExtratoDoc";
import { exigirUsuario } from "@/lib/auth";
import { lerConfig } from "@/lib/repo";
import { lerConta, resumoConta } from "@/lib/repo-repasses";
import "../../doc.css";

export const dynamic = "force-dynamic";

export default async function ImprimirRepasse({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario(true);
  const id = Number((await params).id);
  const c = Number.isInteger(id) ? await lerConta(id) : undefined;
  if (!c) notFound();
  await atualizarDoEvento(c);
  const [{ resumo, movimentos, pedidos }, cfg] = await Promise.all([resumoConta(c), lerConfig()]);
  const nome = `Extrato de repasses - ${c.titulo}`.replace(/[\\/:*?"<>|]/g, "");
  return (
    <>
      <BarraImpressao titulo={nome} voltar={`/repasses/${id}`} numero="" cliente={c.produtor.nome} nomeArquivo={`${nome}.pdf`} textoEnvio={nome} />
      <div className="doc-wrap"><ExtratoDoc c={c} r={resumo} movs={movimentos} pedidos={pedidos} logo={cfg.logo} empresa={cfg.empresa} /></div>
    </>
  );
}
