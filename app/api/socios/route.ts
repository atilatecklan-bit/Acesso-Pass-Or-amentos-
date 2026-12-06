import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, ok } from "@/lib/http";

export async function PUT(req: Request) {
  if (!(await usuarioApi(true))) return erro("Só administradores.", 403);
  const b = await corpo<any[]>(req);
  if (!Array.isArray(b) || !b.length) return erro("Informe pelo menos um sócio.");
  const lista = b.slice(0, 10).map((s) => ({ nome: String(s.nome ?? "").slice(0, 80) || "Sócio", pct: Number(s.pct) || 0 }));
  const soma = lista.reduce((t, s) => t + s.pct, 0);
  if (Math.abs(soma - 100) > 0.01) return erro(`A soma das porcentagens precisa dar 100% (está em ${soma}%).`);
  await q(`INSERT INTO config (chave, valor) VALUES ('socios', $1::jsonb) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`, [JSON.stringify(lista)]);
  return ok();
}
