import "server-only";
import { createHash } from "crypto";
import { q, q1, json } from "./db";
import { conteudoCanonico, normalizarModelo, type Assinatura, type DadosContrato, type ModeloContrato, type StatusContrato } from "./contratos";

export interface ContratoLinha {
  id: number;
  numero: string;
  proposta_id: number | null;
  proposta_numero: string | null;
  proposta_versao: number | null;
  status: StatusContrato;
  contratante: string;
  evento: string;
  valor: number;
  token: string | null;
  hash: string | null;
  enviado_em: string | null;
  assinado_em: string | null;
  criado_em: string;
  atualizado_em: string;
  autor: string | null;
  assinaturas: number;
}
export interface Contrato extends ContratoLinha {
  dados: DadosContrato;
}
export interface Historico { id: number; acao: string; detalhe: string; ip: string; usuario: string | null; criado_em: string }

const CAMPOS = `c.id, c.numero, c.proposta_id, p.numero AS proposta_numero, c.proposta_versao, c.status, c.token, c.hash,
  c.enviado_em, c.assinado_em, c.criado_em, c.atualizado_em, u.nome AS autor,
  c.dados->'contratante'->>'nome' AS contratante, COALESCE(c.dados->'anexo'->'evento'->>'nome', '') AS evento,
  (c.dados->>'valor')::float AS valor,
  (SELECT COUNT(*)::int FROM contrato_assinaturas a WHERE a.contrato_id = c.id) AS assinaturas`;
const DE = `FROM contratos c LEFT JOIN propostas p ON p.id = c.proposta_id LEFT JOIN usuarios u ON u.id = c.criado_por`;

export async function listarContratos() {
  return q<ContratoLinha>(`SELECT ${CAMPOS} ${DE} ORDER BY c.atualizado_em DESC`);
}

export async function lerContrato(id: number): Promise<Contrato | undefined> {
  const r = await q1<any>(`SELECT ${CAMPOS}, c.dados ${DE} WHERE c.id = $1`, [id]);
  return r ? { ...r, dados: json<DadosContrato>(r.dados) } : undefined;
}

export async function contratoPorToken(token: string): Promise<Contrato | undefined> {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return undefined;
  const r = await q1<any>(`SELECT ${CAMPOS}, c.dados ${DE} WHERE c.token = $1`, [token]);
  return r ? { ...r, dados: json<DadosContrato>(r.dados) } : undefined;
}

export async function listarAssinaturas(id: number) {
  return q<Assinatura>(
    `SELECT id, papel, nome, documento, email, imagem, ip, user_agent, hash, criado_em FROM contrato_assinaturas WHERE contrato_id = $1 ORDER BY criado_em`,
    [id],
  );
}

export async function listarHistorico(id: number) {
  return q<Historico>(
    `SELECT h.id, h.acao, h.detalhe, h.ip, u.nome AS usuario, h.criado_em FROM contrato_historico h
     LEFT JOIN usuarios u ON u.id = h.usuario_id WHERE h.contrato_id = $1 ORDER BY h.criado_em DESC, h.id DESC`,
    [id],
  );
}

export async function registrar(id: number, acao: string, detalhe = "", ip = "", uid: number | null = null) {
  await q(`INSERT INTO contrato_historico (contrato_id, acao, detalhe, ip, usuario_id) VALUES ($1, $2, $3, $4, $5)`, [id, acao, detalhe, ip, uid]);
}

export const hashContrato = (numero: string, d: DadosContrato) => createHash("sha256").update(conteudoCanonico(numero, d)).digest("hex");

export async function lerModelo(): Promise<ModeloContrato> {
  const r = await q1<{ valor: unknown }>(`SELECT valor FROM config WHERE chave = 'contrato'`);
  return normalizarModelo(r ? json(r.valor) : null);
}

export async function salvarModelo(m: ModeloContrato) {
  await q(
    `INSERT INTO config (chave, valor) VALUES ('contrato', $1::jsonb) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`,
    [JSON.stringify(m)],
  );
}

/** IP de quem está acessando (atrás do proxy da Vercel). */
export function ipDe(req: Request) {
  const h = req.headers;
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 64);
}
