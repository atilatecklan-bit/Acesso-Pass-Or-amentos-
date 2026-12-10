import "server-only";
import { q1, json } from "./db";
import { brl } from "./format";
import { hojeBR, lancar, listarMovimentos, registrarRep } from "./repo-repasses";

/** Lança na conta de repasse a diferença entre o financeiro do evento (vendas online e reembolsos) e o que já está no extrato. */
export async function sincronizarConta(contaId: number, eventoId: number, uid: number | null): Promise<string[]> {
  const ev = await q1<{ dados: unknown }>(`SELECT dados FROM eventos WHERE id = $1`, [eventoId]);
  const f = json<any>(ev?.dados)?.financeiro ?? {};
  const movs = await listarMovimentos(contaId);
  const soma = (tipo: string) => {
    let s = 0;
    for (const m of movs) {
      if (m.tipo === tipo) s += m.valor;
      if (m.estorno_de && movs.find((x) => x.id === m.estorno_de)?.tipo === tipo) s -= m.valor;
      if (m.descricao.startsWith(`${tipo === "vendas" ? "Vendas online" : "Reembolsos"}: correção do painel`)) s += m.tipo.endsWith("debito") ? -m.valor : m.valor;
    }
    return Math.round(s * 100) / 100;
  };
  const feitos: string[] = [];
  const hoje = hojeBR();
  for (const [tipo, alvo, rot] of [
    ["vendas", Number(f.vendasOnline) || 0, "Vendas online"],
    ["reembolso", Number(f.reembolsos) || 0, "Reembolsos"],
  ] as const) {
    const dif = Math.round((alvo - soma(tipo)) * 100) / 100;
    if (Math.abs(dif) < 0.01) continue;
    if (dif > 0) await lancar(contaId, { data: hoje, tipo, descricao: `Atualização do painel (total ${brl(alvo)})`, valor: dif }, uid);
    else
      await lancar(contaId, { data: hoje, tipo: tipo === "vendas" ? "ajuste_debito" : "ajuste_credito", descricao: `${rot}: correção do painel (total ${brl(alvo)})`, valor: -dif }, uid);
    feitos.push(`${rot} ${dif > 0 ? "+" : "−"} ${brl(Math.abs(dif))}`);
  }
  if (feitos.length) await registrarRep(contaId, "Vendas sincronizadas com o financeiro do evento", feitos.join(" · "), { uid });
  return feitos;
}

/** Antes de mostrar uma conta: traz as vendas do financeiro do evento (só lança se mudou). */
export async function atualizarDoEvento(c: { id: number; evento_id: number | null; ativo: boolean }) {
  if (!c.evento_id || !c.ativo) return;
  try {
    await sincronizarConta(c.id, c.evento_id, null);
  } catch (e) {
    console.error("sincronizar repasse", e);
  }
}
