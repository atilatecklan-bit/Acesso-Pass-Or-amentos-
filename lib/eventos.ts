/** Tipos e cálculos dos módulos Eventos, Checklist e Financeiro (servem no servidor e no navegador). */

export type StatusEvento = "planejado" | "vendendo" | "realizado" | "cancelado";
export const STATUS_EVENTO: { valor: StatusEvento; rotulo: string }[] = [
  { valor: "planejado", rotulo: "Planejado" },
  { valor: "vendendo", rotulo: "Em vendas" },
  { valor: "realizado", rotulo: "Realizado" },
  { valor: "cancelado", rotulo: "Cancelado" },
];

/* ---------------- checklist ---------------- */
export type Regra = "por_catraca" | "a_cada" | "fixo";
export type ModoOperacao = "contagem" | "validacao";
export const MODOS_OPERACAO: Record<ModoOperacao, string> = {
  contagem: "Só contagem de giro",
  validacao: "Validação de ingresso",
};
export const APLICA: Record<string, string> = { sempre: "Sempre", contagem: "Só contagem de giro", validacao: "Só validação de ingresso" };
export const CATEGORIAS_EQUIP = ["Catracas e leitores", "Energia", "Rede", "TI e controle", "PDV e bilheteria", "Estrutura", "Ferramentas e consumíveis", "Outros"];

export interface Equipamento {
  id: string;
  nome: string;
  categoria: string;
  unidade: string;
  regra: Regra;
  fator: number;
  aCada: number;
  reserva: number;
  aplica: "sempre" | ModoOperacao;
  ativo: boolean;
  obs: string;
}

export interface ItemChecklist {
  k: string;
  eqId: string | null;
  nome: string;
  categoria: string;
  unidade: string;
  regra: Regra | null;
  fator: number;
  aCada: number;
  reserva: number;
  qtd: number;
  manual: boolean;
  obs: string;
}

export type StatusChecklist = "planejamento" | "separacao" | "montado" | "retorno" | "concluido";
export const STATUS_CHECKLIST: { valor: StatusChecklist; rotulo: string }[] = [
  { valor: "planejamento", rotulo: "Planejamento" },
  { valor: "separacao", rotulo: "Separação" },
  { valor: "montado", rotulo: "Montado" },
  { valor: "retorno", rotulo: "Retorno / desmontagem" },
  { valor: "concluido", rotulo: "Concluído" },
];

export interface Checklist {
  catracas: number;
  modo: ModoOperacao;
  responsavel: string;
  status: StatusChecklist;
  obs: string;
  itens: ItemChecklist[];
  chk: Record<string, { sep?: boolean; ret?: boolean }>;
}

export const novaChave = () => "i" + Math.random().toString(36).slice(2, 9);

export function calcQtd(e: { regra: Regra | null; fator: number; aCada: number; reserva: number }, n: number) {
  n = Math.max(0, Number(n) || 0);
  const f = Number(e.fator) || 0;
  const r = Number(e.reserva) || 0;
  let q: number;
  if (e.regra === "por_catraca") q = Math.ceil(f * n);
  else if (e.regra === "a_cada") q = Math.ceil(n / Math.max(1, Number(e.aCada) || 1)) * f;
  else q = f;
  return n === 0 && e.regra !== "fixo" ? 0 : q + r;
}

export function textoRegra(e: { regra: Regra | null; fator: number; aCada: number; reserva: number }) {
  if (!e.regra) return "Item avulso";
  const f = String(e.fator).replace(".", ",");
  let t = e.regra === "por_catraca" ? `${f} por catraca` : e.regra === "a_cada" ? `${f} a cada ${e.aCada} catracas` : `${f} fixo`;
  if (Number(e.reserva)) t += ` + ${e.reserva} reserva`;
  return t;
}

export const aplicaNoModo = (e: Equipamento, modo: ModoOperacao) => !e.aplica || e.aplica === "sempre" || e.aplica === modo;

export function itemDoEquipamento(e: Equipamento, n: number): ItemChecklist {
  return {
    k: novaChave(),
    eqId: e.id,
    nome: e.nome,
    categoria: e.categoria || "Outros",
    unidade: e.unidade || "un",
    regra: e.regra,
    fator: e.fator,
    aCada: e.aCada || 1,
    reserva: e.reserva || 0,
    qtd: calcQtd(e, n),
    manual: false,
    obs: e.obs || "",
  };
}

export const recalcular = (itens: ItemChecklist[], n: number) =>
  itens.map((i) => (i.manual || !i.regra ? i : { ...i, qtd: calcQtd(i, n) }));

export function checklistNovo(equip: Equipamento[], catracas = 8, modo: ModoOperacao = "validacao"): Checklist {
  return {
    catracas,
    modo,
    responsavel: "",
    status: "planejamento",
    obs: "",
    itens: equip.filter((e) => e.ativo !== false && aplicaNoModo(e, modo)).map((e) => itemDoEquipamento(e, catracas)),
    chk: {},
  };
}

