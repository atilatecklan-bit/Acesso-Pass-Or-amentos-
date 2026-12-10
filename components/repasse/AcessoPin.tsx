"use client";
import { useState } from "react";

export default function AcessoPin({ token, titulo }: { token: string; titulo: string }) {
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState(false);
  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const r = await fetch(`/api/publico/repasse/${token}/pin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErro(j.erro || "Não foi possível entrar.");
    setOk(true);
    window.location.reload();
  }
  return (
    <form className="rp-pin cartao" onSubmit={entrar}>
      <img src="/logo.png" alt="Acesso Pass" />
      <h1>Repasses</h1>
      <p>{titulo}</p>
      <label className="campo">PIN de acesso
        <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" type="password" autoComplete="one-time-code" autoFocus placeholder="••••" />
      </label>
      {erro && <div className="aviso erro">{erro}</div>}
      <button className="btn primario grande" disabled={pin.length < 4 || ok}>{ok ? "Entrando…" : "Entrar"}</button>
      <p className="ajuda">O PIN foi enviado pela Acesso Pass. Não compartilhe este link nem o PIN.</p>
    </form>
  );
}
