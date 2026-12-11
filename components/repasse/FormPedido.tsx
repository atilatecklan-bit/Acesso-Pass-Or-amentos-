"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { brl } from "@/lib/format";
import { docValido } from "@/lib/contratos";
import { CATEGORIAS_TERCEIRO, TIPOS_PIX, boletoValido, pixValido, type Anexo, type ChavePix, type Regras, type TipoPix } from "@/lib/repasses";

const parseValor = (v: string) => Number(v.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;

export default function FormPedido(p: {
  enviarUrl: string;
  uploadUrl: string | null;
  pastaUpload: string;
  chaves: ChavePix[];
  regras: Regras;
  disponivel: number;
  onFim: (numero: number, valor: number, resumo: string) => void;
  onCancelar?: () => void;
}) {
  const [tipo, setTipo] = useState<"saque" | "terceiro">("saque");
  const [chaveId, setChaveId] = useState(p.chaves[0]?.id ?? "");
  const [categoria, setCategoria] = useState("");
  const [nome, setNome] = useState("");
  const [doc, setDoc] = useState("");
  const [forma, setForma] = useState<"pix" | "boleto">("pix");
  const [pixTipo, setPixTipo] = useState<TipoPix>("cpf");
  const [pix, setPix] = useState("");
  const [banco, setBanco] = useState("");
  const [boleto, setBoleto] = useState("");
  const [valor, setValor] = useState("");
  const [data, setData] = useState("");
  const [descricao, setDescricao] = useState("");
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [subindo, setSubindo] = useState<number | null>(null);
  const [adiantamento, setAdiantamento] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const v = parseValor(valor);
  const acima = v > p.disponivel + 0.001;
  const chave = p.chaves.find((c) => c.id === chaveId);
  const novaChave = tipo === "saque" && (!chave || chaveId === "nova");

  async function anexar(f: File | undefined) {
    if (!f || !p.uploadUrl) return;
    if (f.size > 15 * 1024 * 1024) return setErro("Arquivo acima de 15 MB.");
    setErro("");
    setSubindo(0);
    try {
      const b = await upload(`${p.pastaUpload}/${f.name.replace(/[^\w.\-]+/g, "_")}`, f, {
        access: "public",
        handleUploadUrl: p.uploadUrl,
        onUploadProgress: (x) => setSubindo(Math.round(x.percentage)),
      });
      setAnexos([...anexos, { nome: f.name, url: b.url, tamanho: f.size }]);
    } catch (e: any) {
      setErro(e?.message?.includes("Sessão") ? e.message : "Não foi possível enviar o arquivo. Tente de novo ou envie pelo WhatsApp.");
    } finally {
      setSubindo(null);
    }
  }

  function validar(): string {
    if (v <= 0) return "Informe o valor.";
    if (p.regras.minimo > 0 && v < p.regras.minimo) return `Valor mínimo: ${brl(p.regras.minimo)}.`;
    if (acima && !adiantamento) return `O valor é maior que o disponível (${brl(p.disponivel)}). Marque “pedir como adiantamento” ou diminua o valor.`;
    if (tipo === "saque") {
      if (!novaChave) return "";
      if (p.regras.somenteChavesCadastradas) return "Escolha uma chave cadastrada.";
      if (!nome.trim()) return "Informe o titular da chave.";
      if (!docValido(doc)) return "CPF/CNPJ do titular inválido.";
      if (!pixValido(pixTipo, pix)) return "Chave Pix inválida.";
      return "";
    }
    if (!categoria) return "Escolha o que está sendo pago.";
    if (!nome.trim()) return "Informe quem vai receber.";
    if (!docValido(doc)) return "CPF/CNPJ de quem vai receber inválido.";
    if (forma === "pix" && !pixValido(pixTipo, pix)) return "Chave Pix inválida.";
    if (forma === "boleto" && !boletoValido(boleto)) return "Linha digitável do boleto inválida.";
    if (forma === "boleto" && !anexos.length) return "Anexe o boleto.";
    if (!descricao.trim()) return "Descreva o pagamento.";
    return "";
  }

  async function enviar() {
    setEnviando(true);
    setErro("");
    try {
      const body = {
        tipo, chaveId: novaChave ? "" : chaveId, categoria, nome, documento: doc, forma, pixTipo, pix, banco, boleto,
        valor: v, data_desejada: data, descricao, anexos, adiantamento,
      };
      const r = await fetch(p.enviarUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || "Não foi possível enviar.");
      const resumo = tipo === "saque" ? `Pix para ${chave && !novaChave ? chave.titular || "o produtor" : nome}` : `${categoria} – ${nome}`;
      p.onFim(j.numero, v, resumo);
    } catch (e: any) {
      setErro(e.message);
      setConferindo(false);
    } finally {
      setEnviando(false);
    }
  }

  const destino =
    tipo === "saque"
      ? chave && !novaChave
        ? `${chave.titular || "Produtor"} · Pix ${TIPOS_PIX[chave.tipo]} ${chave.chave}`
        : `${nome} · ${doc} · Pix ${TIPOS_PIX[pixTipo]} ${pix}`
      : `${categoria} · ${nome} · ${doc} · ${forma === "pix" ? `Pix ${TIPOS_PIX[pixTipo]} ${pix}` : "Boleto"}`;

  if (conferindo)
    return (
      <div className="rp-form">
        <h3>Confira antes de enviar</h3>
        <div className="rp-confere">
          <div><span>Valor</span><strong>{brl(v)}</strong></div>
          <div><span>Para</span><strong>{destino}</strong></div>
          {descricao && <div><span>Descrição</span><strong>{descricao}</strong></div>}
          {data && <div><span>Pagar até</span><strong>{data.split("-").reverse().join("/")}</strong></div>}
          {anexos.length > 0 && <div><span>Anexos</span><strong>{anexos.map((a) => a.nome).join(", ")}</strong></div>}
          {acima && <div><span>Atenção</span><strong className="neg">Pedido como adiantamento ({brl(v - p.disponivel)} acima do disponível)</strong></div>}
        </div>
        {erro && <div className="aviso erro">{erro}</div>}
        <div className="acoes" style={{ marginTop: 12 }}>
          <button className="btn primario" onClick={enviar} disabled={enviando}>{enviando ? "Enviando…" : "Confirmar e enviar pedido"}</button>
          <button className="btn" onClick={() => setConferindo(false)} disabled={enviando}>Corrigir</button>
        </div>
      </div>
    );

  return (
    <div className="rp-form">
      <div className="rp-tipos">
        <button type="button" className={tipo === "saque" ? "ativo" : ""} onClick={() => setTipo("saque")}>
          <strong>Repasse para mim</strong><span>Pix na conta do produtor</span>
        </button>
        {p.regras.permitirTerceiros && (
          <button type="button" className={tipo === "terceiro" ? "ativo" : ""} onClick={() => setTipo("terceiro")}>
            <strong>Pagar alguém do evento</strong><span>Banda, fornecedor, colaborador, conta</span>
          </button>
        )}
      </div>

      {tipo === "saque" ? (
        <>
          {p.chaves.length > 0 && (
            <div className="rp-chaves">
              {p.chaves.map((c) => (
                <label key={c.id} className={`rp-chave ${chaveId === c.id ? "ativo" : ""}`}>
                  <input type="radio" name="chave" checked={chaveId === c.id} onChange={() => setChaveId(c.id)} />
                  <span><strong>{c.titular || "Produtor"}</strong><small>Pix {TIPOS_PIX[c.tipo]}: {c.chave}{c.banco ? ` · ${c.banco}` : ""}</small></span>
                </label>
              ))}
              {!p.regras.somenteChavesCadastradas && (
                <label className={`rp-chave ${chaveId === "nova" ? "ativo" : ""}`}>
                  <input type="radio" name="chave" checked={chaveId === "nova"} onChange={() => setChaveId("nova")} />
                  <span><strong>Outra chave</strong><small>Informar uma chave Pix nova</small></span>
                </label>
              )}
            </div>
          )}
          {p.chaves.length === 0 && p.regras.somenteChavesCadastradas && (
            <div className="aviso erro">Nenhuma chave Pix cadastrada ainda. Cadastre a sua em “Minhas chaves Pix”, logo abaixo, e volte aqui.</div>
          )}
        </>
      ) : (
        <label className="campo">O que vai ser pago
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Escolha…</option>
            {CATEGORIAS_TERCEIRO.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      )}

      {(tipo === "terceiro" || novaChave) && !(tipo === "saque" && p.regras.somenteChavesCadastradas) && (
        <div className="grade g2">
          <label className="campo">{tipo === "saque" ? "Titular da chave" : "Quem vai receber (nome / razão social)"}<input value={nome} onChange={(e) => setNome(e.target.value)} /></label>
          <label className="campo">CPF ou CNPJ
            <input value={doc} onChange={(e) => setDoc(e.target.value)} inputMode="numeric" className={doc && !docValido(doc) ? "invalido" : ""} />
          </label>
          {tipo === "terceiro" && (
            <label className="campo">Forma de pagamento
              <select value={forma} onChange={(e) => setForma(e.target.value as "pix" | "boleto")}><option value="pix">Pix</option><option value="boleto">Boleto</option></select>
            </label>
          )}
          {forma === "pix" || tipo === "saque" ? (
            <>
              <label className="campo">Tipo de chave
                <select value={pixTipo} onChange={(e) => setPixTipo(e.target.value as TipoPix)}>
                  {Object.entries(TIPOS_PIX).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
              <label className="campo">Chave Pix<input value={pix} onChange={(e) => setPix(e.target.value)} className={pix && !pixValido(pixTipo, pix) ? "invalido" : ""} /></label>
              <label className="campo">Banco (opcional)<input value={banco} onChange={(e) => setBanco(e.target.value)} /></label>
            </>
          ) : (
            <label className="campo" style={{ gridColumn: "1 / -1" }}>Linha digitável do boleto
              <input value={boleto} onChange={(e) => setBoleto(e.target.value)} inputMode="numeric" className={boleto && !boletoValido(boleto) ? "invalido" : ""} />
            </label>
          )}
        </div>
      )}

      <div className="grade g2">
        <label className="campo">Valor (R$)
          <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" placeholder="0,00" className={acima ? "invalido" : ""} />
          <span className="ajuda">Disponível: {brl(p.disponivel)}{p.regras.minimo > 0 ? ` · mínimo ${brl(p.regras.minimo)}` : ""}</span>
        </label>
        <label className="campo">{tipo === "terceiro" ? "Vencimento / pagar até" : "Para quando (opcional)"}<input type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
      </div>
      {acima && (
        <label className="check-inline" style={{ margin: "4px 0 10px" }}>
          <input type="checkbox" checked={adiantamento} onChange={(e) => setAdiantamento(e.target.checked)} />
          Pedir como adiantamento ({brl(v - p.disponivel)} acima do disponível — depende de aprovação)
        </label>
      )}
      <label className="campo">{tipo === "terceiro" ? "Descrição (ex.: cachê da banda X, aluguel do palco)" : "Observação (opcional)"}
        <textarea rows={2} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      </label>

      {p.uploadUrl && (
        <div className="campo">
          {tipo === "terceiro" ? "Nota fiscal, boleto ou recibo" : "Anexo (opcional)"}
          <div className="rp-anexos">
            {anexos.map((a, i) => (
              <span key={i} className="rp-anexo">📎 {a.nome} <button type="button" className="x" onClick={() => setAnexos(anexos.filter((_, j) => j !== i))}>×</button></span>
            ))}
            {subindo !== null ? <span className="mudo">Enviando {subindo}%…</span> : anexos.length < 6 && (
              <label className="btn pequeno">+ Anexar<input type="file" accept="application/pdf,image/*" hidden onChange={(e) => { anexar(e.target.files?.[0]); e.target.value = ""; }} /></label>
            )}
          </div>
        </div>
      )}

      {erro && <div className="aviso erro">{erro}</div>}
      <div className="acoes" style={{ marginTop: 12 }}>
        <button className="btn primario" onClick={() => { const e = validar(); if (e) setErro(e); else { setErro(""); setConferindo(true); } }} disabled={subindo !== null}>Revisar pedido</button>
        {p.onCancelar && <button className="btn" onClick={p.onCancelar}>Fechar</button>}
      </div>
    </div>
  );
}
