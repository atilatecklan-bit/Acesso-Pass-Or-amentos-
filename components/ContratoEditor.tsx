"use client";
import { useEffect, useRef, useState } from "react";
import PainelAssinatura from "./PainelAssinatura";
import { brl, dataHoraBR } from "@/lib/format";
import { foneWhats } from "@/lib/pdf-cliente";
import { PAPEL, STATUS_CONTRATO, docValido, ordinal, type Assinatura, type Clausula, type DadosContrato, type Papel, type Parte, type StatusContrato } from "@/lib/contratos";

interface Props {
  id: number;
  numero: string;
  status: StatusContrato;
  token: string | null;
  hash: string | null;
  propostaId: number | null;
  propostaNumero: string | null;
  propostaVersao: number | null;
  dados: DadosContrato;
  assinaturas: Omit<Assinatura, "imagem" | "user_agent">[];
  historico: { id: number; acao: string; detalhe: string; ip: string; usuario: string | null; criado_em: string }[];
  admin: boolean;
}

const SELO: Record<StatusContrato, string> = { rascunho: "rascunho", enviado: "enviada", assinado: "aprovada", cancelado: "cancelada" };

function CamposParte({ v, set, bloqueado }: { v: Parte; set: (p: Parte) => void; bloqueado: boolean }) {
  const c = (k: keyof Parte, rot: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="campo">{rot}<input value={v[k]} disabled={bloqueado} onChange={(e) => set({ ...v, [k]: e.target.value })} {...extra} /></label>
  );
  const docRuim = v.documento && !docValido(v.documento);
  return (
    <div className="grade g2">
      {c("nome", "Razão social ou nome completo")}
      <label className="campo">CNPJ ou CPF
        <input value={v.documento} disabled={bloqueado} onChange={(e) => set({ ...v, documento: e.target.value })} inputMode="numeric" className={docRuim ? "invalido" : ""} />
        {docRuim && <span className="ajuda" style={{ color: "var(--vermelho)" }}>Número inválido</span>}
      </label>
      <label className="campo" style={{ gridColumn: "1 / -1" }}>Endereço completo
        <input value={v.endereco} disabled={bloqueado} onChange={(e) => set({ ...v, endereco: e.target.value })} placeholder="Rua, número, bairro, cidade/UF, CEP" />
      </label>
      {c("representante", "Representante (quem assina)")}
      {c("representanteDoc", "CPF do representante", { inputMode: "numeric" })}
      {c("telefone", "WhatsApp", { inputMode: "tel" })}
      {c("email", "E-mail", { type: "email" })}
    </div>
  );
}

