import { usuarioApi } from "@/lib/auth";
import { q } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { chavePublica } from "@/lib/notificar";

/** Chave pública + se este aparelho já está inscrito. */
export async function GET() {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  return ok({ chave: await chavePublica() });
}

export async function POST(req: Request) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const b = await corpo(req);
  const s = b?.inscricao;
  const endpoint = String(s?.endpoint ?? "");
  if (!/^https:\/\//.test(endpoint) || !s?.keys?.p256dh || !s?.keys?.auth) return erro("Inscrição inválida.");
  await q(
    `INSERT INTO push_inscricoes (usuario_id, endpoint, p256dh, auth, aparelho) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (endpoint) DO UPDATE SET usuario_id = EXCLUDED.usuario_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, aparelho = EXCLUDED.aparelho`,
    [u.id, endpoint, String(s.keys.p256dh).slice(0, 300), String(s.keys.auth).slice(0, 100), (req.headers.get("user-agent") ?? "").slice(0, 200)],
  );
  return ok();
}

export async function DELETE(req: Request) {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const b = await corpo(req);
  await q(`DELETE FROM push_inscricoes WHERE endpoint = $1 AND usuario_id = $2`, [String(b?.endpoint ?? ""), u.id]);
  return ok();
}
