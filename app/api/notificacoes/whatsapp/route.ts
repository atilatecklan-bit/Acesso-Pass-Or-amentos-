import { usuarioApi } from "@/lib/auth";
import { corpo, naoAutorizado, ok, erro } from "@/lib/http";
import { CAMPOS_SECRETOS, WHATS_VAZIO, lerWhats, salvarWhats, type ConfigWhats } from "@/lib/notificar";

const MASCARA = "••••••";

/** Configuração lida sem os segredos (só indica se estão preenchidos). */
export async function GET() {
  if (!(await usuarioApi(true))) return naoAutorizado();
  const c = await lerWhats();
  const pub: Record<string, unknown> = { ...c };
  for (const k of CAMPOS_SECRETOS) pub[k] = c[k] ? MASCARA : "";
  return ok(pub);
}

export async function PUT(req: Request) {
  if (!(await usuarioApi(true))) return naoAutorizado();
  const b = await corpo(req);
  const atual = await lerWhats();
  const novo: ConfigWhats = { ...WHATS_VAZIO };
  for (const k of Object.keys(WHATS_VAZIO) as (keyof ConfigWhats)[]) {
    if (k === "ativo") novo.ativo = b?.ativo === true;
    else if (k === "provedor") novo.provedor = b?.provedor === "evolution" ? "evolution" : "zapi";
    else {
      const v = String(b?.[k] ?? "").trim().slice(0, 500);
      (novo as any)[k] = CAMPOS_SECRETOS.includes(k) && v === MASCARA ? atual[k] : v;
    }
  }
  if (novo.provedor === "evolution" && novo.evoUrl && !/^https:\/\//i.test(novo.evoUrl)) return erro("A URL da Evolution API precisa começar com https://");
  await salvarWhats(novo);
  return ok();
}
