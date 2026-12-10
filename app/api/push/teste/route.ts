import { usuarioApi } from "@/lib/auth";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { enviarPush } from "@/lib/notificar";

export async function POST() {
  const u = await usuarioApi();
  if (!u) return naoAutorizado();
  const r = await enviarPush({ titulo: "Teste de notificação · Acesso Pass", corpo: "Assim chega um novo pedido de repasse neste aparelho.", url: "/repasses", tag: "teste" }, [u.id]);
  if (!r.aparelhos) return erro("Nenhum aparelho seu está com notificação ativada.");
  return ok(r);
}
