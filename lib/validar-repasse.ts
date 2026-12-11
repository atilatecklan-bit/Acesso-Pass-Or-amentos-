import { CATEGORIAS_TERCEIRO, PRODUTOR_VAZIO, TIPOS_PIX, boletoValido, normalizarRegras, pixValido, soDigitos, type Anexo, type Beneficiario, type ChavePix, type Produtor, type Regras, type TipoPix } from "./repasses";
import { docValido, formatarDoc } from "./contratos";

const txt = (v: unknown, max: number) => (typeof v === "string" ? v : v == null ? "" : String(v)).trim().slice(0, max);
const BLOB = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;

export function validarAnexos(x: unknown): Anexo[] | string {
  if (x == null) return [];
  if (!Array.isArray(x) || x.length > 6) return "Anexos inválidos (até 6).";
  const out: Anexo[] = [];
  for (const a of x) {
    const url = txt((a as any)?.url, 600);
    if (!BLOB.test(url)) return "Anexo inválido.";
    out.push({ url, nome: txt((a as any)?.nome, 200) || "arquivo", tamanho: Math.max(0, Number((a as any)?.tamanho) || 0) });
  }
  return out;
}

export function validarProdutor(x: any): Produtor {
  const p = { ...PRODUTOR_VAZIO };
  for (const k of Object.keys(p) as (keyof Produtor)[]) p[k] = txt(x?.[k], 200);
  if (docValido(p.documento)) p.documento = formatarDoc(p.documento);
  return p;
}

export function validarChaves(x: any): ChavePix[] | string {
  if (!Array.isArray(x) || x.length > 20) return "Chaves Pix inválidas.";
  const out: ChavePix[] = [];
  for (const c of x) {
    const tipo = (c?.tipo in TIPOS_PIX ? c.tipo : "") as TipoPix;
    const chave = txt(c?.chave, 140);
    if (!tipo || !pixValido(tipo, chave)) return `Chave Pix inválida: ${chave || "(vazia)"}`;
    const documento = txt(c?.documento, 30);
    if (documento && !docValido(documento)) return `CPF/CNPJ do titular inválido na chave ${chave}.`;
    out.push({
      id: txt(c?.id, 40) || Math.random().toString(36).slice(2, 10), tipo, chave, titular: txt(c?.titular, 160), documento: documento ? formatarDoc(documento) : "", banco: txt(c?.banco, 80),
      origem: c?.origem === "produtor" ? "produtor" : "equipe", criado_em: txt(c?.criado_em, 30) || new Date().toISOString(),
    });
  }
  return out;
}

export function validarRegras(x: any): Regras {
  return normalizarRegras(x);
}

export interface PedidoValido {
  tipo: "saque" | "terceiro";
  categoria: string;
  beneficiario: Beneficiario;
  valor: number;
  data_desejada: string;
  descricao: string;
  anexos: Anexo[];
  adiantamento: boolean;
  alertas: string[];
}

/** Valida um pedido contra as regras e as chaves da conta. */
export function validarPedido(b: any, ctx: { regras: Regras; chaves: ChavePix[]; produtor: Produtor }): PedidoValido | string {
  const tipo = b?.tipo === "terceiro" ? "terceiro" : b?.tipo === "saque" ? "saque" : null;
  if (!tipo) return "Escolha o tipo do pedido.";
  const bruto = b?.valor;
  const valor = Math.round((typeof bruto === "number" ? bruto : Number(String(bruto ?? "").replace(/\./g, "").replace(",", "."))) * 100) / 100;
  if (!Number.isFinite(valor) || valor <= 0) return "Informe o valor.";
  if (valor > 1e8) return "Valor alto demais.";
  if (ctx.regras.minimo > 0 && valor < ctx.regras.minimo) return `O valor mínimo por pedido é R$ ${ctx.regras.minimo.toFixed(2).replace(".", ",")}.`;
  const data = txt(b?.data_desejada, 10);
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return "Data inválida.";
  const anexos = validarAnexos(b?.anexos);
  if (typeof anexos === "string") return anexos;
  const alertas: string[] = [];
  let ben: Beneficiario;
  let categoria = "";

  if (tipo === "saque") {
    const ch = ctx.chaves.find((c) => c.id === b?.chaveId);
    if (ch) {
      ben = { nome: ch.titular || ctx.produtor.nome, documento: ch.documento || ctx.produtor.documento, forma: "pix", pixTipo: ch.tipo, pix: ch.chave, banco: ch.banco, boleto: "" };
    } else {
      if (ctx.regras.somenteChavesCadastradas) return "Escolha uma das suas chaves Pix cadastradas. Para usar outra, cadastre em “Minhas chaves Pix”.";
      const pixTipo = (b?.pixTipo in TIPOS_PIX ? b.pixTipo : "") as TipoPix;
      const pix = txt(b?.pix, 140);
      if (!pixTipo || !pixValido(pixTipo, pix)) return "Chave Pix inválida.";
      const documento = txt(b?.documento, 30);
      if (!docValido(documento)) return "CPF/CNPJ do titular da chave inválido.";
      ben = { nome: txt(b?.nome, 160), documento: formatarDoc(documento), forma: "pix", pixTipo, pix, banco: txt(b?.banco, 80), boleto: "" };
      if (!ben.nome) return "Informe o titular da chave.";
      alertas.push("Chave Pix nova, não cadastrada");
    }
    if (ctx.produtor.documento && soDigitos(ben.documento) && soDigitos(ben.documento) !== soDigitos(ctx.produtor.documento))
      alertas.push("Titular da chave diferente do produtor");
  } else {
    if (!ctx.regras.permitirTerceiros) return "Pagamento a terceiros não está liberado neste evento.";
    categoria = CATEGORIAS_TERCEIRO.includes(b?.categoria) ? b.categoria : "";
    if (!categoria) return "Escolha o que está sendo pago.";
    const nome = txt(b?.nome, 160);
    if (nome.split(/\s+/).length < 2 && nome.length < 4) return "Informe o nome de quem vai receber.";
    const documento = txt(b?.documento, 30);
    if (!docValido(documento)) return "CPF/CNPJ de quem vai receber inválido.";
    const forma = b?.forma === "boleto" ? "boleto" : "pix";
    if (forma === "boleto") {
      const boleto = soDigitos(txt(b?.boleto, 80));
      if (!boletoValido(boleto)) return "Linha digitável do boleto inválida (47 ou 48 números).";
      ben = { nome, documento: formatarDoc(documento), forma, pixTipo: "cpf", pix: "", banco: "", boleto };
      if (!anexos.length) return "Anexe o boleto.";
    } else {
      const pixTipo = (b?.pixTipo in TIPOS_PIX ? b.pixTipo : "") as TipoPix;
      const pix = txt(b?.pix, 140);
      if (!pixTipo || !pixValido(pixTipo, pix)) return "Chave Pix de quem vai receber inválida.";
      ben = { nome, documento: formatarDoc(documento), forma, pixTipo, pix, banco: txt(b?.banco, 80), boleto: "" };
    }
    if (!anexos.length) alertas.push("Sem nota fiscal/recibo anexado");
  }
  const descricao = txt(b?.descricao, 1000);
  if (tipo === "terceiro" && !descricao) return "Descreva o pagamento (ex.: cachê da banda X, aluguel do palco).";
  return { tipo, categoria, beneficiario: ben, valor, data_desejada: data, descricao, anexos, adiantamento: b?.adiantamento === true, alertas };
}
