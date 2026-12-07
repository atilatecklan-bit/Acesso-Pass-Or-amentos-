export type Periodo = "DIAS" | "MESES" | "HORAS" | "UN";

export interface Item {
  descricao: string;
  detalhe?: string;
  qtd: number;
  periodo: number;
  unitario: number;
}

export interface Secao {
  titulo: string;
  colunaPeriodo: Periodo;
  itens: Item[];
}

export interface Taxa {
  rotulo: string;
  detalhe?: string;
  valor: string;
}

export interface MeioPagamento {
  meio: string;
  custo: string;
  recebimento: string;
}

export interface Textos {
  comoDinheiroEntra: string;
  comoDinheiroEntraItens: string[];
  repasseItens: string[];
  repasseNota: string;
  naoIncluso: string[];
  obrigacoes: string[];
  condicoes: string[];
}

export interface Ajuste {
  modo: "desconto" | "acrescimo";
  tipo: "percentual" | "valor";
  valor: number;
  rotulo: string;
}

export type ModoRepasse = "ticketeira_produtor" | "produtor_ticketeira";
export type Frequencia = "mensal" | "quinzenal" | "semanal" | "apos_evento";

export interface RegraRepasse {
  modo: ModoRepasse;
  /** AAAA-MM-DD; vazio = ainda sem data (o PDF mostra prazos relativos) */
  inicioVendas: string;
  /** dias após o início das vendas para o 1º repasse */
  primeiroRepasseDias: number;
  frequencia: Frequencia;
  /** em quantas parcelas o valor do orçamento é pago/abatido (0 = não entra no repasse) */
  parcelasOrcamento: number;
  /** taxas apuradas nos relatórios de venda entram no repasse */
  incluirTaxasVendas: boolean;
  /** prazo para pagar após receber o relatório (produtor → ticketeira) ou para contestar (ticketeira → produtor) */
  prazoDias: number;
  formaPagamento: string;
  multaAtraso: number;
  jurosMes: number;
  /** linhas extras de condições */
  observacoes: string[];
}

export interface DadosProposta {
  cliente: { nome: string; contato: string; documento: string; telefone: string; email: string };
  evento: { nome: string; tipo: string; local: string; datas: string; diasOperacao: string };
  emissao: string; // AAAA-MM-DD
  validade: string; // AAAA-MM-DD
  escopo: string;
  incluso: string[];
  taxas: Taxa[];
  meiosPagamento: MeioPagamento[];
  notaPagamento: string;
  secoes: Secao[];
  rotuloTotal: string;
  taxaSistemaEstimada: number;
  /** Desconto ou acréscimo de negociação sobre o total */
  ajuste?: Ajuste | null;
  /** Regra de repasse do evento (opcional) */
  repasse?: RegraRepasse | null;
  observacoes: string;
  textos: Textos;
}

export interface ItemCatalogo {
  descricao: string;
  unitario: number;
  secao: string;
  colunaPeriodo: Periodo;
}

export interface Configuracoes {
  empresa: { nome: string; site: string; rodape: string };
  validadeDias: number;
  modelo: DadosProposta;
  catalogo: ItemCatalogo[];
  /** Regra padrão de cada modo de repasse */
  repassePadrao: Record<ModoRepasse, RegraRepasse>;
  logo?: string; // data URL opcional
}

export type Status = "rascunho" | "enviada" | "aprovada" | "recusada" | "cancelada";

export const STATUS: { valor: Status; rotulo: string }[] = [
  { valor: "rascunho", rotulo: "Rascunho" },
  { valor: "enviada", rotulo: "Enviada" },
  { valor: "aprovada", rotulo: "Orçamento aprovado" },
  { valor: "recusada", rotulo: "Recusada" },
  { valor: "cancelada", rotulo: "Cancelada" },
];

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  papel: "admin" | "usuario";
  ativo: boolean;
  pendente?: boolean;
  foto?: string | null;
  criado_em?: string;
}

export const ROTULO_PAPEL = { admin: "Administrador", usuario: "Colaborador" } as const;