export default function ContratoEditor(p: Props) {
  const [d, setD] = useState<DadosContrato>(p.dados);
  const [incluirAnexo, setIncluirAnexo] = useState(!!p.dados.anexo);
  const [sujo, setSujo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const [assinando, setAssinando] = useState(false);
  const [fone, setFone] = useState(p.dados.contratante.telefone);
  const liberado = useRef(false);
  const editavel = p.status === "rascunho";
  const url = p.token && typeof window !== "undefined" ? `${window.location.origin}/c/${p.token}` : "";

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (sujo && !liberado.current) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [sujo]);

  const muda = (n: Partial<DadosContrato>) => { setD({ ...d, ...n }); setSujo(true); };
  const mudaClausula = (i: number, c: Partial<Clausula>) => muda({ clausulas: d.clausulas.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const mover = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= d.clausulas.length) return;
    const l = [...d.clausulas];
    [l[i], l[j]] = [l[j], l[i]];
    muda({ clausulas: l });
  };

  async function api(caminho: string, method = "POST", body?: unknown) {
    const r = await fetch(caminho, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || "Não foi possível concluir.");
    return j;
  }
  const recarregar = () => { liberado.current = true; window.location.reload(); };

  async function salvar() {
    setOcupado(true);
    setMsg(null);
    try {
      await api(`/api/contratos/${p.id}`, "PUT", { ...d, incluirAnexo });
      setSujo(false);
      setMsg({ t: "ok", m: "Contrato salvo." });
      return true;
    } catch (e: any) {
      setMsg({ t: "erro", m: e.message });
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function enviar() {
    if (sujo && !(await salvar())) return;
    if (!d.contratante.documento || !docValido(d.contratante.documento))
      if (!confirm("O CNPJ/CPF do contratante está vazio ou inválido. Enviar mesmo assim?")) return;
    if (!confirm("Enviar para assinatura? O texto fica travado — para mudar depois, é preciso reabrir (antes de alguém assinar).")) return;
    setOcupado(true);
    try {
      await api(`/api/contratos/${p.id}/enviar`);
      recarregar();
    } catch (e: any) {
      setMsg({ t: "erro", m: e.message });
      setOcupado(false);
    }
  }

  async function acao(caminho: string, pergunta: string, body?: unknown, depois?: string) {
    if (!confirm(pergunta)) return;
    try {
      await api(caminho, caminho.endsWith(`/${p.id}`) ? "DELETE" : "POST", body);
      liberado.current = true;
      if (depois) window.location.href = depois;
      else window.location.reload();
    } catch (e: any) {
      setMsg({ t: "erro", m: e.message });
    }
  }

  async function cancelar() {
    if (!confirm("Cancelar este contrato? O link deixa de aceitar assinaturas.")) return;
    const motivo = prompt("Motivo do cancelamento (opcional):") ?? "";
    try {
      await api(`/api/contratos/${p.id}/cancelar`, "POST", { motivo });
      recarregar();
    } catch (e: any) {
      setMsg({ t: "erro", m: e.message });
    }
  }

  function whats() {
    const nome = d.contratante.representante || d.contratante.nome;
    const evento = d.anexo?.evento?.nome ? ` referente ao evento ${d.anexo.evento.nome}` : "";
    const texto = `Olá${nome ? `, ${nome.split(" ")[0]}` : ""}! Segue o contrato ${p.numero} da Acesso Pass${evento}.\n\nPara ler e assinar online, é só abrir o link (dá para assinar pelo celular):\n${url}`;
    window.open(`https://wa.me/${foneWhats(fone)}?text=${encodeURIComponent(texto)}`, "_blank");
  }

  const ass = (papel: Papel) => p.assinaturas.find((a) => a.papel === papel);
  const pend = (["contratante", "contratada"] as Papel[]).filter((x) => !ass(x));

  return (
    <div className="ct-grid">
      <div className="ct-esq">
        {msg && <div className={`aviso ${msg.t}`}>{msg.m}</div>}
        {!editavel && (
          <div className="aviso">
            {p.status === "enviado" && "Contrato enviado para assinatura — o texto está travado."}
            {p.status === "assinado" && "Contrato assinado por todas as partes. O texto não pode mais ser alterado."}
            {p.status === "cancelado" && "Contrato cancelado."}
          </div>
        )}

        <section className="cartao">
          <h2 className="ct-sec">Contratante</h2>
          <CamposParte v={d.contratante} set={(x) => muda({ contratante: x })} bloqueado={!editavel} />
        </section>

        <details className="cartao">
          <summary><strong>Contratada (Acesso Pass)</strong> <span className="mudo">· {d.contratada.nome}{d.contratada.documento ? ` · ${d.contratada.documento}` : " · sem CNPJ"}</span></summary>
          <div style={{ marginTop: 12 }}><CamposParte v={d.contratada} set={(x) => muda({ contratada: x })} bloqueado={!editavel} /></div>
          <p className="ajuda">O padrão destes dados fica em Contratos → Modelo do contrato.</p>
        </details>

        <section className="cartao">
          <h2 className="ct-sec">Valor e anexo</h2>
          <div className="grade g2">
            <label className="campo">Valor total do contrato (R$)
              <input type="number" step="0.01" min={0} value={d.valor} disabled={!editavel} onChange={(e) => muda({ valor: Number(e.target.value) || 0 })} />
            </label>
            <label className="campo">Cidade da assinatura<input value={d.cidade} disabled={!editavel} onChange={(e) => muda({ cidade: e.target.value })} /></label>
          </div>
          <label className="check-inline" style={{ marginTop: 10 }}>
            <input type="checkbox" checked={incluirAnexo} disabled={!editavel || !p.propostaId} onChange={(e) => { setIncluirAnexo(e.target.checked); setSujo(true); }} />
            Incluir o Anexo I com os itens e valores do orçamento {p.propostaNumero ? `${p.propostaNumero}${p.propostaVersao ? ` (v${p.propostaVersao})` : ""}` : ""}
          </label>
        </section>

        <section className="cartao">
          <h2 className="ct-sec">Cláusulas</h2>
          {d.clausulas.map((c, i) => (
            <div className="ct-clausula" key={i}>
              <div className="ct-clausula-cab">
                <span className="ct-num">{ordinal(i + 1)}</span>
                <input value={c.titulo} disabled={!editavel} onChange={(e) => mudaClausula(i, { titulo: e.target.value })} placeholder="Título da cláusula" />
                {editavel && (
                  <div className="acoes" style={{ flexWrap: "nowrap" }}>
                    <button type="button" className="btn pequeno" onClick={() => mover(i, -1)}>↑</button>
                    <button type="button" className="btn pequeno" onClick={() => mover(i, 1)}>↓</button>
                    <button type="button" className="x" onClick={() => confirm(`Remover a cláusula “${c.titulo}”?`) && muda({ clausulas: d.clausulas.filter((_, j) => j !== i) })}>×</button>
                  </div>
                )}
              </div>
              <textarea value={c.texto} disabled={!editavel} rows={Math.min(14, Math.max(3, Math.ceil(c.texto.length / 90) + c.texto.split("\n").length))} onChange={(e) => mudaClausula(i, { texto: e.target.value })} />
            </div>
          ))}
          {editavel && <button type="button" className="btn" onClick={() => muda({ clausulas: [...d.clausulas, { titulo: "Nova cláusula", texto: "" }] })}>+ Cláusula</button>}
          <p className="ajuda" style={{ marginTop: 8 }}>Linhas começando com “•” viram lista no PDF.</p>
        </section>
      </div>

      <aside className="ct-dir">
        <div className="cartao">
          <div className="ct-status">
            <span className={`selo ${SELO[p.status]}`}>{STATUS_CONTRATO[p.status]}</span>
            <strong>{brl(d.valor)}</strong>
          </div>
          {p.propostaId && <a className="link-btn" href={`/propostas/${p.propostaId}`}>Orçamento {p.propostaNumero}</a>}

          <div className="grade" style={{ marginTop: 12 }}>
            {editavel && (
              <>
                <button className="btn primario" onClick={salvar} disabled={ocupado || !sujo}>{ocupado ? "Salvando…" : sujo ? "Salvar" : "Salvo"}</button>
                <button className="btn whats" onClick={enviar} disabled={ocupado}>Enviar para assinatura</button>
              </>
            )}
            <a className="btn" href={`/imprimir/contrato/${p.id}`} onClick={(e) => { if (sujo && !confirm("Há alterações não salvas. Abrir o PDF mesmo assim?")) e.preventDefault(); else liberado.current = true; }}>
              Ver contrato / PDF
            </a>
          </div>
          {sujo && <p className="ajuda" style={{ marginTop: 8 }}>Há alterações não salvas.</p>}
        </div>

        {p.token && p.status === "enviado" && (
          <div className="cartao">
            <h3 className="ct-h">Link de assinatura</h3>
            <div className="link-copiar">
              <input readOnly value={url} onFocus={(e) => e.target.select()} />
              <button className="btn pequeno" onClick={() => { navigator.clipboard.writeText(url); setMsg({ t: "ok", m: "Link copiado." }); }}>Copiar</button>
            </div>
            <label className="campo" style={{ marginTop: 10 }}>WhatsApp do contratante
              <input value={fone} onChange={(e) => setFone(e.target.value)} inputMode="tel" placeholder="(38) 99999-9999" />
            </label>
            <button className="btn whats" style={{ width: "100%", marginTop: 8 }} onClick={whats} disabled={!foneWhats(fone)}>
              Enviar pelo WhatsApp
            </button>
            <p className="ajuda" style={{ marginTop: 8 }}>O contratante abre o link, lê e assina com o dedo na tela. Não precisa de cadastro.</p>
          </div>
        )}

        {p.status !== "rascunho" && (
          <div className="cartao">
            <h3 className="ct-h">Assinaturas</h3>
            {(["contratante", "contratada"] as Papel[]).map((papel) => {
              const s = ass(papel);
              return (
                <div className={`ct-ass ${s ? "feita" : ""}`} key={papel}>
                  <span className="ct-ass-ico">{s ? "✓" : "…"}</span>
                  <div>
                    <strong>{PAPEL[papel]}</strong>
                    <div className="mudo">{s ? `${s.nome} · ${s.documento} · ${dataHoraBR(s.criado_em)}${s.ip ? ` · IP ${s.ip}` : ""}` : "Pendente"}</div>
                  </div>
                </div>
              );
            })}
            {p.status === "enviado" && !ass("contratada") && p.admin && !assinando && (
              <button className="btn primario" style={{ width: "100%", marginTop: 10 }} onClick={() => setAssinando(true)}>Assinar pela Acesso Pass</button>
            )}
            {p.status === "enviado" && !ass("contratada") && !p.admin && <p className="ajuda">A assinatura da Acesso Pass é feita por um administrador.</p>}
            {p.hash && <p className="ajuda ct-hash">Código de integridade: {p.hash.slice(0, 20)}…</p>}
            {pend.length === 0 && <p className="ajuda" style={{ color: "var(--verde)" }}>Contrato completo. Baixe o PDF assinado em “Ver contrato / PDF”.</p>}
          </div>
        )}

        {assinando && p.hash && (
          <div className="cartao">
            <PainelAssinatura
              url={`/api/contratos/${p.id}/assinar`}
              hash={p.hash}
              papel="contratada (Acesso Pass)"
              nomeInicial={d.contratada.representante}
              docInicial={d.contratada.representanteDoc}
              emailInicial={d.contratada.email}
              onFim={recarregar}
            />
            <button className="btn pequeno" onClick={() => setAssinando(false)}>Cancelar</button>
          </div>
        )}

        <div className="cartao">
          <h3 className="ct-h">Histórico</h3>
          <ul className="ct-hist">
            {p.historico.map((h) => (
              <li key={h.id}>
                <strong>{h.acao}</strong>
                <span className="mudo">{dataHoraBR(h.criado_em)}{h.usuario ? ` · ${h.usuario}` : ""}{h.ip ? ` · IP ${h.ip}` : ""}</span>
                {h.detalhe && <span className="mudo">{h.detalhe}</span>}
              </li>
            ))}
          </ul>
          <div className="acoes" style={{ marginTop: 10 }}>
            {p.status === "enviado" && p.assinaturas.length === 0 && (
              <button className="btn pequeno" onClick={() => acao(`/api/contratos/${p.id}/reabrir`, "Reabrir para edição? O link de assinatura fica suspenso até você enviar de novo.")}>Reabrir para edição</button>
            )}
            {p.admin && p.status !== "cancelado" && (
              <button className="btn pequeno perigo" onClick={cancelar}>Cancelar contrato</button>
            )}
            {p.admin && (p.assinaturas.length === 0 || p.status === "cancelado") && (
              <button className="btn pequeno perigo" onClick={() => acao(`/api/contratos/${p.id}`, "Excluir este contrato definitivamente?", undefined, "/contratos")}>Excluir</button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
