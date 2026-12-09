import { usuarioApi } from "@/lib/auth";
import { q, q1, json } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { gerarDados } from "@/lib/contratos";
import { lerModelo, registrar } from "@/lib/repo-contratos";
import type { DadosProposta } from "@/lib/types";

/** Gera um contrato a partir de um orçamento. */
export async function POST(req: Request) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const { proposta_id } = await corpo(req);
  const p = await q1<{ id: number; numero: string; versao: number; dados: unknown; status: string; aprovado_total: number | null }>(
    `SELECT id, numero, versao, dados, status, aprovado_total::float AS aprovado_total FROM propostas WHERE id = $1`,
    [Number(proposta_id)],
  );
  if (!p) return erro("Orçamento não encontrado.", 404);
  if (p.status === "cancelada") return erro("Este orçamento está cancelado.");
  const dados = gerarDados(json<DadosProposta>(p.dados), p.numero, p.versao, p.status === "aprovada" ? p.aprovado_total : null, await lerModelo());
  const r = await q1<{ id: number }>(
    `INSERT INTO contratos (proposta_id, proposta_versao, dados, criado_por) VALUES ($1, $2, $3::jsonb, $4) RETURNING id`,
    [p.id, p.versao, JSON.stringify(dados), u.id],
  );
  const ano = new Date().getFullYear();
  const numero = `CT-${ano}-${String(r!.id).padStart(4, "0")}`;
  await q(`UPDATE contratos SET numero = $1 WHERE id = $2`, [numero, r!.id]);
  await registrar(r!.id, "Contrato gerado", `A partir do orçamento ${p.numero} (versão ${p.versao})`, "", u.id);
  return ok({ id: r!.id });
}
