import { conferirSenha } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, ok } from "@/lib/http";
import { origem } from "@/lib/google";
import { docValido, formatarDoc } from "@/lib/contratos";
import { TIPOS_PIX, pixValido, soDigitos, type ChavePix, type TipoPix } from "@/lib/repasses";
import { acessoLiberado, contaPorToken, pinBloqueado, pinHash, registrarRep } from "@/lib/repo-repasses";
import { ipDe } from "@/lib/repo-contratos";
import { avisarEquipe } from "@/lib/notificar";

/** O produtor cadastra a própria chave Pix (confirma com o PIN; tem de estar no CPF/CNPJ do produtor). */
export async function POST(req: Request, c: { params: Promise<{ token: string }> }) {
  const conta = await contaPorToken((await c.params).token);
  if (!conta) return erro("Link inválido.", 404);
  if (!(await acessoLiberado(conta.id))) return erro("Sessão expirada. Digite o PIN de novo.", 401);
  if (await pinBloqueado(conta.id)) return erro("Muitas tentativas. Aguarde 15 minutos.", 429);
  const b = await corpo(req);
  const ip = ipDe(req);
  const ph = await pinHash(conta.id);
  if (!ph || !(await conferirSenha(String(b?.pin ?? ""), ph))) {
    await registrarRep(conta.id, "PIN incorreto", "ao cadastrar chave Pix", { ip });
    return erro("PIN incorreto.");
  }
  if (conta.chaves.length >= 5) return erro("Limite de 5 chaves. Remova uma antes de cadastrar outra.");
  const tipo = (b?.tipo in TIPOS_PIX ? b.tipo : "") as TipoPix;
  const chave = String(b?.chave ?? "").trim().slice(0, 140);
  if (!tipo || !pixValido(tipo, chave)) return erro("Chave Pix inválida para o tipo escolhido.");
  const documento = String(b?.documento ?? "").trim();
  if (!docValido(documento)) return erro("CPF/CNPJ do titular inválido.");
  const titular = String(b?.titular ?? "").trim().slice(0, 160);
  if (titular.length < 3) return erro("Informe o nome do titular da conta.");
  const docProdutor = soDigitos(conta.produtor.documento);
  if (docProdutor && soDigitos(documento) !== docProdutor)
    return erro(`A chave precisa estar no nome do produtor (CPF/CNPJ ${conta.produtor.documento}). Para pagar outra pessoa, use “Pagar alguém do evento”.`);
  if ((tipo === "cpf" || tipo === "cnpj") && soDigitos(chave) !== soDigitos(documento)) return erro("Chave do tipo CPF/CNPJ deve ser o próprio documento do titular.");
  if (conta.chaves.some((k) => k.chave.replace(/\s/g, "").toLowerCase() === chave.replace(/\s/g, "").toLowerCase())) return erro("Esta chave já está cadastrada.");
  const nova: ChavePix = {
    id: Math.random().toString(36).slice(2, 10), tipo, chave, titular, documento: formatarDoc(documento), banco: String(b?.banco ?? "").trim().slice(0, 80),
    origem: "produtor", criado_em: new Date().toISOString(),
  };
  await q(`UPDATE repasse_contas SET chaves = $1::jsonb, atualizado_em = NOW() WHERE id = $2`, [JSON.stringify([...conta.chaves, nova]), conta.id]);
  const det = `${TIPOS_PIX[tipo]} ${chave} · ${titular} · ${nova.documento}${nova.banco ? ` · ${nova.banco}` : ""}${docProdutor ? "" : " · ⚠ produtor sem CPF/CNPJ cadastrado para conferir"}`;
  await registrarRep(conta.id, "Chave Pix cadastrada pelo produtor", det, { ip });
  try {
    await avisarEquipe({ titulo: "Chave Pix cadastrada pelo produtor", texto: `${conta.titulo}\n${det}`, url: `/repasses/${conta.id}?aba=config`, base: origem(req), tag: `chave-${conta.id}` });
  } catch {}
  return ok({ chave: nova });
}
