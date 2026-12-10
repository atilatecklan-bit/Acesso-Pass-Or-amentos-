import { usuarioApi } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { lerConta, registrarRep } from "@/lib/repo-repasses";
import { validarChaves, validarProdutor, validarRegras } from "@/lib/validar-repasse";

type C = { params: Promise<{ id: string }> };

export async function PUT(req: Request, c: C) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const atual = await lerConta(id);
  if (!atual) return erro("Conta não encontrada.", 404);
  const b = await corpo(req);
  const chaves = validarChaves(b?.chaves ?? []);
  if (typeof chaves === "string") return erro(chaves);
  const titulo = String(b?.titulo ?? "").trim().slice(0, 160);
  if (!titulo) return erro("Informe o nome.");
  const data = String(b?.data_evento ?? "").slice(0, 10);
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return erro("Data do evento inválida.");
  const regras = validarRegras(b?.regras);
  await q(
    `UPDATE repasse_contas SET titulo=$1, data_evento=$2, produtor=$3::jsonb, chaves=$4::jsonb, regras=$5::jsonb, ativo=$6, atualizado_em=NOW() WHERE id=$7`,
    [titulo, data || null, JSON.stringify(validarProdutor(b?.produtor)), JSON.stringify(chaves), JSON.stringify(regras), b?.ativo !== false, id],
  );
  const mud: string[] = [];
  if (JSON.stringify(atual.regras) !== JSON.stringify(regras)) mud.push("regras");
  if (JSON.stringify(atual.chaves) !== JSON.stringify(chaves)) mud.push("chaves Pix");
  if (atual.ativo !== (b?.ativo !== false)) mud.push(b?.ativo === false ? "conta encerrada" : "conta reaberta");
  await registrarRep(id, "Configuração alterada", mud.join(", ") || "dados do produtor/evento", { uid: u.id });
  return ok();
}

export async function DELETE(_req: Request, c: C) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  const uso = await q1<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM repasse_movimentos WHERE conta_id=$1) + (SELECT COUNT(*) FROM repasse_pedidos WHERE conta_id=$1) AS n`,
    [id],
  );
  if (Number(uso?.n) > 0) return erro("A conta tem lançamentos ou pedidos. Encerre em vez de excluir — o histórico precisa ficar guardado.");
  await q(`DELETE FROM repasse_contas WHERE id = $1`, [id]);
  return ok();
}
