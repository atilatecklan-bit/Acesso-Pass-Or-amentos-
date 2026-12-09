import { randomBytes } from "crypto";
import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { origem } from "@/lib/google";
import { hashContrato, lerContrato, registrar } from "@/lib/repo-contratos";

/** Trava o texto (hash) e gera o link de assinatura. */
export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const ct = await lerContrato(id);
  if (!ct) return erro("Contrato não encontrado.", 404);
  if (ct.status === "cancelado") return erro("Contrato cancelado.");
  let token = ct.token;
  if (ct.status === "rascunho") {
    if (!ct.dados.contratante.nome.trim()) return erro("Preencha o nome do contratante antes de enviar.");
    if (!ct.dados.clausulas.length) return erro("O contrato está sem cláusulas.");
    token = token || randomBytes(24).toString("base64url");
    const hash = hashContrato(ct.numero, ct.dados);
    await q(`UPDATE contratos SET status = 'enviado', token = $1, hash = $2, enviado_em = NOW(), atualizado_em = NOW() WHERE id = $3`, [token, hash, id]);
    await registrar(id, "Enviado para assinatura", `Texto travado · hash ${hash.slice(0, 16)}…`, "", u.id);
  }
  return ok({ url: `${origem(req)}/c/${token}` });
}
