/* Conta de repasse por evento: extrato, saldo, reservas e pedidos do produtor. Código compartilhado (sem servidor). */

export type Natureza = "credito" | "debito";
export interface TipoMov { rotulo: string; natureza: Natureza; ajuda: string }

export const TIPOS_MOV: Record<string, TipoMov> = {
  vendas: { rotulo: "Vendas online", natureza: "credito", ajuda: "Valor dos ingressos vendidos no site (sem a taxa de conveniência)" },
  vendas_pdv: { rotulo: "Vendas no PDV recebidas pela Acesso Pass", natureza: "credito", ajuda: "Cartão/Pix da bilheteria que caiu na conta da Acesso Pass" },
  pagamento_produtor: { rotulo: "Pagamento do produtor à Acesso Pass", natureza: "credito", ajuda: "Quando o produtor deve e paga a Acesso Pass" },
  ajuste_credito: { rotulo: "Ajuste a favor do produtor", natureza: "credito", ajuda: "Correção ou crédito combinado" },
  orcamento: { rotulo: "Desconto do orçamento", natureza: "debito", ajuda: "Parte do valor do orçamento/serviços retida pela Acesso Pass" },
  taxa: { rotulo: "Taxa da Acesso Pass", natureza: "debito", ajuda: "% sobre vendas combinada no orçamento (ex.: PDV)" },
  taxa_maquina: { rotulo: "Taxa da máquina de cartão", natureza: "debito", ajuda: "O que a maquininha/banco desconta do cartão e do Pix" },
  reembolso: { rotulo: "Reembolso a comprador", natureza: "debito", ajuda: "Cancelamentos devolvidos ao comprador" },
  chargeback: { rotulo: "Chargeback (contestação de cartão)", natureza: "debito", ajuda: "Compra contestada no cartão" },
  repasse: { rotulo: "Repasse ao produtor", natureza: "debito", ajuda: "Entra sozinho ao marcar um pedido como pago; lance aqui só o que foi entregue fora do sistema (ex.: dinheiro em mãos na festa)" },
  terceiro: { rotulo: "Pagamento a terceiro", natureza: "debito", ajuda: "Banda, fornecedor, colaborador ou conta paga a pedido do produtor" },
  ajuste_debito: { rotulo: "Ajuste contra o produtor", natureza: "debito", ajuda: "Correção ou débito combinado" },
};

/** Como o PRODUTOR lê cada linha: nome simples + uma frase explicando, para quem não é da área. */
export const PARA_PRODUTOR: Record<string, { rotulo: string; explica: string }> = {
  vendas: { rotulo: "Vendas no site", explica: "Ingressos que o público comprou pela internet. A taxa de serviço foi paga pelo comprador e não sai do seu dinheiro." },
  vendas_pdv: { rotulo: "Vendas na bilheteria (máquina da Acesso Pass)", explica: "Cartão e Pix passados na nossa maquininha no dia da festa. O valor já vem sem a taxa que o banco cobra da máquina." },
  pagamento_produtor: { rotulo: "Você pagou à Acesso Pass", explica: "Valor que você nos enviou." },
  ajuste_credito: { rotulo: "Acerto a seu favor", explica: "Valor que voltou para você depois de uma conferência." },
  orcamento: { rotulo: "Serviços contratados (orçamento)", explica: "Parte dos serviços combinados com a Acesso Pass, descontada do seu saldo." },
  taxa: { rotulo: "Taxa da Acesso Pass", explica: "O que foi combinado com a Acesso Pass, como a impressão dos ingressos da bilheteria." },
  taxa_maquina: { rotulo: "Taxa da máquina de cartão", explica: "O que o banco desconta de cada venda no cartão ou no Pix." },
  reembolso: { rotulo: "Devolução a comprador", explica: "Dinheiro devolvido a quem cancelou a compra." },
  chargeback: { rotulo: "Compra contestada no cartão", explica: "O comprador pediu o dinheiro de volta ao banco do cartão, e o banco descontou." },
  repasse: { rotulo: "Dinheiro enviado para você", explica: "Pagamento que você pediu e a Acesso Pass já mandou (Pix ou em mãos)." },
  terceiro: { rotulo: "Pago a outra pessoa a seu pedido", explica: "Conta que pagamos por você (banda, fornecedor, equipe)." },
  ajuste_debito: { rotulo: "Acerto descontado", explica: "Valor descontado depois de uma conferência." },
};

