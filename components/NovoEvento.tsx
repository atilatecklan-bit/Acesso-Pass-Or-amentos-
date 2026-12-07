"use client";
import { useState } from "react";
import { brl } from "@/lib/format";
import { STATUS_EVENTO } from "@/lib/eventos";

export default function NovoEvento({ propostas, propostaInicial }: { propostas: { id: number; numero: string; cliente: string; evento: string; total: number }[]; propostaInicial?: number }) {
  const ini = propostas.find((x) => x.id === propostaInicial);
  const [f, setF] = useState({ nome: ini?.evento ?? "", data: "", local: "", status: "planejado", proposta_id: ini ? String(ini.id) : "" });
  const [erro, setErro] = useState("");
  async function criar(e: React.FormEvent) {
    e.preventDefault();
    const p = propostas.find((x) => String(x.id) === f.proposta_id);
    const r = await fetch("/api/eventos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, proposta_id: Number(f.proposta_id) || null, dados: { financeiro: { orcamentoPrevisto: p?.total ?? 0 } } }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErro(j.erro || "Não foi possível criar.");
    window.location.href = `/eventos/${j.id}?aba=checklist`;
  }
  return (
    <form className="cartao grade g2" onSubmit={criar} style={{ maxWidth: 820 }}>
      {erro && <div className="aviso erro span2">{erro}</div>}
      <label className="campo span2">Nome do evento<input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Ex.: 44ª EXPÔ JANAÚBA 2027" /></label>
      <label className="campo">Data<input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
      <label className="campo">Situação
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{STATUS_EVENTO.map((s) => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}</select>
      </label>
      <label className="campo span2">Local<input value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })} /></label>
      <label className="campo span2">Orçamento vinculado (opcional)
        <select value={f.proposta_id} onChange={(e) => {
          const p = propostas.find((x) => String(x.id) === e.target.value);
          setF({ ...f, proposta_id: e.target.value, nome: f.nome || p?.evento || "" });
        }}>
          <option value="">— nenhum —</option>
          {propostas.map((o) => <option key={o.id} value={o.id}>{o.numero} · {o.cliente} · {o.evento} ({brl(o.total)})</option>)}
        </select>
      </label>
      <div><button className="btn primario">Criar evento</button></div>
    </form>
  );
}
