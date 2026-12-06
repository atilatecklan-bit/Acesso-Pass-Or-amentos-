"use client";
import { useState } from "react";
import type { Socio } from "@/lib/eventos";

export default function SociosForm({ inicial }: { inicial: Socio[] }) {
  const [s, setS] = useState(inicial);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const soma = s.reduce((t, x) => t + (Number(x.pct) || 0), 0);
  async function salvar() {
    const r = await fetch("/api/socios", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { t: "ok", m: "Sócios salvos." } : { t: "erro", m: j.erro || "Erro ao salvar." });
    if (r.ok) setTimeout(() => window.location.reload(), 600);
  }
  return (
    <div>
      {msg && <div className={`aviso ${msg.t}`}>{msg.m}</div>}
      {s.map((x, i) => (
        <div className="linha-socio" key={i}>
          <input value={x.nome} onChange={(e) => setS(s.map((y, j) => (j === i ? { ...y, nome: e.target.value } : y)))} placeholder="Nome do sócio" />
          <input type="number" min={0} max={100} step="0.5" value={x.pct} onChange={(e) => setS(s.map((y, j) => (j === i ? { ...y, pct: Number(e.target.value) } : y)))} />
          <span>%</span>
          {s.length > 1 && <button className="x" onClick={() => setS(s.filter((_, j) => j !== i))}>×</button>}
        </div>
      ))}
      <div className="acoes" style={{ marginTop: 8 }}>
        <button className="btn pequeno" onClick={() => setS([...s, { nome: "", pct: 0 }])}>+ Sócio</button>
        <span className={Math.abs(soma - 100) > 0.01 ? "neg" : "mudo"}>Soma: {String(soma).replace(".", ",")}%</span>
        <button className="btn primario pequeno" onClick={salvar} disabled={Math.abs(soma - 100) > 0.01}>Salvar sócios</button>
      </div>
    </div>
  );
}