export interface Movimento {
  id: number;
  data: string; // AAAA-MM-DD
  tipo: string;
  descricao: string;
  valor: number; // sempre positivo; o tipo diz se é crédito ou débito
  solicitacao_id: number | null;
  estorno_de: number | null;
  autor?: string | null;
  criado_em: string;
  /** crédito conferido e liberado pelo financeiro (débitos já nascem liberados) */
  liberado?: boolean;
  liberado_por_nome?: string | null;
}

/** Créditos que ainda esperam a conferência do financeiro (sem contar os que foram estornados). */
export function aguardandoLiberacao(movs: Movimento[]): Movimento[] {
  const estornados = new Set(movs.filter((m) => m.estorno_de).map((m) => m.estorno_de));
  return movs.filter((m) => m.liberado === false && natureza(m) === "credito" && !m.estorno_de && !estornados.has(m.id));
}

export const natureza = (m: { tipo: string }): Natureza => TIPOS_MOV[m.tipo]?.natureza ?? "debito";
export const sinal = (m: { tipo: string; valor: number }) => (natureza(m) === "credito" ? 1 : -1) * Number(m.valor);

/* ---------- pedidos ---------- */

export type TipoPedido = "saque" | "terceiro";
export const CATEGORIAS_TERCEIRO = ["Banda / artista", "Fornecedor", "Colaborador / equipe", "Conta / boleto", "Imposto / taxa", "Aluguel / estrutura", "Outro"];
export type StatusPedido = "pendente" | "aprovado" | "pago" | "recusado" | "cancelado";
export const STATUS_PEDIDO: Record<StatusPedido, string> = {
  pendente: "Em análise",
  aprovado: "Aprovado · aguardando pagamento",
  pago: "Pago",
  recusado: "Recusado",
  cancelado: "Cancelado",
};
export const SELO_PEDIDO: Record<StatusPedido, string> = { pendente: "enviada", aprovado: "rascunho", pago: "aprovada", recusado: "cancelada", cancelado: "cancelada" };

export type TipoPix = "cpf" | "cnpj" | "email" | "telefone" | "aleatoria";
export const TIPOS_PIX: Record<TipoPix, string> = { cpf: "CPF", cnpj: "CNPJ", email: "E-mail", telefone: "Telefone", aleatoria: "Chave aleatória" };

export interface ChavePix { id: string; tipo: TipoPix; chave: string; titular: string; documento: string; banco: string; origem?: "produtor" | "equipe"; criado_em?: string }

export interface Beneficiario {
  nome: string;
  documento: string;
  forma: "pix" | "boleto";
  pixTipo: TipoPix;
  pix: string;
  banco: string;
  boleto: string;
}

export interface Anexo { nome: string; url: string; tamanho: number }

export interface ParteRepasse { conta: string; valor: number; data: string; idTransacao: string; comprovantes: Anexo[] }

/** Partes do pagamento (pedidos antigos têm um pagamento só). */
export function partesDoPago(p: NonNullable<Pedido["pago"]>): ParteRepasse[] {
  if (p.partes?.length) return p.partes;
  return [{ conta: "", valor: p.valor, data: p.data, idTransacao: p.idTransacao, comprovantes: p.comprovante ? [p.comprovante] : [] }];
}

export interface Pedido {
  id: number;
  conta_id: number;
  numero: number;
  tipo: TipoPedido;
  categoria: string;
  beneficiario: Beneficiario;
  valor: number;
  data_desejada: string;
  descricao: string;
  anexos: Anexo[];
  status: StatusPedido;
  motivo: string;
  pago: {
    data: string;
    valor: number;
    idTransacao: string;
    comprovante: Anexo | null;
    /** quando o repasse saiu de mais de uma conta (cada parte com valor, data, ID e comprovantes) */
    partes?: ParteRepasse[];
  } | null;
  alerta: string; // avisos automáticos (titular diferente, acima do disponível…)
  origem: "produtor" | "painel";
  criado_em: string;
  decidido_em: string | null;
  decisor: string | null;
}

