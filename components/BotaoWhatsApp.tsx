"use client";
import { useState } from "react";
import { foneWhats } from "@/lib/pdf-cliente";

interface Props {
  id: number;
  telefone?: string;
  cliente?: string;
  contato?: string;
  evento?: string;
  /** há alterações não salvas no editor */
  sujo?: boolean;
  pequeno?: boolean;
  /** chamado quando não há telefone, para levar a pessoa ao campo */
  semTelefone?: () => void;
}

/** Abre o WhatsApp no número do cliente com a mensagem e o link da proposta. */
export default function BotaoWhatsApp(p: Props) {
  const [ocupado, setOcupado] = useState(false);
  const fone = foneWhats(p.telefone);

  async function enviar() {
    if (p.sujo) {
      alert("Salve o orçamento antes de enviar, para o cliente receber a versão atual.");
      return;
    }
    if (!fone) {
      if (p.semTelefone) p.semTelefone();
      else alert("Cadastre o telefone (WhatsApp) do cliente no orçamento para enviar direto para ele.");
      return;
    }
    // abre a janela já no clique; o navegador bloqueia janelas abertas depois de esperar a internet
    const janela = window.open("", "_blank");
    setOcupado(true);
    try {
      const r = await fetch(`/api/propostas/${p.id}/link`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro || "Não foi possível gerar o link.");
      const nome = (p.contato || p.cliente || "").split(" ")[0];
      const texto =
        `Olá${nome ? `, ${nome}` : ""}! Tudo bem?\n` +
        `Segue a proposta da Acesso Pass${p.evento ? ` para o ${p.evento}` : ""}:\n${j.url}\n\n` +
        `Pelo link você vê todos os detalhes e pode baixar o PDF. Qualquer dúvida, estou à disposição!`;
      const url = `https://wa.me/${fone}?text=${encodeURIComponent(texto)}`;
      if (janela) janela.location.href = url;
      else window.location.href = url;
    } catch (e: any) {
      janela?.close();
      alert(e.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <button className={`btn whats ${p.pequeno ? "pequeno" : ""}`} onClick={enviar} disabled={ocupado} title={fone ? `Enviar para +${fone}` : "Cadastre o telefone do cliente"}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3Z"/></svg>
      <span className="rot-btn">{ocupado ? "Abrindo…" : fone ? "WhatsApp" : "WhatsApp (sem telefone)"}</span>
    </button>
  );
}
