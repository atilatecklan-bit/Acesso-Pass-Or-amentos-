import NovoContrato from "@/components/NovoContrato";
import { exigirUsuario } from "@/lib/auth";
import { q } from "@/lib/db";

export const metadata = { title: "Novo contrato" };
export const dynamic = "force-dynamic";

export default async function Novo({ searchParams }: { searchParams: Promise<{ proposta?: string }> }) {
  await exigirUsuario();
  const inicial = Number((await searchParams).proposta) || undefined;
  const propostas = await q<{ id: number; numero: string; cliente: string; evento: string; total: number; status: string }>(
    `SELECT id, numero, cliente, evento, COALESCE(aprovado_total, total)::float AS total, status FROM propostas WHERE status <> 'cancelada' ORDER BY atualizado_em DESC LIMIT 300`,
  );
  return (
    <>
      <div className="topo"><div><h1>Novo contrato</h1><p>Escolha o orçamento que vai virar contrato.</p></div></div>
      <NovoContrato propostas={propostas} inicial={inicial} />
    </>
  );
}
