import "server-only";
import { q, q1 } from "./db";
import { docValido, formatarDoc, type Papel } from "./contratos";
import { hashContrato, lerContrato, registrar } from "./repo-contratos";
import { validarImagem } from "./validar-contrato";

/** Registra uma assinatura. Devolve mensagem de erro ou null. */
export async function assinar(
  id: number,
  papel: Papel,
  b: { nome?: unknown; documento?: unknown; email?: unknown; imagem?: unknown; aceite?: unknown; hash?: unknown },
  meta: { ip: string; ua: string; uid: number | null },
): Promise<string | null> {
  const ct = await lerContrato(id);
  if (!ct) return "Contrato não encontrado.";
  if (ct.status !== "enviado") return ct.status === "assinado" ? "Este contrato já foi assinado." : "Este contrato não está disponível para assinatura.";
  const atual = hashContrato(ct.numero, ct.dados);
  if (atual !== ct.hash) return "O contrato foi alterado. Peça um novo link.";
  if (b.hash !== undefined && b.hash !== atual) return "O contrato mudou desde que você abriu a página. Recarregue e confira de novo.";
  if (b.aceite !== true) return "Marque que leu e concorda com o contrato.";
  const nome = String(b.nome ?? "").trim().replace(/\s+/g, " ").slice(0, 160);
  if (nome.split(" ").length < 2) return "Digite o nome completo.";
  const doc = String(b.documento ?? "").trim();
  if (!docValido(doc)) return "CPF ou CNPJ inválido.";
  const email = String(b.email ?? "").trim().slice(0, 160);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "E-mail inválido.";
  const imagem = validarImagem(b.imagem);
  if (!imagem) return "Faça a assinatura no quadro.";
  const ja = await q1(`SELECT 1 FROM contrato_assinaturas WHERE contrato_id = $1 AND papel = $2`, [id, papel]);
  if (ja) return "Esta parte já assinou.";
  await q(
    `INSERT INTO contrato_assinaturas (contrato_id, papel, nome, documento, email, imagem, ip, user_agent, hash, usuario_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [id, papel, nome, formatarDoc(doc), email, imagem, meta.ip, meta.ua.slice(0, 300), atual, meta.uid],
  );
  await registrar(id, papel === "contratante" ? "Assinado pelo contratante" : "Assinado pela contratada", `${nome} · ${formatarDoc(doc)}`, meta.ip, meta.uid);
  const n = await q1<{ n: number }>(`SELECT COUNT(DISTINCT papel)::int AS n FROM contrato_assinaturas WHERE contrato_id = $1`, [id]);
  if ((n?.n ?? 0) >= 2) {
    await q(`UPDATE contratos SET status = 'assinado', assinado_em = NOW(), atualizado_em = NOW() WHERE id = $1`, [id]);
    await registrar(id, "Contrato assinado por todas as partes", "", "", null);
  } else {
    await q(`UPDATE contratos SET atualizado_em = NOW() WHERE id = $1`, [id]);
  }
  return null;
}
