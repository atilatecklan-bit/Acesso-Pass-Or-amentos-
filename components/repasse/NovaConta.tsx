"use client";
import { useState } from "react";

export default function NovaConta({ eventos }: { eventos: { id: number; nome: string; data: string }[] }) {
  const [aberto, setAberto] = useState(false);
  const [ev, setEv] = useState("");
  const [titulo, setTitulo] = useState("");
  const [erro, setErro] = useState("");
  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const r = await fetch("/api/repasses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ evento_id: Number(ev) || null, titulo }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErro(j.erro || "Erro.");
    window.location.href = `/repasses/${j.id}?aba=config`;
  }
  if (!aberto) return <button className="btn primario" onClick={() => setAberto(true)}>+ Abrir conta de repasse</button>;
  return (
    <form className="cartao" onSubmit={criar} style={{ width: "100%" }}>
      {erro && <div className="aviso erro">{erro}</div>}
      <div className="grade g2">
        <label className="campo">Evento
          <select value={ev} onChange={(e) => setEv(e.target.value)}>
            <option value="">Sem evento cadastrado (digitar nome)</option>
            {eventos.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.data ? ` · ${x.data.split("-").reverse().join("/")}` : ""}</option>)}
          </select>
        </label>
        {!ev && <label className="campo">Nome<input value={titulo} onChange={(e) => setTitulo(e.target.value)} required /></label>}
      </div>
      <p className="ajuda" style={{ marginTop: 8 }}>Com evento ligado a um orçamento, o produtor, o WhatsApp e o valor do orçamento já vêm preenchidos.</p>
      <div className="acoes" style={{ marginTop: 10 }}><button className="btn primario">Abrir conta</button><button type="button" className="btn" onClick={() => setAberto(false)}>Fechar</button></div>
    </form>
  );
}
