"use client";
import { useEffect, useState } from "react";

const b64 = (s: string) => {
  const p = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

/** Liga/desliga a notificação de novos pedidos neste aparelho (Web Push do app). */
export default function AtivarNotificacoes({ compacto }: { compacto?: boolean }) {
  const [estado, setEstado] = useState<"carregando" | "sem-suporte" | "ios-instalar" | "negado" | "ativo" | "inativo">("carregando");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad/i.test(navigator.userAgent);
      const instalado = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setEstado(ios && !instalado ? "ios-instalar" : "sem-suporte");
      }
      if (Notification.permission === "denied") return setEstado("negado");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setEstado(sub ? "ativo" : "inativo");
    })().catch(() => setEstado("sem-suporte"));
  }, []);

  async function ativar() {
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setEstado(perm === "denied" ? "negado" : "inativo");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { chave } = await (await fetch("/api/push/inscrever")).json();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(chave) });
      const r = await fetch("/api/push/inscrever", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ inscricao: sub.toJSON() }) });
      if (!r.ok) throw new Error();
      setEstado("ativo");
      setMsg("Pronto! Este aparelho vai avisar quando chegar pedido.");
    } catch {
      setMsg("Não foi possível ativar neste navegador.");
    }
  }
  async function desativar() {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/inscrever", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setEstado("inativo");
    setMsg("Notificações desligadas neste aparelho.");
  }
  async function testar() {
    const r = await fetch("/api/push/teste", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? "Teste enviado — deve aparecer em instantes." : j.erro || "Falha no teste.");
  }

  if (estado === "carregando") return null;
  if (compacto) {
    if (estado !== "inativo") return null;
    return <button className="btn" onClick={ativar}>🔔 Avisar neste aparelho</button>;
  }
  return (
    <div className="notif-box">
      {estado === "ativo" && (
        <div className="acoes"><span className="selo aprovada">🔔 Ativo neste aparelho</span><button className="btn pequeno" onClick={testar}>Enviar teste</button><button className="btn pequeno" onClick={desativar}>Desligar</button></div>
      )}
      {estado === "inativo" && <button className="btn primario" onClick={ativar}>🔔 Ativar notificações neste aparelho</button>}
      {estado === "negado" && <p className="ajuda" style={{ color: "var(--vermelho)" }}>As notificações estão bloqueadas para este site. Libere nas configurações do navegador (ícone de cadeado ao lado do endereço) e recarregue.</p>}
      {estado === "ios-instalar" && <p className="ajuda">No iPhone, primeiro instale o app: no Safari, toque em Compartilhar → “Adicionar à Tela de Início”. Depois abra pelo ícone e ative aqui.</p>}
      {estado === "sem-suporte" && <p className="ajuda">Este navegador não aceita notificações. Use o Chrome (Android/computador) ou o app instalado no iPhone.</p>}
      {msg && <p className="ajuda" style={{ marginTop: 6 }}>{msg}</p>}
    </div>
  );
}
