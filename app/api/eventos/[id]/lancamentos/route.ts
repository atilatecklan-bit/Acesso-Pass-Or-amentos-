import { usuarioApi } from "@/lib/auth";
import { q1 } from "@/lib/db";
import { corpo, erro, ok } from "@/lib/http";

export async function POST(req: Request, c: { params: Promise<{ id: string }> }) {
  const u = await usuarioApi(true);
  if (!u) return erro("Só administradores lançam receitas e despesas.", 403);
  const id = Number((await c.params).id) || null;
  const b = await corpo(req);
  const valor = Number(String(b.valor ?? "").replace(/\./g, "").replace(",", ".")) || Number(b.valor) || 0;
  if (!valor || valor < 0) return erro("Informe um valor maior que zero.");
  if (!String(b.descricao ?? "").trim()) return erro("Informe a descrição.");
  const r = await q1<{ id: number }>(
    `INSERT INTO lancamentos (evento_id, tipo, categoria, descricao, valor, data, socio, pago, criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [id, b.tipo === "receita" ? "receita" : "despesa", String(b.categoria ?? "").slice(0, 60), String(b.descricao).slice(0, 300), valor,
     /^\d{4}-\d{2}-\d{2}$/.test(b.data ?? "") ? b.data : "", String(b.socio ?? "").slice(0, 80), b.pago !== false, u.id],
  );
  return ok({ id: r!.id });
}
