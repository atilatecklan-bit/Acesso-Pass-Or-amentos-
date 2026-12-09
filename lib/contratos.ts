import { brl, dataBR, totalProposta } from "./format";
import { destaques } from "./repasse";
import type { DadosProposta } from "./types";

/* ---------- tipos ---------- */

export interface Parte {
  nome: string; // razão social ou nome completo
  documento: string; // CNPJ ou CPF
  endereco: string;
  representante: string;
  representanteDoc: string; // CPF do representante
  email: string;
  telefone: string;
}

export interface Clausula {
  titulo: string;
  texto: string;
}

export interface DadosContrato {
  contratante: Parte;
  contratada: Parte;
  clausulas: Clausula[];
  valor: number;
  cidade: string;
  /** Anexo I com os itens do orçamento (cópia congelada no momento da geração) */
  anexo: DadosProposta | null;
}

export interface ModeloContrato {
  contratada: Parte;
  cidade: string;
  foro: string;
  clausulas: Clausula[];
}

export type StatusContrato = "rascunho" | "enviado" | "assinado" | "cancelado";
export const STATUS_CONTRATO: Record<StatusContrato, string> = {
  rascunho: "Rascunho",
  enviado: "Aguardando assinatura",
  assinado: "Assinado",
  cancelado: "Cancelado",
};
export type Papel = "contratante" | "contratada";
export const PAPEL: Record<Papel, string> = { contratante: "Contratante", contratada: "Contratada" };

export interface Assinatura {
  id: number;
  papel: Papel;
  nome: string;
  documento: string;
  email: string;
  imagem: string;
  ip: string;
  user_agent: string;
  hash: string;
  criado_em: string;
}

export const PARTE_VAZIA: Parte = { nome: "", documento: "", endereco: "", representante: "", representanteDoc: "", email: "", telefone: "" };

/* ---------- modelo padrão ---------- */

export const MODELO_PADRAO: ModeloContrato = {
  contratada: {
    nome: "ACESSO PASS",
    documento: "",
    endereco: "",
    representante: "Átila Santos",
    representanteDoc: "",
    email: "",
    telefone: "",
  },
  cidade: "Janaúba/MG",
  foro: "Janaúba/MG",
  clausulas: [
    {
      titulo: "Do objeto",
      texto:
        "O presente contrato tem por objeto a prestação, pela CONTRATADA, de serviços de venda de ingressos, bilheteria, credenciamento e controle de acesso para o evento {evento}, a ser realizado em {local}, nas datas {datas}, conforme o escopo e os itens descritos no Anexo I (orçamento nº {numero_orcamento}, versão {versao_orcamento}), que faz parte integrante deste contrato.",
    },
    {
      titulo: "Do preço",
      texto:
        "Pelos serviços contratados, a CONTRATANTE pagará à CONTRATADA o valor total de {valor} ({valor_extenso}), conforme detalhado no Anexo I.\nAlém desse valor, incidem as taxas sobre as vendas de ingressos descritas no Anexo I:\n{taxas}",
    },
    {
      titulo: "Do pagamento e dos repasses",
      texto: "{repasse}",
    },
    {
      titulo: "Das obrigações da CONTRATADA",
      texto:
        "a) Disponibilizar a plataforma de venda de ingressos e os equipamentos previstos no Anexo I, em condições de funcionamento;\nb) Prestar suporte técnico durante o período de vendas e nos dias de operação do evento;\nc) Enviar à CONTRATANTE os relatórios de vendas do período;\nd) Manter sigilo sobre os dados do evento e dos compradores, utilizando-os somente para a execução deste contrato.",
    },
    {
      titulo: "Das obrigações da CONTRATANTE",
      texto:
        "a) Fornecer as informações do evento (setores, lotes, preços e datas) com antecedência para a configuração das vendas;\nb) Garantir, no local do evento, a infraestrutura necessária à operação:\n{obrigacoes}\nc) Responsabilizar-se pela guarda dos equipamentos da CONTRATADA durante a montagem, a realização e a desmontagem do evento, ressarcindo eventuais danos, perdas ou furtos;\nd) Efetuar os pagamentos e repasses nos prazos combinados.",
    },
    {
      titulo: "Do que não está incluso",
      texto: "Não fazem parte deste contrato, ficando a cargo da CONTRATANTE:\n{nao_incluso}",
    },
    {
      titulo: "Do cancelamento e da rescisão",
      texto:
        "Em caso de cancelamento ou adiamento do evento, a CONTRATANTE deverá comunicar a CONTRATADA por escrito, permanecendo responsável pelos valores dos serviços já prestados e pelas taxas das vendas já realizadas, bem como pelo reembolso aos compradores conforme a legislação aplicável.\nO descumprimento de qualquer cláusula permite à parte prejudicada rescindir o contrato, mediante notificação, sem prejuízo das perdas e danos.",
    },
    {
      titulo: "Da proteção de dados",
      texto:
        "As partes se comprometem a tratar os dados pessoais dos compradores, participantes e credenciados conforme a Lei nº 13.709/2018 (LGPD). Os dados dos compradores pertencem à CONTRATANTE e não serão comercializados nem divulgados pela CONTRATADA.",
    },
    {
      titulo: "Da vigência",
      texto: "Este contrato vigora a partir da data da assinatura até a conclusão dos repasses e da prestação de contas do evento.",
    },
    {
      titulo: "Da assinatura eletrônica",
      texto:
        "As partes reconhecem como válida a assinatura deste contrato por meio eletrônico, nos termos do art. 10, § 2º, da Medida Provisória nº 2.200-2/2001 e da Lei nº 14.063/2020, servindo como prova o registro de assinaturas anexo, com data, hora, endereço IP e código de integridade (hash) do documento.",
    },
    {
      titulo: "Do foro",
      texto: "Fica eleito o foro da comarca de {foro} para dirimir quaisquer dúvidas oriundas deste contrato, com renúncia a qualquer outro.",
    },
  ],
};

