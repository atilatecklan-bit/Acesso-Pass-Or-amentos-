import { notFound } from "next/navigation";
import ContratoTela from "@/components/ContratoTela";
import { exigirUsuario } from "@/lib/auth";
import { lerContrato } from "@/lib/repo-contratos";
import "../../doc.css";

export const dynamic = "force-dynamic";

export default async function ImprimirContrato({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario();
  const id = Number((await params).id);
  const c = Number.isInteger(id) ? await lerContrato(id) : undefined;
  if (!c) notFound();
  return <ContratoTela c={c} voltar={`/contratos/${id}`} />;
}
