import "server-only";
import { q, q1, json } from "./db";
import { FIN_VAZIO, type DadosEvento, type Equipamento, type Financeiro, type Socio } from "./eventos";

/**
 * Catálogo trazido do artefato "Checklist de Catracas" (21 itens com regras por catraca).
 */
export const EQUIPAMENTOS_INICIAIS: Equipamento[] = [
  { id: "catraca", nome: "Catraca pedestal", categoria: "Catracas e leitores", unidade: "un", regra: "por_catraca", fator: 1, aCada: 1, reserva: 0, aplica: "sempre", ativo: true, obs: "Conferir braços e trava" },
  { id: "leitor", nome: "Leitor QR Code / cartão", categoria: "Catracas e leitores", unidade: "un", regra: "por_catraca", fator: 1, aCada: 1, reserva: 0, aplica: "validacao", ativo: true, obs: "Testar leitura antes de embarcar" },
  { id: "chaves", nome: "Chaves das catracas (jogo)", categoria: "Catracas e leitores", unidade: "jogo", regra: "fixo", fator: 1, aCada: 1, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "braco", nome: "Braço de giro reserva", categoria: "Catracas e leitores", unidade: "un", regra: "a_cada", fator: 1, aCada: 4, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "extensao", nome: "Extensão elétrica 20 m", categoria: "Energia", unidade: "un", regra: "por_catraca", fator: 1, aCada: 1, reserva: 1, aplica: "sempre", ativo: true, obs: "" },
  { id: "regua", nome: "Régua / filtro de linha 4 tomadas", categoria: "Energia", unidade: "un", regra: "a_cada", fator: 1, aCada: 2, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "adaptador", nome: "Adaptador de tomada (T / padrão novo)", categoria: "Energia", unidade: "un", regra: "a_cada", fator: 1, aCada: 2, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "nobreak", nome: "Nobreak", categoria: "Energia", unidade: "un", regra: "fixo", fator: 1, aCada: 1, reserva: 0, aplica: "sempre", ativo: true, obs: "Para switch e notebook" },
  { id: "cabo", nome: "Cabo de rede CAT6 montado", categoria: "Rede", unidade: "un", regra: "por_catraca", fator: 1, aCada: 1, reserva: 2, aplica: "sempre", ativo: true, obs: "Medir distância até o switch" },
  { id: "switch", nome: "Switch 8 portas", categoria: "Rede", unidade: "un", regra: "a_cada", fator: 1, aCada: 7, reserva: 0, aplica: "sempre", ativo: true, obs: "7 catracas + 1 porta de uplink" },
  { id: "cabofonte", nome: "Fonte do switch", categoria: "Rede", unidade: "un", regra: "a_cada", fator: 1, aCada: 7, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "rj45", nome: "Conector RJ45", categoria: "Rede", unidade: "un", regra: "por_catraca", fator: 2, aCada: 1, reserva: 10, aplica: "sempre", ativo: true, obs: "" },
  { id: "testador", nome: "Testador de cabo de rede", categoria: "Rede", unidade: "un", regra: "fixo", fator: 1, aCada: 1, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "notebook", nome: "Notebook / servidor de controle", categoria: "TI e controle", unidade: "un", regra: "fixo", fator: 1, aCada: 1, reserva: 0, aplica: "sempre", ativo: true, obs: "Com carregador" },
  { id: "roteador", nome: "Roteador / access point", categoria: "TI e controle", unidade: "un", regra: "fixo", fator: 1, aCada: 1, reserva: 0, aplica: "validacao", ativo: true, obs: "" },
  { id: "contingencia", nome: "Celular / coletor de contingência", categoria: "TI e controle", unidade: "un", regra: "a_cada", fator: 1, aCada: 4, reserva: 0, aplica: "validacao", ativo: true, obs: "Carregados na véspera" },
  { id: "placa", nome: "Placa de sinalização Entrada / Saída", categoria: "Estrutura", unidade: "un", regra: "a_cada", fator: 1, aCada: 4, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "ferramentas", nome: "Kit de ferramentas (chaves, alicate, crimpador)", categoria: "Ferramentas e consumíveis", unidade: "kit", regra: "fixo", fator: 1, aCada: 1, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "abracadeira", nome: "Abraçadeira de nylon", categoria: "Ferramentas e consumíveis", unidade: "un", regra: "por_catraca", fator: 10, aCada: 1, reserva: 20, aplica: "sempre", ativo: true, obs: "" },
  { id: "fitaiso", nome: "Fita isolante", categoria: "Ferramentas e consumíveis", unidade: "rolo", regra: "a_cada", fator: 1, aCada: 4, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
  { id: "silver", nome: "Fita silver tape (fixar cabos no chão)", categoria: "Ferramentas e consumíveis", unidade: "rolo", regra: "a_cada", fator: 1, aCada: 4, reserva: 0, aplica: "sempre", ativo: true, obs: "" },
];

export const SOCIOS_INICIAIS: Socio[] = [
  { nome: "Átila Santos", pct: 50 },
  { nome: "Sócio", pct: 50 },
];

const fin = (p: Partial<Financeiro>): Financeiro => ({ ...FIN_VAZIO, fonte: "Painel acessopass.com.br (Reconciliação Financeira)", atualizadoEm: "2026-12-06", ...p });

/** Eventos lidos do painel acessopass.com.br/admin em 06/12/2026 (sem o Frei Gilson, que é de teste). */
const EVENTOS_INICIAIS: { nome: string; data: string; local: string; status: string; site_id: string; financeiro: Financeiro; proposta?: string }[] = [
  {
    nome: "CAMAROTE EXPOMAV 2026", data: "2026-09-04", local: "", status: "realizado", site_id: "01a03f94-254a-7a87-a75d-c4d7222df61b",
    financeiro: fin({ vendasOnline: 420, taxaOnlinePct: 10, taxaOnlineRecebida: 42, ingressos: 4 }),
  },
  {
    nome: "PAGODE NO PARQUE 360°", data: "2026-10-02", local: "Parque de Exposições de Janaúba", status: "realizado", site_id: "01a049eb-3076-7b33-a8fc-73aaccd86bca",
    financeiro: fin({
      vendasOnline: 14035, taxaOnlinePct: 10, taxaOnlineRecebida: 1403.5, vendasBilheteria: 24770, taxaBilheteriaPct: 0, reembolsos: 4370, ingressos: 1312,
      obs: "Festa parceira: bilheteria sem cobrança de taxa. Site: Pix R$ 12.680,00 + cartão R$ 1.355,00. Bilheteria: dinheiro R$ 21.650,00, Pix R$ 1.310,00, débito R$ 1.170,00, crédito R$ 640,00.",
    }),
  },
  {
    nome: "TARDEZINHA NO PARQUE", data: "2026-10-11", local: "Parque de Exposições de Janaúba", status: "realizado", site_id: "01a10dfc-3620-7d9f-a483-c0f6087d6b1e",
    financeiro: fin({
      vendasOnline: 3200, taxaOnlinePct: 10, taxaOnlineRecebida: 320, vendasBilheteria: 13510, taxaBilheteriaPct: 0, reembolsos: 3040, ingressos: 652,
      obs: "Festa parceira: bilheteria sem cobrança de taxa. Site: Pix R$ 2.960,00 + cartão R$ 240,00. Bilheteria: dinheiro R$ 11.510,00, Pix R$ 720,00, crédito R$ 680,00, débito R$ 600,00.",
    }),
  },
  {
    nome: "DOBRADINHA DE FIM DE ANO", data: "2026-12-19", local: "", status: "vendendo", site_id: "01a21dcc-c4e0-7273-b4d2-15778f6ece4d",
    financeiro: fin({ vendasOnline: 280, taxaOnlinePct: 10, taxaOnlineRecebida: 28, ingressos: 8 }),
  },
  {
    nome: "TRILHA DO NOEL SOLIDÁRIO", data: "2026-12-20", local: "Restaurante do Produtor – Parque de Exposições de Janaúba", status: "vendendo", site_id: "01a1d025-a5f0-7f5f-9b66-5cbbc30e34a5",
    financeiro: fin({ vendasOnline: 160, taxaOnlinePct: 10, taxaOnlineRecebida: 16, ingressos: 2 }),
  },
  {
    nome: "RÉVEILLON PÉ NA AREIA MAZZA", data: "2026-12-31", local: "", status: "vendendo", site_id: "01a1eb2b-7d87-7b66-b1c1-1a00b68cea74",
    financeiro: fin({ vendasOnline: 2220, taxaOnlinePct: 10, taxaOnlineRecebida: 222, ingressos: 24 }),
  },
  {
    nome: "EXPÔ JAÍBA 2027", data: "2027-04-21", local: "Parque de Exposições Jaíba", status: "planejado", site_id: "01a1f8b4-0b9e-707c-8065-0437d3642d31",
    financeiro: fin({ taxaOnlinePct: 10 }), proposta: "2026-0001",
  },
];

let feito = false;

/** Cadastra os dados iniciais uma única vez (eventos, catálogo, sócios, links). */
export async function garantirDadosIniciais() {
  if (feito) return;
  const flag = await q1<{ valor: unknown }>(`SELECT valor FROM config WHERE chave = 'seed_v2'`);
  if (flag) {
    feito = true;
    return;
  }
  // marca antes para não duplicar se duas pessoas abrirem ao mesmo tempo
  const r = await q<{ chave: string }>(
    `INSERT INTO config (chave, valor) VALUES ('seed_v2', 'true'::jsonb) ON CONFLICT (chave) DO NOTHING RETURNING chave`,
  );
  if (!r.length) {
    feito = true;
    return;
  }
  await q(`INSERT INTO config (chave, valor) VALUES ('equipamentos', $1::jsonb) ON CONFLICT (chave) DO NOTHING`, [JSON.stringify(EQUIPAMENTOS_INICIAIS)]);
  await q(`INSERT INTO config (chave, valor) VALUES ('socios', $1::jsonb) ON CONFLICT (chave) DO NOTHING`, [JSON.stringify(SOCIOS_INICIAIS)]);

  for (const e of EVENTOS_INICIAIS) {
    let propostaId: number | null = null;
    if (e.proposta) {
      const p = await q1<{ id: number; total: number; dados: unknown }>(`SELECT id, total::float AS total, dados FROM propostas WHERE numero = $1`, [e.proposta]);
      if (p) {
        propostaId = p.id;
        e.financeiro.orcamentoPrevisto = Number(p.total) || 0;
        const d = json<any>(p.dados);
        if (d?.taxas?.length) {
          const pdv = d.taxas.find((t: any) => /pdv|f[ií]sica/i.test(t.rotulo));
          if (pdv) e.financeiro.taxaBilheteriaPct = Number(String(pdv.valor).replace(/[^\d,]/g, "").replace(",", ".")) || 0;
        }
      }
    }
    const dados: DadosEvento = { financeiro: e.financeiro, checklist: null };
    await q(`INSERT INTO eventos (nome, data, local, status, site_id, proposta_id, dados) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`, [
      e.nome, e.data, e.local, e.status, e.site_id, propostaId, JSON.stringify(dados),
    ]);
  }

  const links: [string, string, string, string, boolean][] = [
    ["Painel Acesso Pass (produtor)", "Sistemas", "https://acessopass.com.br/admin/meus-eventos", "Eventos, lotes, relatórios e reconciliação financeira", false],
    ["Site Acesso Pass", "Sistemas", "https://acessopass.com.br", "Venda online de ingressos", false],
    ["Leitor de QR Code Acesso Pass", "Portaria e catracas", "https://acesso-pass-qr.vercel.app", "Leitor de QR para validar ingressos na entrada", false],
    ["PDV de credenciais / bilheteria", "PDV", "https://pdv-credenciais.vercel.app", "Venda de passaportes e credenciais", false],
    ["Placar Acesso Pass", "Sistemas", "https://placar-acessopass.vercel.app", "", false],
    ["Sistema Acesso Pass Catraca", "Portaria e catracas", "", "Programa das catracas (Raspberry). Download protegido por senha.", true],
  ];
  let ordem = 0;
  for (const [titulo, categoria, url, descricao, protegido] of links) {
    await q(`INSERT INTO links (titulo, categoria, url, descricao, protegido, ordem) VALUES ($1,$2,$3,$4,$5,$6)`, [titulo, categoria, url, descricao, protegido, ordem++]);
  }
  feito = true;
}

export async function lerEquipamentos(): Promise<Equipamento[]> {
  const r = await q1<{ valor: unknown }>(`SELECT valor FROM config WHERE chave = 'equipamentos'`);
  return r ? json<Equipamento[]>(r.valor) : EQUIPAMENTOS_INICIAIS;
}

export async function lerSocios(): Promise<Socio[]> {
  const r = await q1<{ valor: unknown }>(`SELECT valor FROM config WHERE chave = 'socios'`);
  return r ? json<Socio[]>(r.valor) : SOCIOS_INICIAIS;
}
