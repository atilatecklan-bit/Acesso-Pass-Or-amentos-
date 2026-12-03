import { brl, dataBR, somarDias, totalProposta } from "./format";
import type { DadosProposta, Frequencia, ModoRepasse, RegraRepasse } from "./types";

export const MODOS: Record<ModoRepasse, { titulo: string; curto: string; explica: string }> = {
  produtor_ticketeira: {
    titulo: "Produtor repassa para a Acesso Pass",
    curto: "Produtor → Acesso Pass",
    explica: "O dinheiro das vendas entra direto na conta do produtor. O produtor repassa à Acesso Pass as taxas e o valor do orçamento.",
  },
  ticketeira_produtor: {
    titulo: "Acesso Pass repassa para o produtor",
    curto: "Acesso Pass → Produtor",
    explica: "O dinheiro das vendas entra na conta da Acesso Pass. A Acesso Pass repassa ao produtor o valor líquido das vendas.",
  },
};

export const FREQUENCIAS: Record<Frequencia, string> = {
  mensal: "mensal",
  quinzenal: "quinzenal",
  semanal: "semanal",
  apos_evento: "único, após o evento",
};

const PLURAL: Record<Frequencia, string> = { mensal: "mensais", quinzenal: "quinzenais", semanal: "semanais", apos_evento: "" };

export const REGRA_PADRAO: Record<ModoRepasse, RegraRepasse> = {
  produtor_ticketeira: {
    modo: "produtor_ticketeira",
    inicioVendas: "",
    primeiroRepasseDias: 30,
    frequencia: "mensal",
    parcelasOrcamento: 5,
    incluirTaxasVendas: true,
    prazoDias: 5,
    formaPagamento: "Pix para a conta da Acesso Pass",
    multaAtraso: 2,
    jurosMes: 1,
    observacoes: [
      "Os valores de venda considerados são os do relatório de vendas do sistema Acesso Pass no período.",
      "Cortesias e ingressos cancelados seguem as taxas da tabela da proposta.",
    ],
  },
  ticketeira_produtor: {
    modo: "ticketeira_produtor",
    inicioVendas: "",
    primeiroRepasseDias: 30,
    frequencia: "mensal",
    parcelasOrcamento: 0,
    incluirTaxasVendas: true,
    prazoDias: 5,
    formaPagamento: "Pix ou TED para conta de titularidade do produtor",
    multaAtraso: 0,
    jurosMes: 0,
    observacoes: [
      "O repasse é feito para conta bancária de mesma titularidade (CPF/CNPJ) do contratante.",
      "Valores de vendas estornadas ou contestadas (chargeback) são descontados no repasse seguinte.",
    ],
  },
};

const somarMeses = (iso: string, n: number) => {
  const [a, m, d] = iso.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + n, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
};

export interface LinhaCronograma {
  n: number;
  quando: string; // data ou prazo relativo
  parcela: number; // parcela do orçamento (0 se não houver)
  taxas: boolean; // inclui taxas das vendas do período
}

/** Calendário de repasses a partir da regra. */
export function cronograma(d: DadosProposta, r: RegraRepasse): LinhaCronograma[] {
  const total = totalProposta(d);
  const qtd = r.frequencia === "apos_evento" ? 1 : r.parcelasOrcamento > 0 ? r.parcelasOrcamento : 0;
  if (!qtd) return [];
  const passo = r.frequencia === "quinzenal" ? 15 : r.frequencia === "semanal" ? 7 : 0;
  const base = Math.floor((total / qtd) * 100) / 100;
  const linhas: LinhaCronograma[] = [];
  for (let i = 0; i < qtd; i++) {
    let quando: string;
    if (r.inicioVendas) {
      const primeiro = somarDias(r.inicioVendas, r.primeiroRepasseDias);
      quando = dataBR(passo ? somarDias(primeiro, passo * i) : somarMeses(primeiro, i));
    } else if (i === 0) {
      quando = `${r.primeiroRepasseDias} dias após o início das vendas`;
    } else {
      quando = passo ? `${passo * i} dias após o 1º repasse` : `${i} ${i === 1 ? "mês" : "meses"} após o 1º repasse`;
    }
    const parcela = r.parcelasOrcamento > 0 ? (i === qtd - 1 ? Math.round((total - base * (qtd - 1)) * 100) / 100 : base) : 0;
    linhas.push({ n: i + 1, quando, parcela, taxas: r.incluirTaxasVendas });
  }
  return linhas;
}

