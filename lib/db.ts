import "server-only";
import { Pool } from "pg";

type Row = Record<string, any>;
type Runner = (text: string, params: unknown[]) => Promise<Row[]>;

declare global {
  // eslint-disable-next-line no-var
  var __apRunner: Promise<Runner> | undefined;
  // eslint-disable-next-line no-var
  var __apSchema: Promise<void> | undefined;
}

function url() {
  const u = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!u) throw new Error("Banco de dados não configurado: defina DATABASE_URL (na Vercel, ligue o Neon em Storage).");
  return u;
}

async function criarRunner(): Promise<Runner> {
  const u = url();
  if (u.startsWith("pglite:")) {
    // Banco local para testes, sem servidor Postgres.
    const mod: any = await import(/* webpackIgnore: true */ "@electric-sql/pglite");
    const db = new mod.PGlite(u.slice(7) || undefined);
    return async (text, params) => (await db.query(text, params)).rows as Row[];
  }
  const pool = new Pool({ connectionString: u, max: 3, ssl: u.includes("localhost") ? undefined : { rejectUnauthorized: false } });
  return async (text, params) => (await pool.query(text, params as any[])).rows;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    papel TEXT NOT NULL DEFAULT 'usuario',
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS config (
    chave TEXT PRIMARY KEY,
    valor JSONB NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS propostas (
    id SERIAL PRIMARY KEY,
    numero TEXT UNIQUE,
    cliente TEXT NOT NULL DEFAULT '',
    evento TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'rascunho',
    total NUMERIC(14,2) NOT NULL DEFAULT 0,
    versao INTEGER NOT NULL DEFAULT 1,
    dados JSONB NOT NULL,
    origem_id INTEGER,
    criado_por INTEGER REFERENCES usuarios(id),
    atualizado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS proposta_versoes (
    id SERIAL PRIMARY KEY,
    proposta_id INTEGER NOT NULL REFERENCES propostas(id) ON DELETE CASCADE,
    versao INTEGER NOT NULL,
    dados JSONB NOT NULL,
    total NUMERIC(14,2) NOT NULL DEFAULT 0,
    nota TEXT NOT NULL DEFAULT '',
    criado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (proposta_id, versao)
  )`,
  `CREATE INDEX IF NOT EXISTS propostas_atualizado_idx ON propostas (atualizado_em DESC)`,
  `ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pendente BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS foto TEXT`,
  `ALTER TABLE propostas ADD COLUMN IF NOT EXISTS token_publico TEXT UNIQUE`,
  `ALTER TABLE propostas ADD COLUMN IF NOT EXISTS aprovado_em TIMESTAMPTZ`,
  `ALTER TABLE propostas ADD COLUMN IF NOT EXISTS aprovado_por INTEGER`,
  `ALTER TABLE propostas ADD COLUMN IF NOT EXISTS aprovado_versao INTEGER`,
  `ALTER TABLE propostas ADD COLUMN IF NOT EXISTS aprovado_total NUMERIC(14,2)`,
  `CREATE TABLE IF NOT EXISTS push_inscricoes (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    aparelho TEXT NOT NULL DEFAULT '',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS contratos (
    id SERIAL PRIMARY KEY,
    numero TEXT,
    proposta_id INTEGER REFERENCES propostas(id) ON DELETE SET NULL,
    proposta_versao INTEGER,
    status TEXT NOT NULL DEFAULT 'rascunho',
    dados JSONB NOT NULL,
    hash TEXT,
    token TEXT UNIQUE,
    enviado_em TIMESTAMPTZ,
    assinado_em TIMESTAMPTZ,
    criado_por INTEGER,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS contrato_assinaturas (
    id SERIAL PRIMARY KEY,
    contrato_id INTEGER NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
    papel TEXT NOT NULL,
    nome TEXT NOT NULL,
    documento TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    imagem TEXT NOT NULL,
    ip TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    hash TEXT NOT NULL,
    usuario_id INTEGER,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (contrato_id, papel)
  )`,
  `CREATE TABLE IF NOT EXISTS contrato_historico (
    id SERIAL PRIMARY KEY,
    contrato_id INTEGER NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
    acao TEXT NOT NULL,
    detalhe TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    usuario_id INTEGER,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS eventos (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    data TEXT NOT NULL DEFAULT '',
    local TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'planejado',
    proposta_id INTEGER REFERENCES propostas(id) ON DELETE SET NULL,
    site_id TEXT,
    dados JSONB NOT NULL DEFAULT '{}'::jsonb,
    criado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS repasse_contas (
    id SERIAL PRIMARY KEY,
    evento_id INTEGER REFERENCES eventos(id) ON DELETE SET NULL,
    titulo TEXT NOT NULL,
    data_evento TEXT,
    produtor JSONB NOT NULL DEFAULT '{}'::jsonb,
    chaves JSONB NOT NULL DEFAULT '[]'::jsonb,
    regras JSONB NOT NULL DEFAULT '{}'::jsonb,
    token TEXT UNIQUE,
    pin_hash TEXT,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_por INTEGER,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS repasse_pedidos (
    id SERIAL PRIMARY KEY,
    conta_id INTEGER NOT NULL REFERENCES repasse_contas(id) ON DELETE CASCADE,
    numero INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT '',
    beneficiario JSONB NOT NULL,
    valor NUMERIC(14,2) NOT NULL,
    data_desejada TEXT NOT NULL DEFAULT '',
    descricao TEXT NOT NULL DEFAULT '',
    anexos JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'pendente',
    motivo TEXT NOT NULL DEFAULT '',
    pago JSONB,
    alerta TEXT NOT NULL DEFAULT '',
    origem TEXT NOT NULL DEFAULT 'produtor',
    ip TEXT NOT NULL DEFAULT '',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decidido_em TIMESTAMPTZ,
    decidido_por INTEGER,
    UNIQUE (conta_id, numero)
  )`,
  `CREATE TABLE IF NOT EXISTS repasse_movimentos (
    id SERIAL PRIMARY KEY,
    conta_id INTEGER NOT NULL REFERENCES repasse_contas(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    tipo TEXT NOT NULL,
    descricao TEXT NOT NULL DEFAULT '',
    valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
    solicitacao_id INTEGER REFERENCES repasse_pedidos(id) ON DELETE SET NULL,
    estorno_de INTEGER,
    criado_por INTEGER,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS repasse_historico (
    id SERIAL PRIMARY KEY,
    conta_id INTEGER NOT NULL REFERENCES repasse_contas(id) ON DELETE CASCADE,
    pedido_id INTEGER,
    acao TEXT NOT NULL,
    detalhe TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    usuario_id INTEGER,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE repasse_movimentos ADD COLUMN IF NOT EXISTS liberado BOOLEAN NOT NULL DEFAULT TRUE`,
  `ALTER TABLE repasse_movimentos ADD COLUMN IF NOT EXISTS liberado_em TIMESTAMPTZ`,
  `ALTER TABLE repasse_movimentos ADD COLUMN IF NOT EXISTS liberado_por INTEGER`,
  `CREATE TABLE IF NOT EXISTS lancamentos (
    id SERIAL PRIMARY KEY,
    evento_id INTEGER REFERENCES eventos(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT '',
    descricao TEXT NOT NULL DEFAULT '',
    valor NUMERIC(14,2) NOT NULL DEFAULT 0,
    data TEXT NOT NULL DEFAULT '',
    socio TEXT NOT NULL DEFAULT '',
    pago BOOLEAN NOT NULL DEFAULT TRUE,
    criado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS links (
    id SERIAL PRIMARY KEY,
    titulo TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'Sistemas',
    url TEXT NOT NULL DEFAULT '',
    descricao TEXT NOT NULL DEFAULT '',
    protegido BOOLEAN NOT NULL DEFAULT FALSE,
    senha_hash TEXT,
    ordem INTEGER NOT NULL DEFAULT 0,
    criado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS link_versoes (
    id SERIAL PRIMARY KEY,
    link_id INTEGER NOT NULL REFERENCES links(id) ON DELETE CASCADE,
    versao TEXT NOT NULL DEFAULT '',
    notas TEXT NOT NULL DEFAULT '',
    blob_url TEXT,
    url_externa TEXT,
    nome_arquivo TEXT,
    tamanho BIGINT,
    downloads INTEGER NOT NULL DEFAULT 0,
    criado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
];

async function runner() {
  if (!globalThis.__apRunner) globalThis.__apRunner = criarRunner();
  return globalThis.__apRunner;
}

async function garantirSchema() {
  if (!globalThis.__apSchema) {
    globalThis.__apSchema = (async () => {
      const r = await runner();
      for (const s of SCHEMA) await r(s, []);
    })().catch((e) => {
      globalThis.__apSchema = undefined;
      throw e;
    });
  }
  return globalThis.__apSchema;
}

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  await garantirSchema();
  const r = await runner();
  return (await r(text, params)) as T[];
}

export async function q1<T = Row>(text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(text, params))[0];
}

/** JSONB volta como objeto no pg e às vezes como string em outros drivers. */
export function json<T>(v: unknown): T {
  if (typeof v !== "string") return v as T;
  try {
    return JSON.parse(v) as T;
  } catch {
    return v as unknown as T; // driver já devolveu o texto puro
  }
}