/* ---------- regras ---------- */

export interface Regras {
  /** % das vendas retido para reembolsos e chargebacks */
  reservaPct: number;
  /** dias após a data do evento para liberar a reserva */
  reservaDias: number;
  /** valor mínimo de cada pedido */
  minimo: number;
  /** prazo de pagamento após aprovação (dias úteis) */
  prazoDias: number;
  /** reservar o valor do orçamento ainda não descontado */
  reterOrcamento: boolean;
  valorOrcamento: number;
  /** o produtor pode pedir pagamento a terceiros (banda, fornecedor…) */
  permitirTerceiros: boolean;
  /** saque só para chaves Pix cadastradas (mesma titularidade do produtor) */
  somenteChavesCadastradas: boolean;
  /** chave Pix da Acesso Pass para quando o produtor deve */
  pixAcessoPass: string;
  /** WhatsApp da equipe financeira (o produtor avisa por ali) */
  whatsappEquipe: string;
  observacoes: string;
}

export const REGRAS_PADRAO: Regras = {
  reservaPct: 10,
  reservaDias: 7,
  minimo: 50,
  prazoDias: 1,
  reterOrcamento: true,
  valorOrcamento: 0,
  permitirTerceiros: true,
  somenteChavesCadastradas: true,
  pixAcessoPass: "",
  whatsappEquipe: "",
  observacoes: "",
};

export function normalizarRegras(r: any): Regras {
  const b = { ...REGRAS_PADRAO, ...(r && typeof r === "object" ? r : {}) };
  const n = (v: any, min: number, max: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : d);
  return {
    reservaPct: n(b.reservaPct, 0, 100, 10),
    reservaDias: Math.round(n(b.reservaDias, 0, 365, 7)),
    minimo: n(b.minimo, 0, 1e7, 0),
    prazoDias: Math.round(n(b.prazoDias, 0, 60, 1)),
    reterOrcamento: !!b.reterOrcamento,
    valorOrcamento: n(b.valorOrcamento, 0, 1e10, 0),
    permitirTerceiros: !!b.permitirTerceiros,
    somenteChavesCadastradas: !!b.somenteChavesCadastradas,
    pixAcessoPass: String(b.pixAcessoPass ?? "").slice(0, 200),
    whatsappEquipe: String(b.whatsappEquipe ?? "").slice(0, 30),
    observacoes: String(b.observacoes ?? "").slice(0, 3000),
  };
}

export interface Produtor { nome: string; documento: string; whatsapp: string; email: string; responsavel: string }
export const PRODUTOR_VAZIO: Produtor = { nome: "", documento: "", whatsapp: "", email: "", responsavel: "" };

/* ---------- cálculo do saldo ---------- */

