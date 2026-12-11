import "server-only";
import webpush from "web-push";
import { q, q1, json } from "./db";

/* ---------- notificação no aparelho (Web Push do app instalado) ---------- */

async function chavesVapid(): Promise<{ publicKey: string; privateKey: string }> {
  const r = await q1<{ valor: unknown }>(`SELECT valor FROM config WHERE chave = 'vapid'`);
  if (r) return json(r.valor);
  const k = webpush.generateVAPIDKeys();
  await q(`INSERT INTO config (chave, valor) VALUES ('vapid', $1::jsonb) ON CONFLICT (chave) DO NOTHING`, [JSON.stringify(k)]);
  return json((await q1<{ valor: unknown }>(`SELECT valor FROM config WHERE chave = 'vapid'`))!.valor);
}

export async function chavePublica() {
  return (await chavesVapid()).publicKey;
}

export interface AvisoPush { titulo: string; corpo: string; url: string; tag?: string }

/** Envia para todos os aparelhos inscritos dos usuários informados (ou de todos os administradores). */
export async function enviarPush(aviso: AvisoPush, usuarios?: number[]) {
  const k = await chavesVapid();
  webpush.setVapidDetails("mailto:contato@acessopass.com.br", k.publicKey, k.privateKey);
  const subs = usuarios
    ? await q<{ id: number; endpoint: string; p256dh: string; auth: string }>(`SELECT id, endpoint, p256dh, auth FROM push_inscricoes WHERE usuario_id = ANY($1::int[])`, [usuarios])
    : await q<{ id: number; endpoint: string; p256dh: string; auth: string }>(
        `SELECT s.id, s.endpoint, s.p256dh, s.auth FROM push_inscricoes s JOIN usuarios u ON u.id = s.usuario_id WHERE u.papel = 'admin' AND NOT COALESCE(u.pendente, false)`,
      );
  const corpo = JSON.stringify(aviso);
  let ok = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, corpo, { TTL: 86400, urgency: "high", timeout: 8000 });
        ok++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await q(`DELETE FROM push_inscricoes WHERE id = $1`, [s.id]);
        else console.error("push", e?.statusCode, e?.body ?? e?.message);
      }
    }),
  );
  return { enviados: ok, aparelhos: subs.length };
}

/* ---------- WhatsApp do financeiro (Z-API ou Evolution API) ---------- */

export interface ConfigWhats {
  ativo: boolean;
  provedor: "zapi" | "evolution";
  zapiInstancia: string;
  zapiToken: string;
  zapiClientToken: string;
  evoUrl: string;
  evoInstancia: string;
  evoChave: string;
  destinos: string; // números ou IDs de grupo, separados por vírgula
}

export const WHATS_VAZIO: ConfigWhats = { ativo: false, provedor: "zapi", zapiInstancia: "", zapiToken: "", zapiClientToken: "", evoUrl: "", evoInstancia: "", evoChave: "", destinos: "" };
export const CAMPOS_SECRETOS: (keyof ConfigWhats)[] = ["zapiToken", "zapiClientToken", "evoChave"];

export async function lerWhats(): Promise<ConfigWhats> {
  const r = await q1<{ valor: unknown }>(`SELECT valor FROM config WHERE chave = 'whatsapp_notif'`);
  return { ...WHATS_VAZIO, ...(r ? json<Partial<ConfigWhats>>(r.valor) : {}) };
}

export async function salvarWhats(c: ConfigWhats) {
  await q(`INSERT INTO config (chave, valor) VALUES ('whatsapp_notif', $1::jsonb) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`, [JSON.stringify(c)]);
}

const destinoFmt = (d: string) => {
  const t = d.trim();
  if (/@|group/i.test(t)) return t; // ID de grupo (…@g.us ou …-group): passa como está
  const dig = t.replace(/\D/g, "");
  return dig.length <= 11 ? "55" + dig : dig;
};

/** Envia o texto para cada destino. Devolve erros por destino (vazio = tudo certo). */
export async function enviarWhats(texto: string, cfg?: ConfigWhats): Promise<string[]> {
  const c = cfg ?? (await lerWhats());
  if (!c.ativo && !cfg) return [];
  const destinos = c.destinos.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  if (!destinos.length) return ["Nenhum número de destino configurado."];
  const erros: string[] = [];
  for (const d of destinos) {
    const para = destinoFmt(d);
    try {
      let r: Response;
      if (c.provedor === "zapi") {
        if (!c.zapiInstancia || !c.zapiToken) throw new Error("Z-API sem instância/token.");
        r = await fetch(`https://api.z-api.io/instances/${encodeURIComponent(c.zapiInstancia)}/token/${encodeURIComponent(c.zapiToken)}/send-text`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(c.zapiClientToken ? { "Client-Token": c.zapiClientToken } : {}) },
          body: JSON.stringify({ phone: para, message: texto }),
          signal: AbortSignal.timeout(10000),
        });
      } else {
        if (!c.evoUrl || !c.evoInstancia || !c.evoChave) throw new Error("Evolution API sem URL/instância/chave.");
        const base = c.evoUrl.replace(/\/+$/, "");
        if (!/^https:\/\//i.test(base)) throw new Error("A URL da Evolution API precisa começar com https://");
        r = await fetch(`${base}/message/sendText/${encodeURIComponent(c.evoInstancia)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: c.evoChave },
          body: JSON.stringify({ number: para, text: texto }),
          signal: AbortSignal.timeout(10000),
        });
      }
      if (!r.ok) erros.push(`${d}: ${r.status} ${(await r.text().catch(() => "")).slice(0, 160)}`);
    } catch (e: any) {
      erros.push(`${d}: ${e?.name === "TimeoutError" ? "sem resposta do servidor" : e?.message ?? "falha"}`);
    }
  }
  if (erros.length) console.error("whatsapp notif", erros);
  return erros;
}

/* ---------- aviso genérico para a equipe (aparelho + WhatsApp) ---------- */

export async function avisarEquipe(a: { titulo: string; texto: string; url: string; base: string; tag?: string }) {
  await Promise.allSettled([
    enviarPush({ titulo: a.titulo, corpo: a.texto, url: a.url, tag: a.tag }),
    enviarWhats(`🔔 *${a.titulo}*\n\n${a.texto}\n\nAbrir no painel: ${a.base}${a.url}`),
  ]);
}

/* ---------- aviso de pedido de repasse ---------- */

export async function avisarPedido(p: { contaId: number; evento: string; numero: number; valor: number; destino: string; alertas: string[]; base: string }) {
  const valor = p.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const url = `${p.base}/repasses/${p.contaId}`;
  const texto =
    `💰 *Novo pedido de repasse*\n\n` +
    `*${p.evento}*\nPedido nº ${p.numero} · *${valor}*\n${p.destino}` +
    (p.alertas.length ? `\n\n⚠️ ${p.alertas.join("\n⚠️ ")}` : "") +
    `\n\nAbrir no painel: ${url}`;
  await Promise.allSettled([
    enviarPush({ titulo: `Novo pedido de repasse · ${valor}`, corpo: `${p.evento} — nº ${p.numero}: ${p.destino}`, url: `/repasses/${p.contaId}`, tag: `pedido-${p.contaId}-${p.numero}` }),
    enviarWhats(texto),
  ]);
}
