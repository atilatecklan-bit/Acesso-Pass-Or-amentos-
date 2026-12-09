import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { lerContrato, registrar } from "@/lib/repo-contratos";

export async function POST(_req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const ct = await lerContrato(id);
  if (!ct) return erro("Contrato não encontrado.", 404);
  if (ct.status !== "enviado") return erro("Só dá para reabrir um contrato aguardando assinatura.");
  if (ct.assinaturas > 0) return erro("Já existe assinatura neste contrato. Cancele e gere um novo.");
  await q(`UPDATE contratos SET status = 'rascunho', hash = NULL, atualizado_em = NOW() WHERE id = $1`, [id]);
  await registrar(id, "Reaberto para edição", "O link de assinatura fica suspenso até reenviar", "", u.id);
  return ok();
}