export function ordenarItens(its: ItemChecklist[]) {
  const ci = (c: string) => {
    const x = CATEGORIAS_EQUIP.indexOf(c);
    return x < 0 ? 98 : x;
  };
  return [...its].sort((a, b) => ci(a.categoria) - ci(b.categoria) || a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
}

export function progresso(c?: Checklist | null) {
  const its = c?.itens ?? [];
  const chk = c?.chk ?? {};
  return { tot: its.length, sep: its.filter((i) => chk[i.k]?.sep).length, ret: its.filter((i) => chk[i.k]?.ret).length };
}

/** Nome sem ano/números, para achar as edições anteriores do mesmo evento. */
export const nomeBase = (s: string) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\d+/g, "")
    .replace(/[^a-z ]/gi, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/* ---------------- financeiro ---------------- */
export interface Financeiro {
  /** vendas pelo site (valor dos ingressos, sem a taxa) */
  vendasOnline: number;
  /** % da taxa de conveniência sobre as vendas do site (padrão 10%) */
  taxaOnlinePct: number;
  /** valor da taxa online efetivamente recebido; null = calcular pelo % */
  taxaOnlineRecebida: number | null;
  vendasBilheteria: number;
  /** % cobrado sobre a bilheteria (0 = festa parceira, sem cobrança) */
  taxaBilheteriaPct: number;
  reembolsos: number;
  /** cobranças geradas e ainda não pagas (Pix em aberto) — não entram no saldo */
  pendente: number;
  ingressos: number;
  /** valor do orçamento (equipamentos/equipe) combinado com o produtor */
  orcamentoPrevisto: number;
  /** quanto do orçamento já foi recebido */
  orcamentoRecebido: number;
  fonte: string;
  atualizadoEm: string;
  obs: string;
}

export const FIN_VAZIO: Financeiro = {
  vendasOnline: 0,
  taxaOnlinePct: 10,
  taxaOnlineRecebida: null,
  vendasBilheteria: 0,
  taxaBilheteriaPct: 0,
  reembolsos: 0,
  pendente: 0,
  ingressos: 0,
  orcamentoPrevisto: 0,
  orcamentoRecebido: 0,
  fonte: "",
  atualizadoEm: "",
  obs: "",
};

export interface DadosEvento {
  financeiro: Financeiro;
  checklist: Checklist | null;
  contato?: string;
  anotacoes?: string;
}

export interface Lancamento {
  id: number;
  evento_id: number | null;
  tipo: "receita" | "despesa";
  categoria: string;
  descricao: string;
  valor: number;
  data: string;
  socio: string;
  pago: boolean;
}

export const CATEGORIAS_DESPESA = ["Equipe / diárias", "Transporte e combustível", "Alimentação", "Hospedagem", "Equipamentos e manutenção", "Bobinas e consumíveis", "Taxas de pagamento", "Marketing", "Outros"];
export const CATEGORIAS_RECEITA = ["Orçamento / serviço", "Taxa extra", "Venda de equipamento", "Outros"];

export interface Socio {
  nome: string;
  pct: number;
}

const c2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function resultadoEvento(f: Financeiro, lancs: Pick<Lancamento, "tipo" | "valor" | "pago">[]) {
  const taxaOnline = f.taxaOnlineRecebida != null ? c2(f.taxaOnlineRecebida) : c2((f.vendasOnline * f.taxaOnlinePct) / 100);
  const taxaBilheteria = c2((f.vendasBilheteria * f.taxaBilheteriaPct) / 100);
  const orcamento = c2(f.orcamentoRecebido);
  const outrasReceitas = c2(lancs.filter((l) => l.tipo === "receita").reduce((t, l) => t + Number(l.valor), 0));
  const despesas = c2(lancs.filter((l) => l.tipo === "despesa").reduce((t, l) => t + Number(l.valor), 0));
  const despesasPendentes = c2(lancs.filter((l) => l.tipo === "despesa" && !l.pago).reduce((t, l) => t + Number(l.valor), 0));
  const receita = c2(taxaOnline + taxaBilheteria + orcamento + outrasReceitas);
  const aReceber = c2(Math.max(0, f.orcamentoPrevisto - f.orcamentoRecebido));
  return {
    taxaOnline,
    taxaBilheteria,
    orcamento,
    outrasReceitas,
    receita,
    despesas,
    despesasPendentes,
    lucro: c2(receita - despesas),
    aReceber,
    movimentado: c2(f.vendasOnline + f.vendasBilheteria),
  };
}

export function divisao(lucro: number, socios: Socio[]) {
  return socios.map((s) => ({ ...s, valor: c2((lucro * (Number(s.pct) || 0)) / 100) }));
}
