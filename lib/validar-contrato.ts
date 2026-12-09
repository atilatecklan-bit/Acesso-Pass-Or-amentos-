import { PARTE_VAZIA, type Clausula, type ModeloContrato, type Parte } from "./contratos";

const txt = (v: unknown, max: number) => (typeof v === "string" ? v : "").slice(0, max);

export function validarParte(x: any): Parte {
  const p = { ...PARTE_VAZIA };
  for (const k of Object.keys(p) as (keyof Parte)[]) p[k] = txt(x?.[k], k === "endereco" ? 400 : 200).trim();
  return p;
}

export function validarClausulas(x: any): Clausula[] | string {
  if (!Array.isArray(x)) return "Cláusulas inválidas.";
  if (x.length > 80) return "Contrato com cláusulas demais.";
  return x.map((c: any) => ({ titulo: txt(c?.titulo, 200).trim(), texto: txt(c?.texto, 20000) }));
}

/** Campos editáveis do contrato (o anexo vem do banco, nunca do navegador). */
export function validarEdicao(b: any): { contratante: Parte; contratada: Parte; clausulas: Clausula[]; valor: number; cidade: string; incluirAnexo: boolean } | string {
  const clausulas = validarClausulas(b?.clausulas);
  if (typeof clausulas === "string") return clausulas;
  const valor = Number(b?.valor);
  if (!Number.isFinite(valor) || valor < 0 || valor > 1e10) return "Valor inválido.";
  return {
    contratante: validarParte(b?.contratante),
    contratada: validarParte(b?.contratada),
    clausulas,
    valor: Math.round(valor * 100) / 100,
    cidade: txt(b?.cidade, 120).trim(),
    incluirAnexo: b?.incluirAnexo !== false,
  };
}

export function validarModelo(b: any): ModeloContrato | string {
  const clausulas = validarClausulas(b?.clausulas);
  if (typeof clausulas === "string") return clausulas;
  return { contratada: validarParte(b?.contratada), cidade: txt(b?.cidade, 120).trim(), foro: txt(b?.foro, 120).trim(), clausulas };
}

export function validarImagem(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 400_000 || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v)) return null;
  return v;
}
