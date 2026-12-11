"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { docValido } from "@/lib/contratos";
import { TIPOS_PIX, pixValido, type ChavePix, type TipoPix } from "@/lib/repasses";

/** O produtor cadastra e remove as próprias chaves Pix pelo link. */
export default function ChavesProdutor({ token, chaves, produtor }: { token: string; chaves: ChavePix[]; produtor: { nome: string; documento: string } }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(chaves.length === 0);
  const [f, setF] = useState({ tipo: (produtor.documento.replace(/\D/g, "").length === 14 ? "cnpj" : "cpf") as TipoPix, chave: "", titular: produtor.nome, documento: produtor.documento, banco: "", pin: "" });
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [enviando, setEnviando] = useState(false);
  const chaveOk = pixValido(f.tipo, f.chave);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOk("");
    setEnviando(true);
    try {
      const r = await fetch(`/api/publico/repasse/${token}/chaves`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || "Não foi possível cadastrar.");
      setOk("Chave cadastrada. A Acesso Pass foi avisada.");
      setF({ ...f, chave: "", banco: "", pin: "" });
      setAberto(false);
      router.refresh();
    } catch (x: any) {
      setErro(x.message);
    } finally {
      setEnviando(false);
    }
  }
  async function remover(k: ChavePix) {
    if (!confirm(`Remover a chave ${k.chave}? Pedidos já feitos não mudam.`)) return;
    const r = await fetch(`/api/publico/repasse/${token}/chaves/${k.id}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErro(j.erro || "Erro.");
    router.refresh();
  }

  return (
    <section className="cartao">
      <div className="ct-status">
        <h2 className="ct-sec" style={{ margin: 0 }}>Minhas chaves Pix</h2>
        {!aberto && chaves.length < 5 && <button className="btn pequeno" onClick={() => setAberto(true)}>+ Cadastrar chave</button>}
      </div>
      <p className="ajuda" style={{ margin: "6px 0 10px" }}>Os repasses para você caem só nas chaves cadastradas aqui, no nome do produtor{produtor.documento ? ` (${produtor.documento})` : ""}.</p>
      {ok && <div className="aviso ok">{ok}</div>}
      {chaves.length === 0 && !aberto && <p className="mudo">Nenhuma chave cadastrada.</p>}
      {chaves.map((k) => (
        <div key={k.id} className="rp-chave" style={{ cursor: "default", justifyContent: "space-between", marginBottom: 6 }}>
          <span><strong>{k.titular}</strong><small>Pix {TIPOS_PIX[k.tipo]}: {k.chave}{k.banco ? ` · ${k.banco}` : ""}</small></span>
          <button className="x" title="Remover" onClick={() => remover(k)}>×</button>
        </div>
      ))}
      {aberto && (
        <form onSubmit={salvar} style={{ marginTop: 10 }}>
          <div className="grade g2">
            <label className="campo">Tipo de chave
              <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoPix })}>{Object.entries(TIPOS_PIX).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            <label className="campo">Chave Pix<input value={f.chave} onChange={(e) => setF({ ...f, chave: e.target.value })} className={f.chave && !chaveOk ? "invalido" : ""} autoComplete="off" /></label>
            <label className="campo">Titular da conta<input value={f.titular} onChange={(e) => setF({ ...f, titular: e.target.value })} /></label>
            <label className="campo">CPF/CNPJ do titular
              <input value={f.documento} onChange={(e) => setF({ ...f, documento: e.target.value })} inputMode="numeric" className={f.documento && !docValido(f.documento) ? "invalido" : ""} />
            </label>
            <label className="campo">Banco (opcional)<input value={f.banco} onChange={(e) => setF({ ...f, banco: e.target.value })} /></label>
            <label className="campo">Confirme com seu PIN<input type="password" inputMode="numeric" autoComplete="off" value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, "").slice(0, 8) })} /></label>
          </div>
          {erro && <div className="aviso erro">{erro}</div>}
          <div className="acoes" style={{ marginTop: 10 }}>
            <button className="btn primario" disabled={enviando || !chaveOk || !docValido(f.documento) || f.pin.length < 4}>{enviando ? "Salvando…" : "Cadastrar chave"}</button>
            {chaves.length > 0 && <button type="button" className="btn" onClick={() => setAberto(false)}>Cancelar</button>}
          </div>
        </form>
      )}
    </section>
  );
}
