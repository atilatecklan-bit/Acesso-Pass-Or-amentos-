import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, ok } from "@/lib/http";

export async function PUT(req: Request) {
  if (!(await usuarioApi(true))) return erro("Só administradores alteram o catálogo.", 403);
  const b = await corpo<any[]>(req);
  if (!Array.isArray(b)) return erro("Lista inválida.");
  const lista = b
    .filter((e) => e && String(e.nome ?? "").trim())
    .slice(0, 400)
    .map((e) => ({
      id: String(e.id || "eq" + Math.random().toString(36).slice(2, 8)).slice(0, 40),
      nome: String(e.nome).slice(0, 120),
      categoria: String(e.categoria || "Outros").slice(0, 60),
      unidade: String(e.unidade || "un").slice(0, 20),
      regra: ["por_catraca", "a_cada", "fixo"].includes(e.regra) ? e.regra : "fixo",
      fator: Number(e.fator) || 0,
      aCada: Math.max(1, Number(e.aCada) || 1),
      reserva: Number(e.reserva) || 0,
      aplica: ["sempre", "contagem", "validacao"].includes(e.aplica) ? e.aplica : "sempre",
      ativo: e.ativo !== false,
      obs: String(e.obs ?? "").slice(0, 200),
    }));
  await q(`INSERT INTO config (chave, valor) VALUES ('equipamentos', $1::jsonb) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`, [JSON.stringify(lista)]);
  return ok();
}
