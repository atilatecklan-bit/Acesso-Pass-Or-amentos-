import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { q, q1, json } from "./db";
import { segredo } from "./auth";
import { TIPOS_MOV, calcular, normalizarRegras, PRODUTOR_VAZIO, type ChavePix, type Movimento, type Pedido, type Produtor, type Regras, type Resumo } from "./repasses";

export interface Conta {
  id: number;
  evento_id: number | null;
  titulo: string;
  data_evento: string | null;
  produtor: Produtor;
  chaves: ChavePix[];
  regras: Regras;
  token: string | null;
  tem_pin: boolean;
  ativo: boolean;
  atualizado_em: string;
}

const linhaConta = (r: any): Conta => ({
  id: r.id,
  evento_id: r.evento_id,
  titulo: r.titulo,
  data_evento: r.data_evento,
  produtor: { ...PRODUTOR_VAZIO, ...json<Produtor>(r.produtor) },
  chaves: json<ChavePix[]>(r.chaves) ?? [],
  regras: normalizarRegras(json(r.regras)),
  token: r.token,
  tem_pin: !!r.pin_hash,
  ativo: r.ativo,
  atualizado_em: r.atualizado_em,
});

const CAMPOS_CONTA = `id, evento_id, titulo, data_evento, produtor, chaves, regras, token, pin_hash, ativo, atualizado_em`;

export async function lerConta(id: number) {
  const r = await q1(`SELECT ${CAMPOS_CONTA} FROM repasse_contas WHERE id = $1`, [id]);
  return r ? linhaConta(r) : undefined;
}

export async function contaPorToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return undefined;
  const r = await q1(`SELECT ${CAMPOS_CONTA} FROM repasse_contas WHERE token = $1`, [token]);
  return r ? linhaConta(r) : undefined;
}

export async function pinHash(id: number) {
  return (await q1<{ pin_hash: string | null }>(`SELECT pin_hash FROM repasse_contas WHERE id = $1`, [id]))?.pin_hash ?? null;
}

export async function listarMovimentos(conta: number): Promise<Movimento[]> {
  return q<Movimento>(
    `SELECT m.id, m.data, m.tipo, m.descricao, m.valor::float AS valor, m.solicitacao_id, m.estorno_de, u.nome AS autor, m.criado_em,
       m.liberado, (SELECT nome FROM usuarios WHERE id = m.liberado_por) AS liberado_por_nome
     FROM repasse_movimentos m LEFT JOIN usuarios u ON u.id = m.criado_por WHERE m.conta_id = $1 ORDER BY m.data, m.id`,
    [conta],
  );
}

const linhaPedido = (r: any): Pedido => ({
  ...r,
  valor: Number(r.valor),
  beneficiario: json(r.beneficiario),
  anexos: json(r.anexos) ?? [],
  pago: r.pago ? json(r.pago) : null,
});

const CAMPOS_PEDIDO = `p.id, p.conta_id, p.numero, p.tipo, p.categoria, p.beneficiario, p.valor, p.data_desejada, p.descricao, p.anexos,
  p.status, p.motivo, p.pago, p.alerta, p.origem, p.criado_em, p.decidido_em, u.nome AS decisor`;

export async function listarPedidos(conta: number): Promise<Pedido[]> {
  const r = await q(`SELECT ${CAMPOS_PEDIDO} FROM repasse_pedidos p LEFT JOIN usuarios u ON u.id = p.decidido_por WHERE p.conta_id = $1 ORDER BY p.numero DESC`, [conta]);
  return r.map(linhaPedido);
}

export async function lerPedido(id: number): Promise<Pedido | undefined> {
  const r = await q1(`SELECT ${CAMPOS_PEDIDO} FROM repasse_pedidos p LEFT JOIN usuarios u ON u.id = p.decidido_por WHERE p.id = $1`, [id]);
  return r ? linhaPedido(r) : undefined;
}

export async function pedidosPendentesGerais() {
  const r = await q(
    `SELECT ${CAMPOS_PEDIDO}, c.titulo AS conta_titulo FROM repasse_pedidos p JOIN repasse_contas c ON c.id = p.conta_id
     LEFT JOIN usuarios u ON u.id = p.decidido_por WHERE p.status IN ('pendente','aprovado') ORDER BY p.criado_em`,
  );
  return r.map((x: any) => ({ ...linhaPedido(x), conta_titulo: x.conta_titulo as string }));
}

export async function contarPendentes() {
  return (await q1<{ n: number }>(`SELECT COUNT(*)::int AS n FROM repasse_pedidos WHERE status = 'pendente'`))?.n ?? 0;
}

export async function resumoConta(c: Conta): Promise<{ resumo: Resumo; movimentos: Movimento[]; pedidos: Pedido[] }> {
  const [movimentos, pedidos] = await Promise.all([listarMovimentos(c.id), listarPedidos(c.id)]);
  return { resumo: calcular(movimentos, pedidos, c.regras, c.data_evento, hojeBR()), movimentos, pedidos };
}

export interface InfoVendas { vendasOnline: number; taxaPct: number; taxa: number; pendente: number; atualizadoEm: string | null }

