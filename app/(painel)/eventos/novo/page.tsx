import NovoEvento from "@/components/NovoEvento";
import { exigirUsuario } from "@/lib/auth";
import { propostasParaVincular } from "@/lib/repo-eventos";

export const metadata = { title: "Novo evento" };

export default async function Novo({ searchParams }: { searchParams: Promise<{ proposta?: string }> }) {
  await exigirUsuario();
  const propostaInicial = Number((await searchParams).proposta) || undefined;
  return (
    <>
      <div className="topo"><div><h1>Novo evento</h1><p>Depois de criar, monte o checklist e lance o financeiro.</p></div></div>
      <NovoEvento propostas={await propostasParaVincular()} propostaInicial={propostaInicial} />
    </>
  );
}