export interface Resumo {
  vendas: number; // vendas brutas (online + PDV recebido)
  creditos: number;
  debitos: number;
  descontos: number; // orçamento + taxas + reembolsos + chargebacks + ajustes contra
  orcamentoDescontado: number;
  repassado: number; // repasses + terceiros pagos
  saldo: number; // créditos − débitos
  reservaOrcamento: number;
  reservaSeguranca: number;
  reservaLiberaEm: string | null;
  /** reserva que já passou do prazo e voltou para o disponível (só informação) */
  reservaLiberada: number;
  reservaLiberadaEm: string | null;
  emAnalise: number; // pedidos pendentes/aprovados ainda não pagos
  aLiberar: number; // créditos esperando a conferência do financeiro
  disponivel: number;
  produtorDeve: number; // quando o saldo não cobre o que é da Acesso Pass
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function somarDias(iso: string, dias: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function calcular(movs: Movimento[], pedidos: Pick<Pedido, "status" | "valor">[], regras: Regras, dataEvento: string | null, hoje = new Date().toISOString().slice(0, 10)): Resumo {
  let creditos = 0, debitos = 0, vendas = 0, orc = 0, repassado = 0;
  const porId = new Map(movs.map((m) => [m.id, m]));
  for (const m of movs) {
    const v = Number(m.valor);
    // estorno anula o lançamento original (não vira "desconto" nem infla as vendas)
    const o = m.estorno_de ? porId.get(m.estorno_de) : undefined;
    if (o) {
      if (natureza(o) === "credito") creditos -= v;
      else debitos -= v;
      if (o.tipo === "vendas" || o.tipo === "vendas_pdv") vendas -= v;
      if (o.tipo === "orcamento") orc -= v;
      if (o.tipo === "repasse" || o.tipo === "terceiro") repassado -= v;
      continue;
    }
    if (natureza(m) === "credito") creditos += v;
    else debitos += v;
    if (correcaoVendas(m)) { vendas -= v; debitos -= v; creditos -= v; continue; }
    if (m.tipo === "vendas" || m.tipo === "vendas_pdv") vendas += v;
    if (m.tipo === "orcamento") orc += v;
    if (m.tipo === "repasse" || m.tipo === "terceiro") repassado += v;
  }
  const saldo = creditos - debitos;
  const reservaOrcamento = regras.reterOrcamento ? Math.max(0, regras.valorOrcamento - orc) : 0;
  const liberaEm = dataEvento ? somarDias(dataEvento, regras.reservaDias) : null;
  const reservaAtiva = !liberaEm || hoje < liberaEm;
  const reservaSeguranca = reservaAtiva ? (vendas * regras.reservaPct) / 100 : 0;
  const emAnalise = pedidos.filter((p) => p.status === "pendente" || p.status === "aprovado").reduce((t, p) => t + Number(p.valor), 0);
  const aLiberar = aguardandoLiberacao(movs).reduce((t, m) => t + Number(m.valor), 0);
  const livre = saldo - reservaOrcamento - reservaSeguranca - emAnalise - aLiberar;
  const encerrado = !!dataEvento && hoje >= (liberaEm ?? dataEvento);
  return {
    vendas: r2(vendas),
    creditos: r2(creditos),
    debitos: r2(debitos),
    descontos: r2(debitos - repassado),
    orcamentoDescontado: r2(orc),
    repassado: r2(repassado),
    saldo: r2(saldo),
    reservaOrcamento: r2(reservaOrcamento),
    reservaSeguranca: r2(reservaSeguranca),
    reservaLiberaEm: reservaAtiva && regras.reservaPct > 0 ? liberaEm : null,
    reservaLiberada: !reservaAtiva && regras.reservaPct > 0 ? r2((vendas * regras.reservaPct) / 100) : 0,
    reservaLiberadaEm: !reservaAtiva && regras.reservaPct > 0 ? liberaEm : null,
    emAnalise: r2(emAnalise),
    aLiberar: r2(aLiberar),
    disponivel: r2(Math.max(0, livre)),
    produtorDeve: r2(saldo < 0 ? -saldo + (encerrado ? reservaOrcamento : 0) : encerrado ? Math.max(0, reservaOrcamento - saldo) : 0),
  };
}

/** "Vendas online: correção do painel" = a leitura automática baixou o total das vendas (é parte das vendas, não um desconto). */
export const correcaoVendas = (m: Movimento) => m.tipo === "ajuste_debito" && m.descricao.startsWith("Vendas online: correção do painel");

/**
 * Extrato para o PRODUTOR: só o que importa para ele entender.
 * - correções estornadas e os estornos somem (se anulam);
 * - as vendas do site (várias atualizações automáticas e correções) viram UMA linha com o total;
 * - o resto (caixas, taxas, repasses, ajustes de verdade) fica como está.
 */
export function extratoProdutor(movs: Movimento[]): Movimento[] {
  const anulados = new Set<number>();
  for (const m of movs) if (m.estorno_de && movs.some((o) => o.id === m.estorno_de)) { anulados.add(m.id); anulados.add(m.estorno_de); }
  const vivos = movs.filter((m) => !anulados.has(m.id));
  const doSite = vivos.filter((m) => m.tipo === "vendas" || correcaoVendas(m));
  const resto = vivos.filter((m) => !doSite.includes(m));
  if (!doSite.length) return resto;
  const total = r2(doSite.reduce((t, m) => t + (correcaoVendas(m) ? -m.valor : m.valor), 0));
  const ultima = doSite.reduce((d, m) => (m.data > d ? m.data : d), doSite[0].data);
  const primeira = doSite.reduce((d, m) => (m.data < d ? m.data : d), doSite[0].data);
  const linha: Movimento = { ...doSite[0], id: -1, tipo: "vendas", valor: total, data: primeira, estorno_de: null, solicitacao_id: null,
    liberado: doSite.every((m) => m.liberado !== false),
    descricao: `Ingressos vendidos no site, já sem a taxa de serviço paga pelo comprador (total atualizado em ${ultima.split("-").reverse().join("/")})` };
  return [linha, ...resto];
}

/** Extrato com saldo acumulado, do mais antigo para o mais novo. */
export function extrato(movs: Movimento[]) {
  // mesmo dia: primeiro o que entra, depois o que sai (o saldo não fica negativo à toa)
  const peso = (m: Movimento) => (natureza(m) === "credito" ? 0 : 1);
  const ord = [...movs].sort((a, b) => (a.data !== b.data ? (a.data < b.data ? -1 : 1) : peso(a) - peso(b) || a.id - b.id));
  let s = 0;
  return ord.map((m) => ({ ...m, saldo: r2((s += sinal(m))) }));
}

/** Texto das regras mostrado ao produtor. */
export function textoRegras(r: Regras, dataEvento: string | null, brl: (v: number) => string): string[] {
  const t: string[] = [];
  if (r.reterOrcamento && r.valorOrcamento > 0)
    t.push(`O valor dos serviços combinados no orçamento (${brl(r.valorOrcamento)}) fica reservado do saldo e é descontado pela Acesso Pass conforme o acordo.`);
  if (r.reservaPct > 0)
    t.push(`${r.reservaPct}% das vendas ficam em reserva de segurança para reembolsos e contestações de cartão, liberada ${r.reservaDias} dia(s) após o evento${dataEvento ? ` (${dataEvento.split("-").reverse().join("/")} + ${r.reservaDias})` : ""}.`);
  if (r.minimo > 0) t.push(`Valor mínimo por pedido: ${brl(r.minimo)}.`);
  t.push(`Pedidos aprovados são pagos via Pix em até ${r.prazoDias} dia(s) útil(eis).`);
  if (r.somenteChavesCadastradas) t.push("O produtor cadastra a própria chave Pix aqui no link, confirmando com o PIN. Os repasses só vão para essas chaves, no nome do produtor (mesmo CPF/CNPJ).");
  if (r.permitirTerceiros) t.push("Você pode pedir pagamento direto a terceiros do evento (banda, fornecedor, colaborador, contas), anexando nota, boleto ou recibo.");
  t.push("Reembolsos e contestações de cartão que acontecerem depois são descontados do saldo; se o saldo não cobrir, o valor é cobrado do produtor.");
  return t;
}

/* ---------- validações ---------- */

export function pixValido(tipo: TipoPix, v: string): boolean {
  const s = v.trim();
  const dig = s.replace(/\D/g, "");
  switch (tipo) {
    case "cpf": return dig.length === 11;
    case "cnpj": return dig.length === 14;
    case "email": return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
    case "telefone": return dig.length >= 10 && dig.length <= 13;
    case "aleatoria": return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
  }
}

export const soDigitos = (v: string) => v.replace(/\D/g, "");
export const boletoValido = (v: string) => [44, 47, 48].includes(soDigitos(v).length);

/** Lê valor em reais digitado de qualquer jeito: 4287,99 · 4.287,99 · 4,287,99 · 4287.99 · R$ 4.287 → número. */
export function lerValor(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = String(v ?? "").replace(/[^\d,.]/g, "");
  if (!s) return 0;
  const dec = s.match(/[.,](\d{1,2})$/); // última vírgula/ponto com 1–2 dígitos = centavos
  const inteiro = (dec ? s.slice(0, -dec[0].length) : s).replace(/[.,]/g, "");
  const n = Number(`${inteiro || "0"}.${dec ? dec[1] : "0"}`);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
