import "server-only";
import { q, q1 } from "./db";
import { brl } from "./format";
import { calcular } from "./repasses";
import { listarMovimentos, listarPedidos, registrarRep, hojeBR, type Conta } from "./repo-repasses";
import { validarPedido } from "./validar-repasse";
import { avisarPedido } from "./notificar";

/** Cria um pedido (pelo link do produtor ou pelo painel). Devolve erro ou o id. */
export async function criarPedido(c: Conta, body: any, meta: { origem: "produtor" | "painel"; ip: string; uid: number | null; base?: string }): Promise<{ erro: string } | { id: number; numero: number }> {
  if (!c.ativo) return { erro: "Esta conta de repasse está encerrada." };
  const v = validarPedido(body, c);
  if (typeof v === "string") return { erro: v };
  const [movs, peds] = await Promise.all([listarMovimentos(c.id), listarPedidos(c.id)]);
  const r = calcular(movs, peds, c.regras, c.data_evento, hojeBR());
  if (v.valor > r.disponivel) {
    if (!v.adiantamento)
      return { erro: `O valor pedido (${brl(v.valor)}) é maior que o disponível agora (${brl(r.disponivel)}). Marque “pedir como adiantamento” para a Acesso Pass analisar.` };
    v.alertas.push(`Adiantamento: ${brl(v.valor - r.disponivel)} acima do disponível`);
  }
  const ja = await q1(`SELECT 1 FROM repasse_pedidos WHERE conta_id = $1 AND status = 'pendente' AND valor = $2 AND beneficiario->>'pix' = $3 AND criado_em > NOW() - INTERVAL '2 minutes'`, [c.id, v.valor, v.beneficiario.pix]);
  if (ja) return { erro: "Este pedido acabou de ser enviado. Confira a lista de pedidos." };
  for (let i = 0; i < 3; i++) {
    try {
      const n = (await q1<{ n: number }>(`SELECT COALESCE(MAX(numero), 0) + 1 AS n FROM repasse_pedidos WHERE conta_id = $1`, [c.id]))!.n;
      const row = await q1<{ id: number }>(
        `INSERT INTO repasse_pedidos (conta_id, numero, tipo, categoria, beneficiario, valor, data_desejada, descricao, anexos, alerta, origem, ip)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9::jsonb,$10,$11,$12) RETURNING id`,
        [c.id, n, v.tipo, v.categoria, JSON.stringify(v.beneficiario), v.valor, v.data_desejada, v.descricao, JSON.stringify(v.anexos), v.alertas.join(" · "), meta.origem, meta.ip],
      );
      const quem = v.tipo === "saque" ? `repasse para ${v.beneficiario.nome}` : `${v.categoria}: ${v.beneficiario.nome}`;
      await registrarRep(c.id, `Pedido nº ${n} recebido`, `${brl(v.valor)} · ${quem}${meta.origem === "painel" ? " (lançado no painel)" : ""}`, { pedido: row!.id, ip: meta.ip, uid: meta.uid });
      await q(`UPDATE repasse_contas SET atualizado_em = NOW() WHERE id = $1`, [c.id]);
      if (meta.origem === "produtor" && meta.base) {
        const dest = v.tipo === "saque" ? `Repasse ao produtor · Pix ${v.beneficiario.pix} (${v.beneficiario.nome})` : `${v.categoria}: ${v.beneficiario.nome}${v.descricao ? ` — ${v.descricao}` : ""}`;
        try {
          await avisarPedido({ contaId: c.id, evento: c.titulo, numero: n, valor: v.valor, destino: dest, alertas: v.alertas, base: meta.base });
        } catch (e) {
          console.error("aviso de pedido", e);
        }
      }
      return { id: row!.id, numero: n };
    } catch (e: any) {
      if (!String(e?.message).includes("unique") && !String(e?.code).includes("23505")) throw e;
    }
  }
  return { erro: "Não foi possível registrar agora. Tente de novo." };
}
