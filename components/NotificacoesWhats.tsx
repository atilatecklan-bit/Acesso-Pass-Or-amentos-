"use client";
import { useEffect, useState } from "react";

type C = { ativo: boolean; provedor: "zapi" | "evolution"; zapiInstancia: string; zapiToken: string; zapiClientToken: string; evoUrl: string; evoInstancia: string; evoChave: string; destinos: string };

/** Configura o aviso automático no WhatsApp do financeiro (Z-API ou Evolution API). */
export default function NotificacoesWhats() {
  const [c, setC] = useState<C | null>(null);
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const [testando, setTestando] = useState(false);
  useEffect(() => { fetch("/api/notificacoes/whatsapp").then((r) => r.json()).then(setC).catch(() => {}); }, []);
  if (!c) return <p className="mudo">Carregando…</p>;
  const m = (k: keyof C, v: any) => { setC({ ...c, [k]: v }); setSujo(true); };
  const campo = (k: keyof C, rot: string, tipo = "text", ph = "") => (
    <label className="campo">{rot}<input type={tipo} value={String(c[k] ?? "")} placeholder={ph} autoComplete="off" onChange={(e) => m(k, e.target.value)} /></label>
  );
  async function salvar() {
    const r = await fetch("/api/notificacoes/whatsapp", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setMsg({ t: "erro", m: j.erro || "Erro ao salvar." });
    setSujo(false);
    setMsg({ t: "ok", m: "Salvo." });
    return true;
  }
  async function testar() {
    if (sujo && !(await salvar())) return;
    setTestando(true);
    const r = await fetch("/api/notificacoes/whatsapp/teste", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setTestando(false);
    setMsg(r.ok ? { t: "ok", m: "Mensagem de teste enviada. Confira o WhatsApp do financeiro." } : { t: "erro", m: j.erro || "Falha no teste." });
  }
  return (
    <div>
      {msg && <div className={`aviso ${msg.t}`}>{msg.m}</div>}
      <label className="check-inline" style={{ marginBottom: 10, whiteSpace: "normal", alignItems: "flex-start" }}><input type="checkbox" checked={c.ativo} onChange={(e) => m("ativo", e.target.checked)} /> Mandar mensagem automática a cada novo pedido de repasse</label>
      <div className="grade g2">
        <label className="campo">Serviço de WhatsApp
          <select value={c.provedor} onChange={(e) => m("provedor", e.target.value)}><option value="zapi">Z-API</option><option value="evolution">Evolution API</option></select>
        </label>
        <label className="campo">Enviar para (números ou ID de grupo, separados por vírgula)
          <input value={c.destinos} onChange={(e) => m("destinos", e.target.value)} placeholder="38 99999-0000, 120363...@g.us" />
        </label>
        {c.provedor === "zapi" ? (
          <>
            {campo("zapiInstancia", "ID da instância")}
            {campo("zapiToken", "Token da instância", "password")}
            {campo("zapiClientToken", "Client-Token (token de segurança da conta, se ativado)", "password")}
          </>
        ) : (
          <>
            {campo("evoUrl", "URL da Evolution API", "url", "https://api.seudominio.com.br")}
            {campo("evoInstancia", "Nome da instância")}
            {campo("evoChave", "API Key", "password")}
          </>
        )}
      </div>
      <p className="ajuda" style={{ marginTop: 6 }}>Os tokens ficam guardados no servidor e não aparecem de novo aqui. Use um número de WhatsApp da empresa (não o pessoal), conectado na instância.</p>
      <div className="acoes" style={{ marginTop: 10 }}>
        <button className="btn primario" onClick={salvar} disabled={!sujo}>{sujo ? "Salvar" : "Salvo"}</button>
        <button className="btn whats" onClick={testar} disabled={testando}>{testando ? "Enviando…" : "Enviar mensagem de teste"}</button>
      </div>
    </div>
  );
}
