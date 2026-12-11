import Link from "next/link";
import { atualizarDoEvento } from "@/lib/sincronizar-repasse";
import { notFound } from "next/navigation";
import ContaRepasse from "@/components/repasse/ContaRepasse";
import { exigirUsuario } from "@/lib/auth";
import { q1, json } from "@/lib/db";
import { idadeHoras, infoVendas, lerConta, listarHistorico, resumoConta, vendasAtualizadasEm } from "@/lib/repo-repasses";

export const dynamic = "force-dynamic";

export default async function VerConta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  await exigirUsuario(true);
  const id = Number((await params).id);
  const c = Number.isInteger(id) ? await lerConta(id) : undefined;
  if (!c) notFound();
  await atualizarDoEvento(c);
  const [{ resumo, movimentos, pedidos }, historico, atualizado] = await Promise.all([resumoConta(c), listarHistorico(id), vendasAtualizadasEm(c)]);
  let vendasPainel: number | null = null;
  if (c.evento_id) {
    const ev = await q1<{ dados: unknown }>(`SELECT dados FROM eventos WHERE id = $1`, [c.evento_id]);
    vendasPainel = Number(json<any>(ev?.dados)?.financeiro?.vendasOnline) || 0;
  }
  return (
    <>
      <div className="topo">
        <div>
          <h1>{c.titulo}</h1>
          <p>Repasses · {c.produtor.nome || "produtor não informado"}{c.ativo ? "" : " · conta encerrada"}</p>
        </div>
        <div className="acoes">
          {c.evento_id && <Link className="btn" href={`/eventos/${c.evento_id}`}>Evento</Link>}
          <Link className="btn" href="/repasses">← Repasses</Link>
        </div>
      </div>
      <ContaRepasse
        conta={c}
        resumo={resumo}
        movimentos={movimentos}
        pedidos={pedidos}
        historico={historico.map((h) => ({ ...h, criado_em: String(h.criado_em) }))}
        aba={(await searchParams).aba ?? "pedidos"}
        vendasPainel={vendasPainel}
        atualizado={atualizado}
        idade={idadeHoras(atualizado)}
        info={await infoVendas(c)}
      />
    </>
  );
}
