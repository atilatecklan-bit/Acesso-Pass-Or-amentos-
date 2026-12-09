import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { lerContrato } from "@/lib/repo-contratos";
import { validarEdicao } from "@/lib/validar-contrato";
import { q1, json } from "@/lib/db";
import type { DadosProposta } from "@/lib/types";

type C = { params: Promise<{ id: string }> };
const idDe = async (c: C) => Number((await c.params).id);

export async function PUT(req: Request, c: C) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const id = await idDe(c);
  const atual = await lerContrato(id);
  if (!atual) return erro("Contrato não encontrado.", 404);
  if (atual.status !== "rascunho") return erro("O contrato já foi enviado para assinatura. Reabra para editar.");
  const v = validarEdicao(await corpo(req));
  if (typeof v === "string") return erro(v);
  let anexo = atual.dados.anexo;
  if (!v.incluirAnexo) anexo = null;
  else if (!anexo && atual.proposta_id) {
    const p = await q1<{ dados: unknown }>(`SELECT dados FROM propostas WHERE id = $1`, [atual.proposta_id]);
    anexo = p ? json<DadosProposta>(p.dados) : null;
  }
  const { incluirAnexo, ...resto } = v;
  await q(`UPDATE contratos SET dados = $1::jsonb, atualizado_em = NOW() WHERE id = $2`, [JSON.stringify({ ...resto, anexo }), id]);
  return ok();
}

export async function DELETE(_req: Request, c: C) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = await idDe(c);
  const atual = await lerContrato(id);
  if (!atual) return erro("Contrato não encontrado.", 404);
  if (atual.assinaturas > 0 && atual.status !== "cancelado") return erro("Contrato com assinatura não pode ser excluído. Cancele antes.");
  await q(`DELETE FROM contratos WHERE id = $1`, [id]);
  return ok();
}
