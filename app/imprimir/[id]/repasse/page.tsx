import { notFound } from "next/navigation";
import DocumentoRepasse from "@/components/DocumentoRepasse";
import BarraImpressao from "@/components/BarraImpressao";
import { exigirUsuario } from "@/lib/auth";
import { lerConfig, lerProposta } from "@/lib/repo";
import "../../doc.css";

export const dynamic = "force-dynamic";

export default async function ImprimirRepasse({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario();
  const id = Number((await params).id);
  const p = Number.isInteger(id) ? await lerProposta(id) : undefined;
  if (!p || !p.dados.repasse) notFound();
  const cfg = await lerConfig();
  return (
    <>
      <BarraImpressao
        titulo={`Regras de repasse ${p.numero} - ${p.dados.cliente.nome || "sem cliente"}`}
        voltar={`/propostas/${id}#repasse`}
        numero={p.numero}
        cliente={p.dados.cliente.nome}
        telefone={p.dados.cliente.telefone}
        id={id}
        tipo="repasse"
      />
      <div className="doc-wrap"><DocumentoRepasse d={p.dados} r={p.dados.repasse} numero={p.numero} cfg={cfg} /></div>
    </>
  );
}
