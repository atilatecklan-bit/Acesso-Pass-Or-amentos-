import { hashSenha, usuarioApi } from "@/lib/auth";
import { q1 } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";

export async function POST(req: Request) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const b = await corpo(req);
  if (!String(b.titulo ?? "").trim()) return erro("Informe o nome.");
  const protegido = u.papel === "admin" && Boolean(b.protegido);
  if (protegido && String(b.senha ?? "").length < 4) return erro("Defina uma senha de download com pelo menos 4 caracteres.");
  const r = await q1<{ id: number }>(
    `INSERT INTO links (titulo, categoria, url, descricao, protegido, senha_hash, criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [String(b.titulo).slice(0, 120), String(b.categoria || "Sistemas").slice(0, 60), String(b.url ?? "").slice(0, 600), String(b.descricao ?? "").slice(0, 400),
     protegido, protegido ? await hashSenha(String(b.senha)) : null, u.id],
  );
  return ok({ id: r!.id });
}
