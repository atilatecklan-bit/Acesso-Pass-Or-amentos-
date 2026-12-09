import { usuarioApi } from "@/lib/auth";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { salvarModelo } from "@/lib/repo-contratos";
import { validarModelo } from "@/lib/validar-contrato";

export async function PUT(req: Request) {
  if (!(await usuarioApi(true))) return naoAutorizado();
  const m = validarModelo(await corpo(req));
  if (typeof m === "string") return erro(m);
  await salvarModelo(m);
  return ok();
}
