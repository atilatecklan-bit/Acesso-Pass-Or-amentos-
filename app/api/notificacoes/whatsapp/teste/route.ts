import { usuarioApi } from "@/lib/auth";
import { erro, naoAutorizado, ok } from "@/lib/http";
import { enviarWhats, lerWhats } from "@/lib/notificar";

export async function POST() {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const erros = await enviarWhats(`✅ Teste de aviso da Acesso Pass\nOs novos pedidos de repasse dos produtores vão chegar aqui.\n(enviado por ${u.nome})`, await lerWhats());
  return erros.length ? erro(`Não foi enviado: ${erros.join(" | ")}`) : ok();
}