/** As regras principais, em frases curtas, para os destaques do PDF. */
export function destaques(d: DadosProposta, r: RegraRepasse): { titulo: string; texto: string }[] {
  const total = totalProposta(d);
  const primeiraData = r.inicioVendas ? ` (${dataBR(somarDias(r.inicioVendas, r.primeiroRepasseDias))})` : "";
  const inicio = r.inicioVendas ? `início das vendas em ${dataBR(r.inicioVendas)}` : "início das vendas";
  const freq =
    r.frequencia === "apos_evento"
      ? "Repasse único, após o encerramento do evento."
      : `Depois do primeiro, os repasses são ${PLURAL[r.frequencia]}${r.frequencia === "mensal" ? ", sempre no mesmo dia do mês" : ""}.`;
  const parcela = r.parcelasOrcamento > 0 ? total / r.parcelasOrcamento : 0;
  const out: { titulo: string; texto: string }[] = [];

  if (r.modo === "produtor_ticketeira") {
    out.push({ titulo: "Quem recebe as vendas", texto: "O valor dos ingressos entra direto na conta do produtor (contratante)." });
    out.push({
      titulo: "Primeiro repasse",
      texto: `${r.primeiroRepasseDias} dias após o ${inicio}${primeiraData}. ${freq}`,
    });
    const partes: string[] = [];
    if (r.parcelasOrcamento > 0)
      partes.push(`a parcela do orçamento: ${brl(total)} em ${r.parcelasOrcamento}x de ${brl(parcela)}`);
    if (r.incluirTaxasVendas) partes.push("as taxas sobre as vendas do período, conforme o relatório de vendas");
    if (partes.length) out.push({ titulo: "O que é repassado a cada mês", texto: `O produtor repassa à Acesso Pass ${partes.join(" + ")}.` });
    out.push({
      titulo: "Relatório e prazo de pagamento",
      texto: `A Acesso Pass envia o relatório de vendas do período; o produtor paga em até ${r.prazoDias} dias após o envio. Forma de pagamento: ${r.formaPagamento}.`,
    });
  } else {
    out.push({ titulo: "Quem recebe as vendas", texto: "O valor dos ingressos entra na conta da Acesso Pass, que faz o repasse ao produtor." });
    out.push({ titulo: "Primeiro repasse", texto: `${r.primeiroRepasseDias} dias após o ${inicio}${primeiraData}. ${freq}` });
    const desc = ["as taxas do sistema", "os custos dos meios de pagamento"];
    if (r.parcelasOrcamento > 0) desc.push(`a parcela do orçamento (${r.parcelasOrcamento}x de ${brl(parcela)})`);
    out.push({
      titulo: "O que é repassado",
      texto: `O valor das vendas do período, descontados ${desc.join(", ").replace(/, ([^,]*)$/, " e $1")}, conforme o relatório de vendas enviado junto.`,
    });
    out.push({
      titulo: "Conta e conferência",
      texto: `Forma de repasse: ${r.formaPagamento}. O produtor tem ${r.prazoDias} dias após cada repasse para conferir o relatório e contestar valores.`,
    });
  }
  if (r.multaAtraso > 0 || r.jurosMes > 0)
    out.push({
      titulo: "Atraso",
      texto: `Em caso de atraso: multa de ${String(r.multaAtraso).replace(".", ",")}% e juros de ${String(r.jurosMes).replace(".", ",")}% ao mês sobre o valor devido.`,
    });
  return out;
}

export function normalizarRegra(x: any): RegraRepasse | null {
  if (!x || typeof x !== "object") return null;
  const modo: ModoRepasse = x.modo === "ticketeira_produtor" ? "ticketeira_produtor" : "produtor_ticketeira";
  const p = REGRA_PADRAO[modo];
  const n = (v: any, def: number, max = 1e6) => {
    const k = Number(v);
    return Number.isFinite(k) && k >= 0 ? Math.min(k, max) : def;
  };
  return {
    modo,
    inicioVendas: /^\d{4}-\d{2}-\d{2}$/.test(x.inicioVendas ?? "") ? x.inicioVendas : "",
    primeiroRepasseDias: Math.round(n(x.primeiroRepasseDias, p.primeiroRepasseDias, 365)),
    frequencia: (["mensal", "quinzenal", "semanal", "apos_evento"].includes(x.frequencia) ? x.frequencia : p.frequencia) as Frequencia,
    parcelasOrcamento: Math.round(n(x.parcelasOrcamento, p.parcelasOrcamento, 60)),
    incluirTaxasVendas: x.incluirTaxasVendas === undefined ? p.incluirTaxasVendas : Boolean(x.incluirTaxasVendas),
    prazoDias: Math.round(n(x.prazoDias, p.prazoDias, 120)),
    formaPagamento: String(x.formaPagamento ?? p.formaPagamento).slice(0, 200),
    multaAtraso: n(x.multaAtraso, p.multaAtraso, 100),
    jurosMes: n(x.jurosMes, p.jurosMes, 100),
    observacoes: Array.isArray(x.observacoes) ? x.observacoes.map((s: any) => String(s).slice(0, 400)).filter(Boolean).slice(0, 30) : p.observacoes,
  };
}
