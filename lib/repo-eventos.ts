import "server-only";
import { q, q1, json } from "./db";
import { FIN_VAZIO, type DadosEvento, type Lancamento, type StatusEvento } from "./eventos";
import { garantirDadosIniciais } from "./seed-eventos";

export interface EventoLinha {
  id: number;
  nome: string;
  data: string;
  local: string;
  status: StatusEvento;
  proposta_id: number | null;
  proposta_numero: string | null;
  site_id: string | null;
  dados: DadosEvento;
  atualizado_em: string;
}

const CAMPOS = `e.id, e.nome, e.data, e.local, e.status, e.proposta_id, p.numero AS proposta_numero, e.site_id, e.dados, e.atualizado_em`;

function normalizar(r: any): EventoLinha {
  const d = json<DadosEvento>(r.dados) ?? ({} as DadosEvento);
  r.dados = { ...d, financeiro: { ...FIN_VAZIO, ...(d.financeiro ?? {}) }, checklist: d.checklist ?? null };
  return r as EventoLinha;
}

export async function listarEventos(): Promise<EventoLinha[]> {
  await garantirDadosIniciais();
  const r = await q<any>(`SELECT ${CAMPOS} FROM eventos e LEFT JOIN propostas p ON p.id = e.proposta_id ORDER BY e.data DESC, e.id DESC`);
  return r.map(normalizar);
}

export async function lerEvento(id: number): Promise<EventoLinha | undefined> {
  await garantirDadosIniciais();
  const r = await q1<any>(`SELECT ${CAMPOS} FROM eventos e LEFT JOIN propostas p ON p.id = e.proposta_id WHERE e.id = $1`, [id]);
  return r ? normalizar(r) : undefined;
}

export async function listarLancamentos(eventoId?: number): Promise<Lancamento[]> {
  const r = await q<any>(
    `SELECT id, evento_id, tipo, categoria, descricao, valor::float AS valor, data, socio, pago FROM lancamentos
     ${eventoId ? "WHERE evento_id = $1" : ""} ORDER BY data DESC, id DESC`,
    eventoId ? [eventoId] : [],
  );
  return r as Lancamento[];
}

export async function propostasParaVincular() {
  return q<{ id: number; numero: string; cliente: string; evento: string; total: number }>(
    `SELECT id, numero, cliente, evento, total::float AS total FROM propostas ORDER BY atualizado_em DESC LIMIT 200`,
  );
}

/* ---------- links e arquivos ---------- */
export interface VersaoLink {
  id: number;
  versao: string;
  notas: string;
  arquivo: boolean;
  url_externa: string | null;
  nome_arquivo: string | null;
  tamanho: number | null;
  downloads: number;
  criado_em: string;
  autor: string | null;
}

export interface LinkItem {
  id: number;
  titulo: string;
  categoria: string;
  url: string;
  descricao: string;
  protegido: boolean;
  tem_senha: boolean;
  ordem: number;
  versoes: VersaoLink[];
}

/** Lista links e programas. Nunca devolve o endereço real dos arquivos (blob_url). */
export async function listarLinks(): Promise<LinkItem[]> {
  await garantirDadosIniciais();
  const links = await q<any>(
    `SELECT id, titulo, categoria, url, descricao, protegido, (senha_hash IS NOT NULL) AS tem_senha, ordem FROM links ORDER BY categoria, ordem, titulo`,
  );
  const vs = await q<any>(
    `SELECT v.id, v.link_id, v.versao, v.notas, (v.blob_url IS NOT NULL) AS arquivo, v.url_externa, v.nome_arquivo, v.tamanho::float AS tamanho,
            v.downloads, v.criado_em, u.nome AS autor
     FROM link_versoes v LEFT JOIN usuarios u ON u.id = v.criado_por ORDER BY v.criado_em DESC, v.id DESC`,
  );
  // Item protegido: esconde também o link externo e o link principal (só sai pelo download com senha).
  return links.map((l) => ({
    ...l,
    url: l.protegido ? "" : l.url,
    versoes: vs.filter((v) => v.link_id === l.id).map((v) => (l.protegido ? { ...v, url_externa: null } : v)),
  }));
}