/** Números do site para explicar o saldo ao produtor (vêm do financeiro do evento). */
export async function infoVendas(c: { evento_id: number | null }): Promise<InfoVendas | null> {
  if (!c.evento_id) return null;
  const ev = await q1<{ dados: unknown }>(`SELECT dados FROM eventos WHERE id = $1`, [c.evento_id]);
  const f = json<any>(ev?.dados)?.financeiro;
  if (!f) return null;
  const v = Number(f.vendasOnline) || 0, pct = Number(f.taxaOnlinePct) || 0;
  const taxa = f.taxaOnlineRecebida != null && f.taxaOnlineRecebida !== "" ? Number(f.taxaOnlineRecebida) : (v * pct) / 100;
  return { vendasOnline: v, taxaPct: pct, taxa: Math.round(taxa * 100) / 100, pendente: Number(f.pendente) || 0, atualizadoEm: f.atualizadoEm || null };
}

/** Quando as vendas do evento foram atualizadas pela última vez (financeiro do evento). */
export async function vendasAtualizadasEm(c: { evento_id: number | null }): Promise<string | null> {
  if (!c.evento_id) return null;
  const ev = await q1<{ dados: unknown }>(`SELECT dados FROM eventos WHERE id = $1`, [c.evento_id]);
  return json<any>(ev?.dados)?.financeiro?.atualizadoEm || null;
}

export function idadeHoras(iso: string | null): number | null {
  if (!iso) return null;
  const t = iso.length > 10 ? new Date(iso).getTime() : new Date(iso + "T23:59:59-03:00").getTime();
  return Number.isFinite(t) ? (Date.now() - t) / 3600_000 : null;
}

export async function listarContas() {
  const rows = await q(`SELECT ${CAMPOS_CONTA} FROM repasse_contas ORDER BY ativo DESC, COALESCE(data_evento, '9999') DESC, id DESC`);
  const contas = rows.map(linhaConta);
  return Promise.all(
    contas.map(async (c) => {
      const { resumo, pedidos } = await resumoConta(c);
      return { ...c, resumo, pendentes: pedidos.filter((p) => p.status === "pendente").length };
    }),
  );
}

export interface HistRep { id: number; pedido_id: number | null; acao: string; detalhe: string; ip: string; usuario: string | null; criado_em: string }
export async function listarHistorico(conta: number) {
  return q<HistRep>(
    `SELECT h.id, h.pedido_id, h.acao, h.detalhe, h.ip, u.nome AS usuario, h.criado_em FROM repasse_historico h
     LEFT JOIN usuarios u ON u.id = h.usuario_id WHERE h.conta_id = $1 ORDER BY h.criado_em DESC, h.id DESC LIMIT 300`,
    [conta],
  );
}

export async function registrarRep(conta: number, acao: string, detalhe = "", o: { pedido?: number | null; ip?: string; uid?: number | null } = {}) {
  await q(`INSERT INTO repasse_historico (conta_id, pedido_id, acao, detalhe, ip, usuario_id) VALUES ($1, $2, $3, $4, $5, $6)`, [
    conta, o.pedido ?? null, acao, detalhe.slice(0, 500), o.ip ?? "", o.uid ?? null,
  ]);
}

/** Lança no extrato. Crédito novo (venda, acerto a favor) nasce "aguardando conferência" do financeiro, salvo `liberado: true`.
 *  Débitos e estornos já nascem liberados (só reduzem o saldo). */
export async function lancar(conta: number, m: { data: string; tipo: string; descricao: string; valor: number; solicitacao?: number | null; estorno_de?: number | null; liberado?: boolean }, uid: number | null) {
  const credito = TIPOS_MOV[m.tipo]?.natureza === "credito";
  const liberado = !credito || !!m.estorno_de || m.liberado === true;
  return q1<{ id: number }>(
    `INSERT INTO repasse_movimentos (conta_id, data, tipo, descricao, valor, solicitacao_id, estorno_de, criado_por, liberado, liberado_em, liberado_por)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CASE WHEN $9 AND $10 THEN NOW() END, CASE WHEN $9 AND $10 THEN $8::int END) RETURNING id`,
    [conta, m.data, m.tipo, m.descricao.slice(0, 300), Math.round(m.valor * 100) / 100, m.solicitacao ?? null, m.estorno_de ?? null, uid, liberado, credito],
  );
}

export const hojeBR = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/* ---------- acesso do produtor (link + PIN) ---------- */

const NOME_COOKIE = (id: number) => `ap_rep_${id}`;
const VALIDADE_H = 12;

async function assinatura(id: number, pin: string, exp: number) {
  return createHmac("sha256", Buffer.from(await segredo())).update(`${id}.${pin}.${exp}`).digest("base64url");
}

/** Grava o cookie de acesso depois do PIN conferido. O hash do PIN entra na assinatura: trocar o PIN derruba os acessos. */
export async function liberarAcesso(id: number, pinHashAtual: string) {
  const exp = Date.now() + VALIDADE_H * 3600_000;
  const v = `${exp}.${await assinatura(id, pinHashAtual, exp)}`;
  (await cookies()).set(NOME_COOKIE(id), v, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: VALIDADE_H * 3600 });
}

export async function acessoLiberado(id: number): Promise<boolean> {
  const ph = await pinHash(id);
  if (!ph) return false;
  const v = (await cookies()).get(NOME_COOKIE(id))?.value;
  if (!v) return false;
  const [e, sig] = v.split(".");
  const exp = Number(e);
  if (!exp || exp < Date.now() || !sig) return false;
  const esperado = Buffer.from(await assinatura(id, ph, exp));
  const recebido = Buffer.from(sig);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

/** Bloqueio após 5 PINs errados em 15 minutos. */
export async function pinBloqueado(id: number) {
  const r = await q1<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM repasse_historico WHERE conta_id = $1 AND acao = 'PIN incorreto' AND criado_em > NOW() - INTERVAL '15 minutes'`,
    [id],
  );
  return (r?.n ?? 0) >= 5;
}
