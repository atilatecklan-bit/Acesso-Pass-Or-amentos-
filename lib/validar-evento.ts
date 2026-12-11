import { FIN_VAZIO, STATUS_EVENTO, type Checklist, type DadosEvento, type Financeiro } from "./eventos";

const num = (v: any, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};
const txt = (v: any, max = 500) => String(v ?? "").slice(0, max);

export function validarFinanceiro(x: any): Financeiro {
  const f = { ...FIN_VAZIO, ...(x ?? {}) };
  return {
    vendasOnline: num(f.vendasOnline),
    taxaOnlinePct: num(f.taxaOnlinePct, 10),
    taxaOnlineRecebida: f.taxaOnlineRecebida === null || f.taxaOnlineRecebida === "" || f.taxaOnlineRecebida === undefined ? null : num(f.taxaOnlineRecebida),
    vendasBilheteria: num(f.vendasBilheteria),
    taxaBilheteriaPct: num(f.taxaBilheteriaPct),
    reembolsos: num(f.reembolsos),
    pendente: num(f.pendente),
    ingressos: Math.round(num(f.ingressos)),
    orcamentoPrevisto: num(f.orcamentoPrevisto),
    orcamentoRecebido: num(f.orcamentoRecebido),
    fonte: txt(f.fonte, 200),
    atualizadoEm: txt(f.atualizadoEm, 30),
    obs: txt(f.obs, 2000),
  };
}

export function validarChecklist(c: any): Checklist | null {
  if (!c || typeof c !== "object") return null;
  const itens = Array.isArray(c.itens) ? c.itens.slice(0, 500) : [];
  return {
    catracas: Math.max(0, Math.round(num(c.catracas, 0))),
    modo: c.modo === "contagem" ? "contagem" : "validacao",
    responsavel: txt(c.responsavel, 120),
    status: ["planejamento", "separacao", "montado", "retorno", "concluido"].includes(c.status) ? c.status : "planejamento",
    obs: txt(c.obs, 2000),
    itens: itens.map((i: any) => ({
      k: txt(i.k, 20) || "i" + Math.random().toString(36).slice(2, 9),
      eqId: i.eqId ? txt(i.eqId, 60) : null,
      nome: txt(i.nome, 200),
      categoria: txt(i.categoria, 60) || "Outros",
      unidade: txt(i.unidade, 20) || "un",
      regra: ["por_catraca", "a_cada", "fixo"].includes(i.regra) ? i.regra : null,
      fator: num(i.fator, 1),
      aCada: Math.max(1, num(i.aCada, 1)),
      reserva: num(i.reserva),
      qtd: Math.max(0, num(i.qtd)),
      manual: Boolean(i.manual),
      obs: txt(i.obs, 300),
    })),
    chk: typeof c.chk === "object" && c.chk ? c.chk : {},
  };
}

export function validarEvento(x: any): { nome: string; data: string; local: string; status: string; proposta_id: number | null; site_id: string | null; dados: DadosEvento } | string {
  if (!x || !String(x.nome ?? "").trim()) return "Informe o nome do evento.";
  return {
    nome: txt(x.nome, 200).trim(),
    data: /^\d{4}-\d{2}-\d{2}$/.test(x.data ?? "") ? x.data : "",
    local: txt(x.local, 200),
    status: STATUS_EVENTO.some((s) => s.valor === x.status) ? x.status : "planejado",
    proposta_id: Number(x.proposta_id) || null,
    site_id: x.site_id ? txt(x.site_id, 80) : null,
    dados: {
      financeiro: validarFinanceiro(x.dados?.financeiro),
      checklist: validarChecklist(x.dados?.checklist),
      contato: txt(x.dados?.contato, 300),
      anotacoes: txt(x.dados?.anotacoes, 5000),
    },
  };
}
