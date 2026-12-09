"use client";
import { useState } from "react";
import { brl } from "@/lib/format";

type P = { id: number; numero: string; cliente: string; evento: string; total: number; status: string };

export default function NovoContrato({ propostas, inicial }: { propostas: P[]; inicial?: number }) {
  const [sel, setSel] = useState(inicial ? String(inicial) : "");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function gerar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setErro("");
    const r = await fetch("/api/contratos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proposta_id: Number(sel) }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErro(j.erro || "Não foi possível gerar."); setOcupado(false); return; }
    window.location.href = `/contratos/${j.id}`;
  }
  const aprov = propostas.filter((p) => p.status === "aprovada");
  const outras = propostas.filter((p) => p.status !== "aprovada");
  const op = (p: P) => <option key={p.id} value={p.id}>{p.numero} · {p.cliente || "sem cliente"} · {p.evento || "sem evento"} ({brl(p.total)})</option>;
  return (
    <form className="cartao" onSubmit={gerar} style={{ maxWidth: 720 }}>
      {erro && <div className="aviso erro">{erro}</div>}
      <label className="campo">Orçamento
        <select value={sel} onChange={(e) => setSel(e.target.value)} required>
          <option value="">Escolha o orçamento…</option>
          {aprov.length > 0 && <optgroup label="Orçamentos aprovados">{aprov.map(op)}</optgroup>}
          {outras.length > 0 && <optgroup label="Outros orçamentos">{outras.map(op)}</optgroup>}
        </select>
      </label>
      <p className="ajuda" style={{ marginTop: 8 }}>
        O contrato é montado com os dados do cliente, do evento, os valores (o valor aprovado, se houver), as taxas, a regra de repasse e os itens do orçamento no Anexo I. Você revisa tudo antes de enviar.
      </p>
      <div className="acoes" style={{ marginTop: 12 }}><button className="btn primario" disabled={!sel || ocupado}>{ocupado ? "Gerando…" : "Gerar contrato"}</button></div>
    </form>
  );
}
