"use client";
import { useState } from "react";
import BotaoWhatsApp from "./BotaoWhatsApp";

export default function AcoesLinha({ id, telefone, cliente, contato, evento }: { id: number; telefone?: string; cliente?: string; contato?: string; evento?: string }) {
  const [ocupado, setOcupado] = useState(false);
  async function duplicar() {
    setOcupado(true);
    const r = await fetch(`/api/propostas/${id}/duplicar`, { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setOcupado(false);
    if (r.ok) window.location.href = `/propostas/${j.id}`;
    else alert(j.erro || "Não foi possível duplicar.");
  }
  return (
    <div className="acoes" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
      <a className="btn pequeno primario" href={`/propostas/${id}`}>Editar</a>
      <a className="btn pequeno" href={`/imprimir/${id}`}>PDF</a>
      <BotaoWhatsApp id={id} telefone={telefone} cliente={cliente} contato={contato} evento={evento} pequeno
        semTelefone={() => { if (confirm("Este orçamento não tem telefone do cliente. Abrir para cadastrar?")) window.location.href = `/propostas/${id}#campo-telefone`; }} />
      <button className="btn pequeno" onClick={duplicar} disabled={ocupado}>Duplicar</button>
    </div>
  );
}
