import { usuarioApi } from "@/lib/auth";
import { q1, json } from "@/lib/db";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { brl } from "@/lib/format";
import { hojeBR, lancar, lerConta, listarMovimentos, registrarRep } from "@/lib/repo-repasses";

/** Puxa as vendas online e os reembolsos do financeiro do evento e lança só a diferença. */
export async function POST(_req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const conta = await lerConta(id);
  if (!conta) return erro("Conta não encontrada.", 404);
  if (!conta.evento_id) return erro("Esta conta não está ligada a um evento.");
  const ev = await q1<{ dados: unknown }>(`SELECT dados FROM eventos WHERE id = $1`, [conta.evento_id]);
  const f = json<any>(ev?.dados)?.financeiro ?? {};
  const movs = await listarMovimentos(id);
  // soma líquida por tipo, já considerando estornos
  const soma = (tipo: string) => {
    let s = 0;
    for (const m of movs) {
      if (m.tipo === tipo) s += m.valor;
      if (m.estorno_de && movs.find((x) => x.id === m.estorno_de)?.tipo === tipo) s -= m.valor;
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
    if (dif > 0) await lancar(id, { data: hoje, tipo, descricao: `Atualização do painel (total ${brl(alvo)})`, valor: dif }, u.id);
    else await lancar(id, { data: hoje, tipo: tipo === "vendas" ? "ajuste_debito" : "ajuste_credito", descricao: `${rot}: correção do painel (total ${brl(alvo)})`, valor: -dif }, u.id);
    feitos.push(`${rot} ${dif > 0 ? "+" : "−"} ${brl(Math.abs(dif))}`);
  }
  if (feitos.length) await registrarRep(id, "Vendas sincronizadas com o financeiro do evento", feitos.join(" · "), { uid: u.id });
  return ok({ feitos });
}
