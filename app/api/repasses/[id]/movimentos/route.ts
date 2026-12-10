import { usuarioApi } from "@/lib/auth";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { brl } from "@/lib/format";
import { TIPOS_MOV } from "@/lib/repasses";
import { lancar, lerConta, registrarRep } from "@/lib/repo-repasses";

/** Lançamento manual no extrato (vendas, desconto do orçamento, reembolso, chargeback, ajustes…). */
export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const id = Number((await c.params).id);
  if (!(await lerConta(id))) return erro("Conta não encontrada.", 404);
  const b = await corpo(req);
  const tipo = String(b?.tipo ?? "");
  if (!TIPOS_MOV[tipo] || tipo === "repasse" || tipo === "terceiro") return erro("Tipo de lançamento inválido. Repasses e pagamentos a terceiros entram pelos pedidos.");
  const valor = Math.round(Number(b?.valor) * 100) / 100;
  if (!Number.isFinite(valor) || valor <= 0) return erro("Informe um valor maior que zero.");
  const data = String(b?.data ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return erro("Informe a data.");
  const descricao = String(b?.descricao ?? "").trim().slice(0, 300);
  const m = await lancar(id, { data, tipo, descricao, valor }, u.id);
  await registrarRep(id, "Lançamento no extrato", `${TIPOS_MOV[tipo].rotulo}: ${TIPOS_MOV[tipo].natureza === "credito" ? "+" : "−"} ${brl(valor)}${descricao ? ` · ${descricao}` : ""}`, { uid: u.id });
  return ok({ id: m!.id });
}
