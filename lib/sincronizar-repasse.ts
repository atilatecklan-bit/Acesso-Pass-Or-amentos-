import "server-only";
import { q, q1, json } from "./db";
import { brl } from "./format";
import { hojeBR, lancar, listarMovimentos, registrarRep } from "./repo-repasses";

/**
 * Puxa do PDV (que lê o site acessopass.com.br) os números de venda do evento e grava no financeiro do evento.
 * Precisa de INTEGRACAO_TOKEN (a mesma chave na Vercel do PDV) e do evento ligado ao site (site_id). Leve: no máximo 1 leitura a cada 2 min por evento.
 * Os pedidos reembolsados/cancelados já não contam nas vendas do site, então "reembolsos" fica 0 (senão desconta duas vezes).
 */
export async function puxarDoPdv(eventoId: number, forcar = false): Promise<boolean> {
  const chave = process.env.INTEGRACAO_TOKEN;
  if (!chave) return false;
  const ev = await q1<{ site_id: string | null; dados: unknown }>(`SELECT site_id, dados FROM eventos WHERE id = $1`, [eventoId]);
  if (!ev?.site_id) return false;
  const dados = json<any>(ev.dados) ?? {};
  const f = dados.financeiro ?? {};
  if (!forcar && f.fonte?.startsWith("PDV") && f.atualizadoEm && Date.now() - new Date(f.atualizadoEm).getTime() < 120e3) return true;
  const base = process.env.PDV_URL || "https://pdv-credenciais.vercel.app";
  const r = await fetch(`${base}/api/pos?plataforma=acessopass`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-integracao-token": chave },
    body: JSON.stringify({ acao: "financeiro_evento", evento_id: ev.site_id }),
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  const x = await r.json().catch(() => null);
  if (!r.ok || !x || typeof x.vendasOnline !== "number") throw new Error(x?.erro || x?.error || `PDV respondeu ${r.status}`);
  const novo = {
    ...f,
    vendasOnline: x.vendasOnline,
    taxaOnlineRecebida: x.taxaOnlineRecebida,
    pendente: x.pendente,
    ingressos: x.ingressos + (x.ingressosBilheteria || 0),
    vendasBilheteria: x.vendasBilheteria,
    reembolsos: 0,
    fonte: x.fonte,
    atualizadoEm: x.atualizadoEm,
  };
  await q(`UPDATE eventos SET dados = $1::jsonb WHERE id = $2`, [JSON.stringify({ ...dados, financeiro: novo }), eventoId]);
  return true;
}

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
    await puxarDoPdv(c.evento_id).catch((e) => console.error("puxar do PDV", e)); // falhou: fica o último número (o aviso de "atualizado em" mostra a idade)
    await sincronizarConta(c.id, c.evento_id, null);
  } catch (e) {
    console.error("sincronizar repasse", e);
  }
}
