"use client";
import { useState } from "react";
import { MARCADORES, MODELO_PADRAO, cnpjValido, ordinal, type ModeloContrato, type Parte } from "@/lib/contratos";

export default function ModeloContratoForm({ inicial }: { inicial: ModeloContrato }) {
  const [m, setM] = useState(inicial);
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const muda = (n: Partial<ModeloContrato>) => { setM({ ...m, ...n }); setSujo(true); };
  const parte = (k: keyof Parte, v: string) => muda({ contratada: { ...m.contratada, [k]: v } });
  const cl = (i: number, n: { titulo?: string; texto?: string }) => muda({ clausulas: m.clausulas.map((c, j) => (j === i ? { ...c, ...n } : c)) });
  const mover = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= m.clausulas.length) return;
    const l = [...m.clausulas];
    [l[i], l[j]] = [l[j], l[i]];
    muda({ clausulas: l });
  };
  async function salvar() {
    const r = await fetch("/api/contratos/modelo", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(m) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { t: "ok", m: "Modelo salvo. Os próximos contratos já saem com ele." } : { t: "erro", m: j.erro || "Erro ao salvar." });
    if (r.ok) setSujo(false);
  }
  const campo = (k: keyof Parte, rot: string) => (
    <label className="campo">{rot}<input value={m.contratada[k]} onChange={(e) => parte(k, e.target.value)} /></label>
  );
  return (
    <>
      {msg && <div className={`aviso ${msg.t}`}>{msg.m}</div>}
      <section className="cartao">
        <h2 className="ct-sec">Dados da Acesso Pass (contratada)</h2>
        <div className="grade g2">
          {campo("nome", "Razão social")}
          <label className="campo">CNPJ
            <input value={m.contratada.documento} onChange={(e) => parte("documento", e.target.value)} />
            {m.contratada.documento && !cnpjValido(m.contratada.documento) && <span className="ajuda" style={{ color: "var(--vermelho)" }}>CNPJ inválido</span>}
          </label>
          <label className="campo" style={{ gridColumn: "1 / -1" }}>Endereço completo<input value={m.contratada.endereco} onChange={(e) => parte("endereco", e.target.value)} /></label>
          {campo("representante", "Representante legal")}
          {campo("representanteDoc", "CPF do representante")}
          {campo("telefone", "Telefone")}
          {campo("email", "E-mail")}
          <label className="campo">Cidade da assinatura<input value={m.cidade} onChange={(e) => muda({ cidade: e.target.value })} /></label>
          <label className="campo">Foro (comarca)<input value={m.foro} onChange={(e) => muda({ foro: e.target.value })} /></label>
        </div>
      </section>

      <section className="cartao">
        <h2 className="ct-sec">Cláusulas padrão</h2>
        <p className="ajuda" style={{ marginBottom: 10 }}>
          Marcadores preenchidos com os dados do orçamento ao gerar o contrato:{" "}
          {MARCADORES.map(([k, v]) => <code key={k} title={v} className="marcador">{k}</code>)}
        </p>
        {m.clausulas.map((c, i) => (
          <div className="ct-clausula" key={i}>
            <div className="ct-clausula-cab">
              <span className="ct-num">{ordinal(i + 1)}</span>
              <input value={c.titulo} onChange={(e) => cl(i, { titulo: e.target.value })} />
              <div className="acoes" style={{ flexWrap: "nowrap" }}>
                <button type="button" className="btn pequeno" onClick={() => mover(i, -1)}>↑</button>
                <button type="button" className="btn pequeno" onClick={() => mover(i, 1)}>↓</button>
                <button type="button" className="x" onClick={() => confirm(`Remover “${c.titulo}”?`) && muda({ clausulas: m.clausulas.filter((_, j) => j !== i) })}>×</button>
              </div>
            </div>
            <textarea rows={Math.min(12, Math.max(3, Math.ceil(c.texto.length / 90) + c.texto.split("\n").length))} value={c.texto} onChange={(e) => cl(i, { texto: e.target.value })} />
          </div>
        ))}
        <div className="acoes">
          <button type="button" className="btn" onClick={() => muda({ clausulas: [...m.clausulas, { titulo: "Nova cláusula", texto: "" }] })}>+ Cláusula</button>
          <button type="button" className="btn pequeno" onClick={() => confirm("Voltar as cláusulas para o texto padrão do sistema?") && muda({ clausulas: structuredClone(MODELO_PADRAO.clausulas) })}>Restaurar texto padrão</button>
        </div>
      </section>
      <div className="barra-salvar">
        <button className="btn primario" onClick={salvar} disabled={!sujo}>{sujo ? "Salvar modelo" : "Salvo"}</button>
      </div>
    </>
  );
}