export function normalizarModelo(m: any): ModeloContrato {
  const base = structuredClone(MODELO_PADRAO);
  if (!m || typeof m !== "object") return base;
  return {
    contratada: { ...base.contratada, ...(m.contratada ?? {}) },
    cidade: typeof m.cidade === "string" ? m.cidade : base.cidade,
    foro: typeof m.foro === "string" ? m.foro : base.foro,
    clausulas: Array.isArray(m.clausulas) && m.clausulas.length ? m.clausulas.map((c: any) => ({ titulo: String(c?.titulo ?? ""), texto: String(c?.texto ?? "") })) : base.clausulas,
  };
}

export const MARCADORES: [string, string][] = [
  ["{contratante}", "nome do contratante"],
  ["{evento}", "nome do evento"],
  ["{local}", "local do evento"],
  ["{datas}", "datas do evento"],
  ["{valor}", "valor total (R$)"],
  ["{valor_extenso}", "valor por extenso"],
  ["{taxas}", "lista de taxas do orçamento"],
  ["{repasse}", "regra de repasse do orçamento"],
  ["{obrigacoes}", "estrutura que o contratante fornece"],
  ["{nao_incluso}", "itens não inclusos"],
  ["{numero_orcamento}", "número do orçamento"],
  ["{versao_orcamento}", "versão do orçamento"],
  ["{foro}", "cidade do foro"],
];

/* ---------- valor por extenso ---------- */

const UN = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZ = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CEM = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function ate999(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const c = Math.floor(n / 100), r = n % 100;
  const p: string[] = [];
  if (c) p.push(CEM[c]);
  if (r) p.push(r < 20 ? UN[r] : DEZ[Math.floor(r / 10)] + (r % 10 ? " e " + UN[r % 10] : ""));
  return p.join(" e ");
}

function inteiroExtenso(n: number): string {
  if (n === 0) return "zero";
  const grupos: [number, string, string][] = [
    [1e9, "bilhão", "bilhões"],
    [1e6, "milhão", "milhões"],
    [1e3, "mil", "mil"],
    [1, "", ""],
  ];
  const partes: { txt: string; valor: number }[] = [];
  let resto = n;
  for (const [base, s, pl] of grupos) {
    const g = Math.floor(resto / base);
    resto %= base;
    if (!g) continue;
    let t = base === 1e3 && g === 1 ? "mil" : ate999(g) + (s ? " " + (g === 1 ? s : pl) : "");
    partes.push({ txt: t.trim(), valor: g * base });
  }
  // "e" antes do último grupo quando ele é < 100 ou centena redonda
  return partes
    .map((p, i) => {
      if (i === 0) return p.txt;
      const ult = i === partes.length - 1;
      const v = p.valor;
      return (ult && (v < 100 || v % 100 === 0) ? " e " : " ") + p.txt;
    })
    .join("");
}

