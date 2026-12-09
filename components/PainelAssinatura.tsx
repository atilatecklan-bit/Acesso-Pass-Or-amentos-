"use client";
import { useState } from "react";
import AssinaturaCanvas from "./AssinaturaCanvas";
import { docValido } from "@/lib/contratos";

/** Formulário de assinatura (contratante pelo link público, ou contratada pelo painel). */
export default function PainelAssinatura(p: {
  url: string;
  hash: string;
  papel: string;
  nomeInicial?: string;
  docInicial?: string;
  emailInicial?: string;
  onFim?: () => void;
}) {
  const [nome, setNome] = useState(p.nomeInicial ?? "");
  const [doc, setDoc] = useState(p.docInicial ?? "");
  const [email, setEmail] = useState(p.emailInicial ?? "");
  const [img, setImg] = useState("");
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const docOk = docValido(doc);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (!img) return setErro("Faça a assinatura no quadro.");
    setEnviando(true);
    try {
      const r = await fetch(p.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, documento: doc, email, imagem: img, aceite, hash: p.hash }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || "Não foi possível registrar a assinatura.");
      if (p.onFim) p.onFim();
      else window.location.reload();
    } catch (x: any) {
      setErro(x.message);
      setEnviando(false);
    }
  }

  return (
    <form className="painel-ass" onSubmit={enviar}>
      <h2>Assinar como {p.papel}</h2>
      {erro && <div className="aviso erro">{erro}</div>}
      <label className="campo">Nome completo<input value={nome} onChange={(e) => setNome(e.target.value)} required autoComplete="name" /></label>
      <div className="grade g2">
        <label className="campo">CPF ou CNPJ
          <input value={doc} onChange={(e) => setDoc(e.target.value)} required inputMode="numeric" placeholder="000.000.000-00" className={doc && !docOk ? "invalido" : ""} />
          {doc && !docOk && <span className="ajuda" style={{ color: "var(--vermelho)" }}>Número inválido</span>}
        </label>
        <label className="campo">E-mail (opcional)<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      </div>
      <div className="campo">Assinatura<AssinaturaCanvas onChange={setImg} /></div>
      <label className="aceite">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
        <span>Li o contrato completo, incluindo o Anexo I, e concordo com todas as cláusulas. Reconheço esta assinatura eletrônica como válida.</span>
      </label>
      <button className="btn primario grande" disabled={enviando || !aceite || !img || !docOk || nome.trim().split(/\s+/).length < 2}>
        {enviando ? "Registrando…" : "Assinar contrato"}
      </button>
      <p className="ajuda">Ficam registrados a data e a hora, o endereço IP e o código de integridade do documento.</p>
    </form>
  );
}
