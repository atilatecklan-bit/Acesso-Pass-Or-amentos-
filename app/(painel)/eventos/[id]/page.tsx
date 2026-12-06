import { notFound } from "next/navigation";
import EventoEditor from "@/components/EventoEditor";
import { exigirUsuario } from "@/lib/auth";
import { lerEvento, listarEventos, listarLancamentos, propostasParaVincular } from "@/lib/repo-eventos";
import { lerEquipamentos, lerSocios } from "@/lib/seed-eventos";
import { FIN_VAZIO } from "@/lib/eventos";

export const metadata = { title: "Evento" };

export default async function Evento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  const ev = Number.isInteger(id) ? await lerEvento(id) : undefined;
  if (!ev) notFound();
  const admin = u.papel === "admin";
  const [todos, equip, propostas, lancs, socios] = await Promise.all([
    listarEventos(), lerEquipamentos(), propostasParaVincular(), admin ? listarLancamentos(id) : Promise.resolve([]), lerSocios(),
  ]);
  const evento = { id: ev.id, nome: ev.nome, data: ev.data, local: ev.local, status: ev.status, proposta_id: ev.proposta_id, site_id: ev.site_id, dados: ev.dados };
  // Colaborador não vê os valores financeiros
  if (!admin) evento.dados = { ...evento.dados, financeiro: { ...FIN_VAZIO } };
  return (
    <EventoEditor
      key={ev.id}
      evento={evento}
      equipamentos={equip}
      outros={todos.filter((o) => o.id !== id).map((o) => ({ id: o.id, nome: o.nome, data: o.data, checklist: o.dados.checklist }))}
      propostas={propostas}
      lancamentos={lancs}
      socios={socios}
      admin={admin}
      abaInicial={(await searchParams).aba}
    />
  );
}
