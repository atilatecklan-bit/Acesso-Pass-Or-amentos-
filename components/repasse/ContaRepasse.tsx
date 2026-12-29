"use client";
import { useState } from "react";
import FormPedido from "./FormPedido";
import Pedidos from "./Pedidos";
import ResumoRepasse from "./Resumo";
import Extrato from "./Extrato";
import Atualizado from "./Atualizado";
import ComoCalcula from "./ComoCalcula";
import type { InfoVendas } from "@/lib/repo-repasses";
import { brl, dataHoraBR } from "@/lib/format";
import { docValido } from "@/lib/contratos";
import { foneWhats } from "@/lib/pdf-cliente";
import { lerValor, TIPOS_MOV, TIPOS_PIX, pixValido, type ChavePix, type Movimento, type Pedido, type Produtor, type Regras, type Resumo, type TipoPix } from "@/lib/repasses";
import type { Conta, HistRep } from "@/lib/repo-repasses";

async function api(url: string, body?: unknown, method = "POST") {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível concluir.");
  return j;
}

const hoje = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

function Lancamento({ contaId, resumo }: { contaId: number; resumo: Resumo }) {
  const [f, setF] = useState({ data: hoje(), tipo: "vendas", descricao: "", valor: "", liberar: false });
  const [erro, setErro] = useState("");
  const tipos = Object.entries(TIPOS_MOV).filter(([k]) => k !== "terceiro");
  const sugestaoOrc = Math.max(0, Math.min(resumo.reservaOrcamento, resumo.saldo));
  async function lancar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      await api(`/api/repasses/${contaId}/movimentos`, { ...f, valor: lerValor(f.valor) });
      window.location.href = `/repasses/${contaId}?aba=extrato`;
    } catch (x: any) {
      setErro(x.message);
    }
  }
  return (
    <form className="rp-lanc" onSubmit={lancar}>
      {erro && <div className="aviso erro">{erro}</div>}
      <div className="grade g4">
        <label className="campo">Data<input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
        <label className="campo">Tipo
          <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>
            <optgroup label="Entra (a favor do produtor)">{tipos.filter(([, t]) => t.natureza === "credito").map(([k, t]) => <option key={k} value={k}>{t.rotulo}</option>)}</optgroup>
            <optgroup label="Sai (desconta do saldo)">{tipos.filter(([, t]) => t.natureza === "debito").map(([k, t]) => <option key={k} value={k}>{t.rotulo}</option>)}</optgroup>
          </select>
        </label>
        <label className="campo">Valor (R$)<input value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} inputMode="decimal" required /></label>
        <label className="campo">Descrição<input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Ex.: 1ª parcela do orçamento" /></label>
      </div>
      <p className="ajuda">{TIPOS_MOV[f.tipo]?.ajuda}</p>
      {TIPOS_MOV[f.tipo]?.natureza === "credito" && (
        <label className="check-inline" style={{ marginTop: 6 }}>
          <input type="checkbox" checked={f.liberar} onChange={(e) => setF({ ...f, liberar: e.target.checked })} />
          Já conferi — liberar agora para o produtor (senão fica aguardando conferência)
        </label>
      )}
      <div className="acoes" style={{ marginTop: 8 }}>
        <button className="btn primario">Lançar</button>
        {resumo.reservaOrcamento > 0 && sugestaoOrc > 0 && (
          <button type="button" className="btn" onClick={() => setF({ ...f, tipo: "orcamento", valor: sugestaoOrc.toFixed(2).replace(".", ","), descricao: "Desconto do orçamento" })}>
            Descontar orçamento ({brl(sugestaoOrc)})
          </button>
        )}
      </div>
    </form>
  );
}