export function valorExtenso(v: number): string {
  const cent = Math.round(Math.abs(v) * 100);
  const reais = Math.floor(cent / 100), c = cent % 100;
  const out: string[] = [];
  if (reais) {
    const t = inteiroExtenso(reais);
    const deDe = reais % 1_000_000 === 0 ? " de" : "";
    out.push(`${t}${deDe} ${reais === 1 ? "real" : "reais"}`);
  }
  if (c) out.push(`${inteiroExtenso(c)} ${c === 1 ? "centavo" : "centavos"}`);
  return out.length ? out.join(" e ") : "zero reais";
}

/* ---------- geração a partir do orçamento ---------- */

const lista = (xs: string[]) => xs.filter((x) => x.trim()).map((x) => `• ${x.trim()}`).join("\n");

export interface Contexto {
  d: DadosProposta;
  numero: string;
  versao: number;
  valor: number;
  foro: string;
}

export function preencherTexto(t: string, c: Contexto): string {
  const { d } = c;
  const taxas = lista(d.taxas.map((x) => `${x.rotulo}${x.detalhe ? ` (${x.detalhe})` : ""}: ${x.valor}`)) || "• Não há taxas sobre vendas.";
  const repasse = d.repasse
    ? destaques(d, d.repasse).map((x) => `${x.titulo}: ${x.texto}`).join("\n")
    : `O valor de ${brl(c.valor)} será pago conforme as condições do orçamento.${d.notaPagamento ? " " + d.notaPagamento : ""}`;
  return t
    .replaceAll("{contratante}", d.cliente.nome)
    .replaceAll("{evento}", d.evento.nome || "objeto deste contrato")
    .replaceAll("{local}", d.evento.local || "local a definir")
    .replaceAll("{datas}", d.evento.datas || "a definir")
    .replaceAll("{valor_extenso}", valorExtenso(c.valor))
    .replaceAll("{valor}", brl(c.valor))
    .replaceAll("{taxas}", taxas)
    .replaceAll("{repasse}", repasse)
    .replaceAll("{obrigacoes}", lista(d.textos.obrigacoes) || "• Conforme combinado entre as partes.")
    .replaceAll("{nao_incluso}", lista(d.textos.naoIncluso) || "• Itens não previstos no Anexo I.")
    .replaceAll("{numero_orcamento}", c.numero)
    .replaceAll("{versao_orcamento}", String(c.versao))
    .replaceAll("{foro}", c.foro)
    .replaceAll("{validade}", dataBR(d.validade));
}

export function gerarDados(d: DadosProposta, numero: string, versao: number, valorAprovado: number | null, m: ModeloContrato): DadosContrato {
  const valor = valorAprovado ?? totalProposta(d);
  const ctx: Contexto = { d, numero, versao, valor, foro: m.foro };
  return {
    contratante: {
      ...PARTE_VAZIA,
      nome: d.cliente.nome,
      documento: d.cliente.documento,
      representante: d.cliente.contato,
      email: d.cliente.email,
      telefone: d.cliente.telefone,
    },
    contratada: { ...m.contratada },
    clausulas: m.clausulas.map((c) => ({ titulo: preencherTexto(c.titulo, ctx), texto: preencherTexto(c.texto, ctx) })),
    valor,
    cidade: m.cidade,
    anexo: structuredClone(d),
  };
}

/** Texto canônico do contrato — base do código de integridade (hash). */
export function conteudoCanonico(numero: string, d: DadosContrato): string {
  return JSON.stringify({
    numero,
    contratante: d.contratante,
    contratada: d.contratada,
    clausulas: d.clausulas,
    valor: Math.round(d.valor * 100),
    cidade: d.cidade,
    anexo: d.anexo ? { secoes: d.anexo.secoes, taxas: d.anexo.taxas, ajuste: d.anexo.ajuste ?? null } : null,
  });
}

export const ordinal = (n: number) => `${n}ª`;

export function qualificacao(p: Parte, papel: string): string {
  const doc = p.documento.replace(/\D/g, "").length > 11 ? "inscrita no CNPJ sob o nº" : "inscrito(a) no CPF sob o nº";
  const partes = [`${p.nome || "________________"}`];
  if (p.documento) partes.push(`${doc} ${p.documento}`);
  if (p.endereco) partes.push(`com endereço em ${p.endereco}`);
  if (p.representante) partes.push(`neste ato representada por ${p.representante}${p.representanteDoc ? `, CPF ${p.representanteDoc}` : ""}`);
  return `${partes.join(", ")}, doravante denominada ${papel}.`;
}

/* ---------- validação ---------- */

export function cpfValido(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export function cnpjValido(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = pesos.reduce((t, p, i) => t + p * Number(d[i]), 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
}

export const docValido = (v: string) => cpfValido(v) || cnpjValido(v);

export function formatarDoc(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return v;
}