function Config({ conta }: { conta: Conta }) {
  const [titulo, setTitulo] = useState(conta.titulo);
  const [data, setData] = useState(conta.data_evento ?? "");
  const [prod, setProd] = useState<Produtor>(conta.produtor);
  const [chaves, setChaves] = useState<ChavePix[]>(conta.chaves);
  const [regras, setRegras] = useState<Regras>(conta.regras);
  const [ativo, setAtivo] = useState(conta.ativo);
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const [pin, setPin] = useState("");
  const [pinDefinido, setPinDefinido] = useState("");
  const [token, setToken] = useState(conta.token);
  const url = typeof window !== "undefined" && token ? `${window.location.origin}/r/${token}` : "";
  const m = <T,>(set: (v: T) => void) => (v: T) => { set(v); setSujo(true); };
  const R = (k: keyof Regras, v: any) => m(setRegras)({ ...regras, [k]: v });
  const P = (k: keyof Produtor, v: string) => m(setProd)({ ...prod, [k]: v });

  async function salvar() {
    setMsg(null);
    try {
      await api(`/api/repasses/${conta.id}`, { titulo, data_evento: data, produtor: prod, chaves, regras, ativo }, "PUT");
      setSujo(false);
      setMsg({ t: "ok", m: "Configuração salva." });
    } catch (x: any) {
      setMsg({ t: "erro", m: x.message });
    }
  }
  async function definirPin() {
    try {
      await api(`/api/repasses/${conta.id}/pin`, { pin });
      setPinDefinido(pin);
      setPin("");
      setMsg({ t: "ok", m: "PIN definido. Envie ao produtor por uma mensagem separada do link." });
    } catch (x: any) {
      setMsg({ t: "erro", m: x.message });
    }
  }
  async function trocarLink() {
    if (!confirm("Gerar um link novo? O link atual para de funcionar na hora.")) return;
    try {
      const j = await api(`/api/repasses/${conta.id}/link`);
      setToken(j.token);
      setMsg({ t: "ok", m: "Link novo gerado. Envie ao produtor." });
    } catch (x: any) {
      setMsg({ t: "erro", m: x.message });
    }
  }
  const zap = (t: string) => window.open(`https://wa.me/${foneWhats(prod.whatsapp)}?text=${encodeURIComponent(t)}`, "_blank");
  const nome = (prod.responsavel || prod.nome).split(" ")[0];

  return (
    <>
      {msg && <div className={`aviso ${msg.t}`}>{msg.m}</div>}
      <section className="cartao">
        <h2 className="ct-sec">Link do produtor</h2>
        {!conta.tem_pin && !pinDefinido && <div className="aviso">Defina um PIN para liberar o link. Sem PIN, o produtor não consegue entrar.</div>}
        <div className="link-copiar"><input readOnly value={url} onFocus={(e) => e.target.select()} /><button className="btn pequeno" onClick={() => navigator.clipboard.writeText(url)}>Copiar</button></div>
        <div className="grade g2" style={{ marginTop: 10 }}>
          <label className="campo">{conta.tem_pin || pinDefinido ? "Trocar PIN (4 a 8 números)" : "PIN de acesso (4 a 8 números)"}
            <div className="link-copiar"><input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" autoComplete="off" /><button className="btn pequeno" onClick={definirPin} disabled={pin.length < 4}>Definir</button></div>
          </label>
          <div className="campo">Enviar pelo WhatsApp
            <div className="acoes">
              <button className="btn pequeno whats" disabled={!foneWhats(prod.whatsapp)} onClick={() => zap(`Olá${nome ? `, ${nome}` : ""}! Este é o seu link de repasses do evento ${titulo} na Acesso Pass. Por ele você acompanha vendas, saldo e extrato, cadastra a sua chave Pix e faz os pedidos de repasse e de pagamento a terceiros:\n\n${url}\n\nO PIN de acesso vai em outra mensagem.`)}>1. Link</button>
              <button className="btn pequeno whats" disabled={!pinDefinido || !foneWhats(prod.whatsapp)} title={pinDefinido ? "" : "Defina o PIN agora para poder enviar"} onClick={() => zap(`PIN de acesso aos repasses: ${pinDefinido}\nNão compartilhe.`)}>2. PIN</button>
            </div>
            <span className="ajuda">Link e PIN em mensagens separadas. O PIN só aparece aqui logo depois de definido.</span>
          </div>
        </div>
        <button className="link-btn" onClick={trocarLink}>Gerar link novo (desativa o atual)</button>
      </section>

      <section className="cartao">
        <h2 className="ct-sec">Produtor e evento</h2>
        <div className="grade g2">
          <label className="campo">Nome da conta / evento<input value={titulo} onChange={(e) => m(setTitulo)(e.target.value)} /></label>
          <label className="campo">Data do evento<input type="date" value={data} onChange={(e) => m(setData)(e.target.value)} /></label>
          <label className="campo">Produtor (nome / razão social)<input value={prod.nome} onChange={(e) => P("nome", e.target.value)} /></label>
          <label className="campo">CPF/CNPJ do produtor<input value={prod.documento} onChange={(e) => P("documento", e.target.value)} className={prod.documento && !docValido(prod.documento) ? "invalido" : ""} /></label>
          <label className="campo">Responsável<input value={prod.responsavel} onChange={(e) => P("responsavel", e.target.value)} /></label>
          <label className="campo">WhatsApp do produtor<input value={prod.whatsapp} onChange={(e) => P("whatsapp", e.target.value)} inputMode="tel" /></label>
          <label className="campo">E-mail<input value={prod.email} onChange={(e) => P("email", e.target.value)} /></label>
        </div>
      </section>

      <section className="cartao">
        <h2 className="ct-sec">Chaves Pix do produtor {chaves.some((k) => k.origem === "produtor") ? <small className="mudo">· cadastradas pelo produtor</small> : null}</h2>
        <p className="ajuda" style={{ marginBottom: 8 }}>O produtor cadastra as próprias chaves pelo link (confirmando com o PIN, e só no CPF/CNPJ dele). A equipe é avisada a cada chave nova. Preencha o CPF/CNPJ do produtor acima para o sistema conferir a titularidade.</p>
        {chaves.map((c, i) => {
          const ch = (k: keyof ChavePix, v: string) => m(setChaves)(chaves.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
          return (
            <div className="rp-chave-edit" key={c.id}>
              <select value={c.tipo} onChange={(e) => ch("tipo", e.target.value)}>{Object.entries(TIPOS_PIX).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <input value={c.chave} placeholder="Chave" onChange={(e) => ch("chave", e.target.value)} className={c.chave && !pixValido(c.tipo as TipoPix, c.chave) ? "invalido" : ""} />
              <input value={c.titular} placeholder="Titular" onChange={(e) => ch("titular", e.target.value)} />
              <input value={c.documento} placeholder="CPF/CNPJ do titular" onChange={(e) => ch("documento", e.target.value)} />
              <input value={c.banco} placeholder={c.origem === "produtor" ? "Banco · cadastrada pelo produtor" : "Banco"} title={c.origem === "produtor" ? `Cadastrada pelo produtor${c.criado_em ? " em " + new Date(c.criado_em).toLocaleString("pt-BR") : ""}` : ""} onChange={(e) => ch("banco", e.target.value)} />
              <button className="x" onClick={() => m(setChaves)(chaves.filter((_, j) => j !== i))}>×</button>
            </div>
          );
        })}
        {chaves.length === 0 && <p className="mudo">Nenhuma chave ainda — o produtor cadastra pelo link.</p>}
        <button className="link-btn" onClick={() => m(setChaves)([...chaves, { id: Math.random().toString(36).slice(2, 10), tipo: "cnpj", chave: "", titular: prod.nome, documento: prod.documento, banco: "", origem: "equipe" }])}>Cadastrar pela equipe (exceção)</button>
      </section>

      <section className="cartao">
        <h2 className="ct-sec">Regras do repasse</h2>
        <div className="grade g2">
          <label className="campo">Valor do orçamento a reter (R$)
            <input type="number" step="0.01" min={0} value={regras.valorOrcamento} onChange={(e) => R("valorOrcamento", Number(e.target.value) || 0)} />
          </label>
          <label className="campo check" style={{ alignSelf: "end" }}><input type="checkbox" checked={regras.reterOrcamento} onChange={(e) => R("reterOrcamento", e.target.checked)} /> Reservar do saldo o orçamento ainda não descontado</label>
          <label className="campo">Reserva de segurança (% das vendas)<input type="number" min={0} max={100} step="0.5" value={regras.reservaPct} onChange={(e) => R("reservaPct", Number(e.target.value) || 0)} /></label>
          <label className="campo">Liberar a reserva quantos dias após o evento<input type="number" min={0} value={regras.reservaDias} onChange={(e) => R("reservaDias", Number(e.target.value) || 0)} /></label>
          <label className="campo">Valor mínimo por pedido (R$)<input type="number" min={0} value={regras.minimo} onChange={(e) => R("minimo", Number(e.target.value) || 0)} /></label>
          <label className="campo">Prazo de pagamento (dias úteis após aprovar)<input type="number" min={0} value={regras.prazoDias} onChange={(e) => R("prazoDias", Number(e.target.value) || 0)} /></label>
          <label className="campo check"><input type="checkbox" checked={regras.permitirTerceiros} onChange={(e) => R("permitirTerceiros", e.target.checked)} /> Produtor pode pedir pagamento a terceiros</label>
          <label className="campo check"><input type="checkbox" checked={regras.somenteChavesCadastradas} onChange={(e) => R("somenteChavesCadastradas", e.target.checked)} /> Repasse só para chaves cadastradas</label>
          <label className="campo">WhatsApp da equipe (o produtor avisa por ali)<input value={regras.whatsappEquipe} onChange={(e) => R("whatsappEquipe", e.target.value)} inputMode="tel" /></label>
          <label className="campo">Chave Pix da Acesso Pass (quando o produtor deve)<input value={regras.pixAcessoPass} onChange={(e) => R("pixAcessoPass", e.target.value)} /></label>
          <label className="campo" style={{ gridColumn: "1 / -1" }}>Observações para o produtor (acordo específico deste evento)
            <textarea rows={3} value={regras.observacoes} onChange={(e) => R("observacoes", e.target.value)} placeholder="Ex.: o orçamento é descontado em 5 parcelas mensais de R$ 3.000; bilheteria não paga taxa (festa parceira)." />
          </label>
          <label className="campo check"><input type="checkbox" checked={!ativo} onChange={(e) => m(setAtivo)(!e.target.checked)} /> Conta encerrada (não aceita pedidos novos)</label>
        </div>
      </section>
      <div className="barra-salvar"><button className="btn primario" onClick={salvar} disabled={!sujo}>{sujo ? "Salvar configuração" : "Salvo"}</button></div>
    </>
  );
}

export default function ContaRepasse(p: { conta: Conta; resumo: Resumo; movimentos: Movimento[]; pedidos: Pedido[]; historico: HistRep[]; aba: string; vendasPainel: number | null; atualizado: string | null; idade: number | null; info: InfoVendas | null }) {
  const [aba, setAba] = useState(p.aba);
  const [lancando, setLancando] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const c = p.conta;
  const vendasLancadas = p.resumo.vendas;
  const abas: [string, string][] = [["pedidos", `Pedidos${p.pedidos.filter((x) => x.status === "pendente").length ? ` (${p.pedidos.filter((x) => x.status === "pendente").length})` : ""}`], ["extrato", "Extrato"], ["config", "Configuração"], ["historico", "Histórico"]];

  async function sincronizar() {
    try {
      const j = await api(`/api/repasses/${c.id}/sincronizar`);
      if (!j.feitos?.length) setMsg({ t: "ok", m: "Já está igual ao financeiro do evento." });
      else window.location.href = `/repasses/${c.id}?aba=extrato`;
    } catch (x: any) {
      setMsg({ t: "erro", m: x.message });
    }
  }
  async function liberar(m: Movimento) {
    if (!confirm(`Conferiu? Liberar ${brl(m.valor)} (${TIPOS_MOV[m.tipo]?.rotulo}) para o produtor poder pedir?`)) return;
    try {
      await api(`/api/repasses/movimentos/${m.id}/liberar`);
      window.location.href = `/repasses/${c.id}?aba=${aba}`;
    } catch (x: any) {
      setMsg({ t: "erro", m: x.message });
    }
  }
  async function liberarTudo() {
    if (!confirm(`Conferiu todos? Liberar ${brl(p.resumo.aLiberar)} para o produtor poder pedir?`)) return;
    try {
      await api(`/api/repasses/${c.id}/liberar`);
      window.location.href = `/repasses/${c.id}?aba=${aba}`;
    } catch (x: any) {
      setMsg({ t: "erro", m: x.message });
    }
  }
  async function estornar(m: Movimento) {
    const motivo = prompt(`Estornar “${TIPOS_MOV[m.tipo]?.rotulo}” de ${brl(m.valor)}? Será lançado um valor contrário (nada é apagado).\n\nMotivo:`);
    if (motivo === null) return;
    try {
      await api(`/api/repasses/movimentos/${m.id}/estornar`, { motivo });
      window.location.href = `/repasses/${c.id}?aba=extrato`;
    } catch (x: any) {
      setMsg({ t: "erro", m: x.message });
    }
  }

  return (
    <>
      <div className="abas">{abas.map(([k, l]) => <button key={k} className={aba === k ? "ativo" : ""} onClick={() => setAba(k)}>{l}</button>)}</div>
      {msg && <div className={`aviso ${msg.t}`}>{msg.m}</div>}
      {p.resumo.aLiberar > 0.009 && (
        <div className="rp-liberar">
          <div>
            <strong>⏳ {brl(p.resumo.aLiberar)} aguardando conferência do financeiro</strong>
            <span>Vendas novas ainda não estão disponíveis para o produtor. Confira (taxa do cartão, se o dinheiro caiu) e libere.</span>
          </div>
          <div className="acoes">
            {aba !== "extrato" && <button className="btn pequeno" onClick={() => setAba("extrato")}>Conferir um por um</button>}
            <button className="btn primario pequeno" onClick={liberarTudo}>Liberar tudo</button>
          </div>
        </div>
      )}

      {aba === "pedidos" && (
        <div className="rp-grid">
          <div>
            <section className="cartao">
              <div className="ct-status">
                <h2 className="ct-sec" style={{ margin: 0 }}>Pedidos</h2>
                {!lancando && <button className="btn pequeno" onClick={() => setLancando(true)}>+ Lançar pedido pela equipe</button>}
              </div>
              {lancando && (
                <div className="cartao" style={{ background: "#fcfcfd" }}>
                  <FormPedido enviarUrl={`/api/repasses/${c.id}/pedidos`} uploadUrl="/api/links/upload" pastaUpload={`repasses/${c.id}/anexos`} chaves={c.chaves} regras={{ ...c.regras, somenteChavesCadastradas: false }}
                    disponivel={p.resumo.disponivel} onFim={() => window.location.reload()} onCancelar={() => setLancando(false)} />
                </div>
              )}
              <Pedidos pedidos={p.pedidos} modo="admin" whatsProdutor={c.produtor.whatsapp} />
            </section>
          </div>
          <aside>
            <ResumoRepasse r={p.resumo} />
            {c.evento_id && <Atualizado em={p.atualizado} horas={p.idade} equipe />}
            {p.info && <div style={{ marginTop: 10 }}><ComoCalcula i={p.info} /></div>}
            <div className="acoes" style={{ marginTop: 10 }}>
              <a className="btn pequeno" href={`/imprimir/repasse/${c.id}`}>Extrato em PDF</a>
              {c.token && <a className="btn pequeno" href={`/r/${c.token}`} target="_blank" rel="noreferrer">Ver como o produtor</a>}
            </div>
          </aside>
        </div>
      )}

      {aba === "extrato" && (
        <>
          <section className="cartao">
            <div className="ct-status">
              <h2 className="ct-sec" style={{ margin: 0 }}>Novo lançamento</h2>
              {c.evento_id && (
                <button className="btn pequeno" onClick={sincronizar}>
                  Puxar vendas do financeiro{p.vendasPainel !== null && Math.abs(p.vendasPainel - vendasLancadas) > 0.009 ? ` (painel ${brl(p.vendasPainel)})` : ""}
                </button>
              )}
            </div>
            <Lancamento contaId={c.id} resumo={p.resumo} />
          </section>
          <section className="cartao">
            <div className="ct-status"><h2 className="ct-sec" style={{ margin: 0 }}>Extrato</h2><a className="btn pequeno" href={`/imprimir/repasse/${c.id}`}>PDF</a></div>
            <Extrato movs={p.movimentos} onEstornar={estornar} onLiberar={liberar} />
            <p className="ajuda" style={{ marginTop: 8 }}>Nada é apagado: lançamento errado se corrige com “Estornar”, que lança o valor contrário. Repasses entram sozinhos quando um pedido é marcado como pago.</p>
          </section>
        </>
      )}

      {aba === "config" && <Config conta={c} />}

      {aba === "historico" && (
        <section className="cartao">
          <ul className="ct-hist" style={{ maxHeight: "none" }}>
            {p.historico.map((h) => (
              <li key={h.id}>
                <strong>{h.acao}</strong>
                <span className="mudo">{dataHoraBR(h.criado_em)}{h.usuario ? ` · ${h.usuario}` : " · produtor"}{h.ip ? ` · IP ${h.ip}` : ""}</span>
                {h.detalhe && <span className="mudo">{h.detalhe}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
