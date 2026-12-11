"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { brl, dataBR } from "@/lib/format";
import {
  CATEGORIAS_DESPESA, CATEGORIAS_RECEITA, MODOS_OPERACAO, STATUS_CHECKLIST, STATUS_EVENTO,
  aplicaNoModo, calcQtd, checklistNovo, divisao, itemDoEquipamento, nomeBase, novaChave, ordenarItens,
  progresso, recalcular, resultadoEvento, textoRegra,
  type Checklist, type DadosEvento, type Equipamento, type Lancamento, type ModoOperacao, type Socio,
} from "@/lib/eventos";

export interface EventoProps {
  id: number;
  nome: string;
  data: string;
  local: string;
  status: string;
  proposta_id: number | null;
  site_id: string | null;
  dados: DadosEvento;
}

interface Props {
  evento: EventoProps;
  equipamentos: Equipamento[];
  outros: { id: number; nome: string; data: string; checklist: Checklist | null }[];
  propostas: { id: number; numero: string; cliente: string; evento: string; total: number }[];
  lancamentos: Lancamento[];
  socios: Socio[];
  admin: boolean;
  abaInicial?: string;
}

const num = (v: string) => {
  const t = String(v).trim();
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : 0;
};

function CampoValor({ valor, onChange, placeholder }: { valor: number | null; onChange: (n: number | null) => void; placeholder?: string }) {
  const [t, setT] = useState(valor == null ? "" : String(valor).replace(".", ","));
  useEffect(() => {
    if (valor == null ? t !== "" : num(t) !== valor) setT(valor == null ? "" : String(valor).replace(".", ","));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);
  return (
    <input inputMode="decimal" placeholder={placeholder} value={t}
      onChange={(e) => { const x = e.target.value.replace(/[^\d.,-]/g, ""); setT(x); onChange(x === "" ? null : num(x)); }} />
  );
}

const quando = (v: string) => (v.length > 10 ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }) : v.split("-").reverse().join("/"));

export default function EventoEditor(p: Props) {
  const [ev, setEv] = useState<EventoProps>(p.evento);
  const [aba, setAba] = useState(p.abaInicial && ["info", "checklist", "financeiro"].includes(p.abaInicial) ? p.abaInicial : "checklist");
  const [estado, setEstado] = useState<"salvo" | "pendente" | "salvando" | "erro">("salvo");
  const [lancs, setLancs] = useState<Lancamento[]>(p.lancamentos);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimo = useRef(ev);

  async function gravar(dados: EventoProps) {
    setEstado("salvando");
    const r = await fetch(`/api/eventos/${dados.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados) });
    setEstado(r.ok ? (ultimo.current === dados ? "salvo" : "pendente") : "erro");
  }

  /** Salva sozinho 0,7 s depois da última alteração (bom para marcar o checklist no evento). */
  function mudar(f: (x: EventoProps) => void) {
    setEv((old) => {
      const n = structuredClone(old);
      f(n);
      ultimo.current = n;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => gravar(n), 700);
      return n;
    });
    setEstado("pendente");
  }

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (estado === "pendente" || estado === "salvando") e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [estado]);

  const c = ev.dados.checklist;
  const prog = progresso(c);

  return (
    <>
      <div className="topo">
        <div>
          <h1>{ev.nome || "Evento"}</h1>
          <p>{[dataBR(ev.data), ev.local].filter(Boolean).join(" · ") || "Sem data e local"}</p>
        </div>
        <div className="acoes">
          <span className={`salvamento ${estado}`}>
            {estado === "salvo" ? "✓ Salvo" : estado === "salvando" ? "Salvando…" : estado === "pendente" ? "Alterações…" : "Erro ao salvar — tente de novo"}
          </span>
          <a className="btn" href="/eventos">← Eventos</a>
        </div>
      </div>

      <div className="abas">
        <button className={aba === "checklist" ? "ativo" : ""} onClick={() => setAba("checklist")}>
          Checklist {c ? <span className="mudo">{prog.sep}/{prog.tot}</span> : null}
        </button>
        {p.admin && <button className={aba === "financeiro" ? "ativo" : ""} onClick={() => setAba("financeiro")}>Financeiro</button>}
        <button className={aba === "info" ? "ativo" : ""} onClick={() => setAba("info")}>Informações</button>
      </div>

      {aba === "info" && <AbaInfo ev={ev} mudar={mudar} propostas={p.propostas} admin={p.admin} />}
      {aba === "checklist" && <AbaChecklist ev={ev} mudar={mudar} equip={p.equipamentos} outros={p.outros} />}
      {aba === "financeiro" && p.admin && (
        <AbaFinanceiro ev={ev} mudar={mudar} lancs={lancs} setLancs={setLancs} socios={p.socios} propostas={p.propostas} />
      )}
    </>
  );
}

/* ================= Informações ================= */
function AbaInfo({ ev, mudar, propostas, admin }: { ev: EventoProps; mudar: (f: (x: EventoProps) => void) => void; propostas: Props["propostas"]; admin: boolean }) {
  async function excluir() {
    if (!confirm(`Excluir o evento “${ev.nome}”, com checklist e lançamentos? Isso não pode ser desfeito.`)) return;
    const r = await fetch(`/api/eventos/${ev.id}`, { method: "DELETE" });
    if (r.ok) window.location.href = "/eventos";
    else alert("Não foi possível excluir.");
  }
  return (
    <div className="cartao">
      <div className="grade g2">
        <label className="campo">Nome do evento<input value={ev.nome} onChange={(e) => mudar((x) => { x.nome = e.target.value; })} /></label>
        <div className="grade g2">
          <label className="campo">Data<input type="date" value={ev.data} onChange={(e) => mudar((x) => { x.data = e.target.value; })} /></label>
          <label className="campo">Situação
            <select value={ev.status} onChange={(e) => mudar((x) => { x.status = e.target.value; })}>
              {STATUS_EVENTO.map((s) => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}
            </select>
          </label>
        </div>
        <label className="campo">Local<input value={ev.local} onChange={(e) => mudar((x) => { x.local = e.target.value; })} /></label>
        <label className="campo">Orçamento vinculado
          <select value={ev.proposta_id ?? ""} onChange={(e) => mudar((x) => { x.proposta_id = Number(e.target.value) || null; })}>
            <option value="">— nenhum —</option>
            {propostas.map((o) => <option key={o.id} value={o.id}>{o.numero} · {o.cliente} · {o.evento} ({brl(o.total)})</option>)}
          </select>
        </label>
        <label className="campo">Produtor / contato<input value={ev.dados.contato ?? ""} onChange={(e) => mudar((x) => { x.dados.contato = e.target.value; })} placeholder="Nome e telefone do produtor" /></label>
        <label className="campo">ID do evento no site Acesso Pass (opcional)
          <input value={ev.site_id ?? ""} onChange={(e) => mudar((x) => { x.site_id = e.target.value.trim() || null; })} placeholder="ex.: 01a049eb-3076-…" />
        </label>
      </div>
      <label className="campo" style={{ marginTop: 14 }}>Anotações do evento
        <textarea rows={5} value={ev.dados.anotacoes ?? ""} onChange={(e) => mudar((x) => { x.dados.anotacoes = e.target.value; })} placeholder="Horários de montagem, acesso de carga, contatos do local, o que deu certo e o que mudar no ano que vem…" />
      </label>
      <div className="acoes" style={{ marginTop: 14 }}>
        {ev.proposta_id && <a className="btn" href={`/propostas/${ev.proposta_id}`}>Abrir orçamento</a>}
        {ev.site_id && <a className="btn" target="_blank" href={`https://acessopass.com.br/admin/eventos/${ev.site_id}/dashboard/financial-reconciliation`}>Ver no painel Acesso Pass</a>}
        {admin && <button className="btn perigo" onClick={excluir}>Excluir evento</button>}
      </div>
    </div>
  );
}

/* ================= Checklist ================= */
function AbaChecklist({ ev, mudar, equip, outros }: { ev: EventoProps; mudar: (f: (x: EventoProps) => void) => void; equip: Equipamento[]; outros: Props["outros"] }) {
  const c = ev.dados.checklist;
  const [addEq, setAddEq] = useState("");
  const [avulso, setAvulso] = useState({ nome: "", qtd: "1" });
  const base = nomeBase(ev.nome);
  const comChecklist = outros.filter((o) => o.checklist && o.checklist.itens.length);
  const anteriores = comChecklist.filter((o) => base && nomeBase(o.nome) === base);
  const [origem, setOrigem] = useState(anteriores[0] ? String(anteriores[0].id) : "");

  const setC = (f: (c: Checklist) => void) => mudar((x) => { if (x.dados.checklist) f(x.dados.checklist); });

  if (!c) {
    return (
      <div className="cartao">
        <h2>Montar o checklist deste evento</h2>
        <p className="ajuda">O checklist sai com as quantidades calculadas pelo número de catracas. Dá para começar pelo catálogo de equipamentos ou copiar de um evento anterior.</p>
        <div className="acoes" style={{ marginTop: 12 }}>
          <button className="btn primario" onClick={() => mudar((x) => { x.dados.checklist = checklistNovo(equip); })}>Começar pelo catálogo de equipamentos</button>
          {comChecklist.length > 0 && (
            <>
              <select value={origem} onChange={(e) => setOrigem(e.target.value)} style={{ maxWidth: 320 }}>
                <option value="">Copiar de outro evento…</option>
                {comChecklist.map((o) => <option key={o.id} value={o.id}>{o.nome} ({dataBR(o.data) || "sem data"})</option>)}
              </select>
              <button className="btn" disabled={!origem} onClick={() => {
                const o = comChecklist.find((x) => String(x.id) === origem)!;
                mudar((x) => { x.dados.checklist = { ...structuredClone(o.checklist!), chk: {}, status: "planejamento", itens: o.checklist!.itens.map((i) => ({ ...i, k: novaChave() })) }; });
              }}>Copiar</button>
            </>
          )}
        </div>
      </div>
    );
  }

  const prog = progresso(c);
  const itens = ordenarItens(c.itens);
  const faltam = itens.filter((i) => !c.chk[i.k]?.sep);
  const noCatalogo = equip.filter((e) => !c.itens.some((i) => i.eqId === e.id)).sort((a, b) => a.nome.localeCompare(b.nome));
  let cat = "";

  return (
    <>
      <div className="cartao">
        <div className="grade g4">
          <label className="campo">Nº de catracas
            <input type="number" min={0} value={c.catracas} onChange={(e) => { const n = Math.max(0, Number(e.target.value) || 0); setC((k) => { k.catracas = n; k.itens = recalcular(k.itens, n); }); }} />
          </label>
          <label className="campo">Operação
            <select value={c.modo} onChange={(e) => {
              const modo = e.target.value as ModoOperacao;
              setC((k) => {
                const tem = new Set(k.itens.map((i) => i.eqId));
                k.itens = k.itens.filter((i) => { const q = equip.find((x) => x.id === i.eqId); return !q || aplicaNoModo(q, modo); });
                equip.filter((q) => q.ativo !== false && aplicaNoModo(q, modo) && !tem.has(q.id)).forEach((q) => k.itens.push(itemDoEquipamento(q, k.catracas)));
                k.modo = modo;
              });
            }}>
              {Object.entries(MODOS_OPERACAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="campo">Responsável<input value={c.responsavel} onChange={(e) => setC((k) => { k.responsavel = e.target.value; })} /></label>
          <label className="campo">Etapa
            <select value={c.status} onChange={(e) => setC((k) => { k.status = e.target.value as Checklist["status"]; })}>
              {STATUS_CHECKLIST.map((s) => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}
            </select>
          </label>
        </div>
        <div className="progresso-ck">
          <div><span>Saída {prog.sep}/{prog.tot}</span><div className="barra"><i style={{ width: `${prog.tot ? (prog.sep / prog.tot) * 100 : 0}%` }} /></div></div>
          <div><span>Retorno {prog.ret}/{prog.tot}</span><div className="barra ret"><i style={{ width: `${prog.tot ? (prog.ret / prog.tot) * 100 : 0}%` }} /></div></div>
        </div>
        <label className="campo" style={{ marginTop: 12 }}>Observações da montagem
          <textarea rows={2} value={c.obs} onChange={(e) => setC((k) => { k.obs = e.target.value; })} placeholder="Ex.: acesso de carga pelo portão 2, energia só a partir das 14h" />
        </label>
        <div className="acoes" style={{ marginTop: 12 }}>
          <a className="btn primario" href={`/imprimir/evento/${ev.id}/checklist`}>PDF do checklist (equipe)</a>
          <a className="btn" href={`/imprimir/evento/${ev.id}/checklist?produtor=1`}>PDF de equipamentos para o produtor</a>
        </div>
      </div>

      {faltam.length > 0 && faltam.length < itens.length && (
        <div className="aviso info">Faltam separar {faltam.length} {faltam.length > 1 ? "itens" : "item"}: {faltam.slice(0, 6).map((i) => i.nome).join(", ")}{faltam.length > 6 ? "…" : ""}</div>
      )}

      <div className="cartao" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table className="lista checklist">
            <thead><tr><th className="ck">Saída</th><th className="ck">Retorno</th><th className="num">Qtd</th><th>Item</th><th className="ocultar-m">Observação</th><th></th></tr></thead>
            <tbody>
              {itens.map((i) => {
                const k = c.chk[i.k] ?? {};
                const cab = i.categoria !== cat ? (cat = i.categoria) : null;
                return [
                  cab ? <tr className="cat" key={"c" + i.k}><td colSpan={6}>{cab}</td></tr> : null,
                  <tr key={i.k} className={k.sep ? "feito" : ""}>
                    <td className="ck"><input type="checkbox" checked={!!k.sep} onChange={(e) => setC((z) => { z.chk[i.k] = { ...z.chk[i.k], sep: e.target.checked }; })} aria-label={`Separado: ${i.nome}`} /></td>
                    <td className="ck"><input type="checkbox" className="ret" checked={!!k.ret} onChange={(e) => setC((z) => { z.chk[i.k] = { ...z.chk[i.k], ret: e.target.checked }; })} aria-label={`Retornou: ${i.nome}`} /></td>
                    <td className="num">
                      <input className={`qtd ${i.manual ? "manual" : ""}`} type="number" min={0} value={i.qtd}
                        onChange={(e) => { const v = Math.max(0, Number(e.target.value) || 0); setC((z) => { const it = z.itens.find((x) => x.k === i.k)!; it.qtd = v; it.manual = it.regra ? v !== calcQtd(it, z.catracas) : true; }); }} />
                    </td>
                    <td>
                      <div>{i.nome} <span className="mudo">{i.unidade}</span></div>
                      <div className="mudo">{textoRegra(i)}{i.manual && i.regra ? <> · <button className="link-btn" onClick={() => setC((z) => { const it = z.itens.find((x) => x.k === i.k)!; it.manual = false; it.qtd = calcQtd(it, z.catracas); })}>voltar à regra</button></> : null}</div>
                      <input className="obs so-m" value={i.obs} placeholder="Observação" onChange={(e) => setC((z) => { z.itens.find((x) => x.k === i.k)!.obs = e.target.value; })} />
                    </td>
                    <td className="ocultar-m"><input className="obs" value={i.obs} placeholder="—" onChange={(e) => setC((z) => { z.itens.find((x) => x.k === i.k)!.obs = e.target.value; })} /></td>
                    <td><button className="x" onClick={() => setC((z) => { z.itens = z.itens.filter((x) => x.k !== i.k); })} aria-label={`Remover ${i.nome}`}>×</button></td>
                  </tr>,
                ];
              })}
              {!itens.length && <tr><td colSpan={6} className="mudo" style={{ textAlign: "center", padding: 24 }}>Nenhum item. Adicione abaixo.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cartao">
        <h2>Adicionar item</h2>
        <div className="acoes">
          <select value={addEq} onChange={(e) => setAddEq(e.target.value)} style={{ maxWidth: 300 }}>
            <option value="">Do catálogo…</option>
            {noCatalogo.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </select>
          <button className="btn" disabled={!addEq} onClick={() => { const e = equip.find((x) => x.id === addEq)!; setC((z) => { z.itens.push(itemDoEquipamento(e, z.catracas)); }); setAddEq(""); }}>Adicionar</button>
          <span className="mudo">ou</span>
          <input placeholder="Item avulso (ex.: escada 6 degraus)" value={avulso.nome} onChange={(e) => setAvulso({ ...avulso, nome: e.target.value })} style={{ maxWidth: 260 }} />
          <input type="number" min={1} value={avulso.qtd} onChange={(e) => setAvulso({ ...avulso, qtd: e.target.value })} style={{ width: 80 }} aria-label="Quantidade" />
          <button className="btn" disabled={!avulso.nome.trim()} onClick={() => {
            setC((z) => { z.itens.push({ k: novaChave(), eqId: null, nome: avulso.nome.trim(), categoria: "Outros", unidade: "un", regra: null, fator: 0, aCada: 1, reserva: 0, qtd: Math.max(1, Number(avulso.qtd) || 1), manual: true, obs: "" }); });
            setAvulso({ nome: "", qtd: "1" });
          }}>Adicionar avulso</button>
        </div>
        <p className="ajuda" style={{ marginTop: 10 }}>As quantidades seguem as regras do catálogo (em <a href="/equipamentos">Equipamentos</a>). Quantidade mudada à mão fica destacada e não é recalculada.</p>
      </div>

      {anteriores.length > 0 && (
        <div className="cartao">
          <h2>Edições anteriores deste evento</h2>
          {anteriores.map((o) => {
            const tq = o.checklist!.itens.reduce((t, i) => t + (Number(i.qtd) || 0), 0);
            return (
              <div key={o.id} className="anterior">
                <a href={`/eventos/${o.id}`}>{o.nome} · {dataBR(o.data) || "sem data"}</a>
                <span className="mudo">{o.checklist!.catracas} catracas · {o.checklist!.itens.length} itens · {tq} unidades</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="acoes" style={{ marginBottom: 20 }}>
        <button className="btn fantasma perigo" onClick={() => { if (confirm("Apagar o checklist deste evento?")) mudar((x) => { x.dados.checklist = null; }); }}>Apagar checklist</button>
      </div>
    </>
  );
}

/* ================= Financeiro ================= */
function AbaFinanceiro({ ev, mudar, lancs, setLancs, socios, propostas }: {
  ev: EventoProps; mudar: (f: (x: EventoProps) => void) => void; lancs: Lancamento[]; setLancs: (l: Lancamento[]) => void; socios: Socio[]; propostas: Props["propostas"];
}) {
  const f = ev.dados.financeiro;
  const r = useMemo(() => resultadoEvento(f, lancs), [f, lancs]);
  const setF = (g: (x: typeof f) => void) => mudar((x) => g(x.dados.financeiro));
  const prop = propostas.find((o) => o.id === ev.proposta_id);
  const [novo, setNovo] = useState({ tipo: "despesa", categoria: CATEGORIAS_DESPESA[0], descricao: "", valor: "", data: new Date().toISOString().slice(0, 10), socio: "", pago: true });
  const [msg, setMsg] = useState("");

  async function lancar() {
    setMsg("");
    const res = await fetch(`/api/eventos/${ev.id}/lancamentos`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...novo, valor: num(novo.valor) }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(j.erro || "Não foi possível lançar.");
    setLancs([{ id: j.id, evento_id: ev.id, tipo: novo.tipo as "receita" | "despesa", categoria: novo.categoria, descricao: novo.descricao, valor: num(novo.valor), data: novo.data, socio: novo.socio, pago: novo.pago }, ...lancs]);
    setNovo({ ...novo, descricao: "", valor: "" });
  }
  async function apagar(id: number) {
    if (!confirm("Apagar este lançamento?")) return;
    const res = await fetch(`/api/lancamentos/${id}`, { method: "DELETE" });
    if (res.ok) setLancs(lancs.filter((l) => l.id !== id));
  }
  async function alternarPago(l: Lancamento) {
    const res = await fetch(`/api/lancamentos/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pago: !l.pago }) });
    if (res.ok) setLancs(lancs.map((x) => (x.id === l.id ? { ...x, pago: !l.pago } : x)));
  }

  return (
    <>
      <div className="resumo">
        <div className="cartao"><div className="rot">Movimentado em vendas</div><div className="val">{brl(r.movimentado)}</div></div>
        <div className="cartao"><div className="rot">Receita da Acesso Pass</div><div className="val">{brl(r.receita)}</div></div>
        <div className="cartao"><div className="rot">Despesas</div><div className="val">{brl(r.despesas)}</div></div>
        <div className="cartao"><div className="rot">Lucro do evento</div><div className={`val ${r.lucro < 0 ? "neg" : "pos"}`}>{brl(r.lucro)}</div></div>
      </div>

      <div className="cartao">
        <h2>Vendas e taxas <small>{f.fonte ? `fonte: ${f.fonte}${f.atualizadoEm ? `, atualizado em ${quando(f.atualizadoEm)}` : ""}` : "preencha com os números do painel"}</small></h2>
        <div className="grade g4">
          <label className="campo">Vendas no site (R$)<CampoValor valor={f.vendasOnline} onChange={(n) => setF((x) => { x.vendasOnline = n ?? 0; x.atualizadoEm = new Date().toISOString(); x.fonte = x.fonte || "Painel acessopass.com.br"; })} /></label>
          <label className="campo">Taxa do site (%)<CampoValor valor={f.taxaOnlinePct} onChange={(n) => setF((x) => { x.taxaOnlinePct = n ?? 0; })} /></label>
          <label className="campo">Taxa do site recebida (R$)<CampoValor valor={f.taxaOnlineRecebida} placeholder={brl((f.vendasOnline * f.taxaOnlinePct) / 100)} onChange={(n) => setF((x) => { x.taxaOnlineRecebida = n; })} /></label>
          <label className="campo">Ingressos vendidos<CampoValor valor={f.ingressos} onChange={(n) => setF((x) => { x.ingressos = Math.round(n ?? 0); x.atualizadoEm = new Date().toISOString(); })} /></label>
          <label className="campo">Vendas na bilheteria (R$)<CampoValor valor={f.vendasBilheteria} onChange={(n) => setF((x) => { x.vendasBilheteria = n ?? 0; x.atualizadoEm = new Date().toISOString(); })} /></label>
          <label className="campo">Taxa da bilheteria (%)<CampoValor valor={f.taxaBilheteriaPct} onChange={(n) => setF((x) => { x.taxaBilheteriaPct = n ?? 0; })} /></label>
          <label className="campo">Em aberto, não pago (R$)<CampoValor valor={f.pendente} onChange={(n) => setF((x) => { x.pendente = n ?? 0; x.atualizadoEm = new Date().toISOString(); })} /></label>
          <label className="campo">Reembolsos (R$)<CampoValor valor={f.reembolsos} onChange={(n) => setF((x) => { x.reembolsos = n ?? 0; x.atualizadoEm = new Date().toISOString(); })} /></label>
          <div className="campo"><span>Taxas que ficam com a Acesso Pass</span><strong className="valor-calc">{brl(r.taxaOnline + r.taxaBilheteria)}</strong></div>
        </div>
        <p className="ajuda" style={{ marginTop: 8 }}>
          No painel da ticketeira: “Vendas no site” = FATURADO (já sem os 10%); “Em aberto” = PENDENTE (Pix gerado e não pago). Taxa da bilheteria em 0% = festa parceira (nada cobrado na bilheteria). A “taxa do site recebida” vem da reconciliação do painel; se deixar em branco, o sistema calcula pelo %.
        </p>
      </div>

      <div className="cartao">
        <h2>Orçamento (equipamentos e equipe)</h2>
        <div className="grade g3">
          <label className="campo">Valor combinado (R$)<CampoValor valor={f.orcamentoPrevisto} onChange={(n) => setF((x) => { x.orcamentoPrevisto = n ?? 0; })} /></label>
          <label className="campo">Já recebido (R$)<CampoValor valor={f.orcamentoRecebido} onChange={(n) => setF((x) => { x.orcamentoRecebido = n ?? 0; })} /></label>
          <div className="campo"><span>Falta receber</span><strong className="valor-calc">{brl(r.aReceber)}</strong></div>
        </div>
        {prop && f.orcamentoPrevisto !== prop.total && (
          <button className="btn pequeno" style={{ marginTop: 10 }} onClick={() => setF((x) => { x.orcamentoPrevisto = prop.total; })}>Usar o total do orçamento {prop.numero}: {brl(prop.total)}</button>
        )}
        <label className="campo" style={{ marginTop: 12 }}>Combinados e observações financeiras
          <textarea rows={3} value={f.obs} onChange={(e) => setF((x) => { x.obs = e.target.value; })} placeholder="Ex.: festa parceira — bilheteria sem taxa; repasse dia 10…" />
        </label>
      </div>

      <div className="cartao">
        <h2>Despesas e outras receitas</h2>
        {msg && <div className="aviso erro">{msg}</div>}
        <div className="lanc-form">
          <select value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value, categoria: (e.target.value === "receita" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA)[0] })}>
            <option value="despesa">Despesa</option><option value="receita">Receita</option>
          </select>
          <select value={novo.categoria} onChange={(e) => setNovo({ ...novo, categoria: e.target.value })}>
            {(novo.tipo === "receita" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA).map((c) => <option key={c}>{c}</option>)}
          </select>
          <input placeholder="Descrição" value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} />
          <input placeholder="Valor (R$)" inputMode="decimal" value={novo.valor} onChange={(e) => setNovo({ ...novo, valor: e.target.value.replace(/[^\d.,]/g, "") })} />
          <input type="date" value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} />
          <select value={novo.socio} onChange={(e) => setNovo({ ...novo, socio: e.target.value })}>
            <option value="">Pago pela empresa</option>
            {socios.map((s) => <option key={s.nome} value={s.nome}>Pago por {s.nome}</option>)}
          </select>
          <label className="check-inline"><input type="checkbox" checked={novo.pago} onChange={(e) => setNovo({ ...novo, pago: e.target.checked })} /> Pago</label>
          <button className="btn primario" onClick={lancar} disabled={!novo.descricao.trim() || !novo.valor}>Lançar</button>
        </div>
        {lancs.length > 0 ? (
          <div style={{ overflowX: "auto", marginTop: 12 }}>
            <table className="lista">
              <thead><tr><th>Data</th><th>Descrição</th><th className="ocultar-m">Categoria</th><th className="ocultar-m">Quem pagou</th><th className="num">Valor</th><th>Situação</th><th></th></tr></thead>
              <tbody>
                {lancs.map((l) => (
                  <tr key={l.id}>
                    <td className="mudo">{dataBR(l.data)}</td>
                    <td>{l.descricao}</td>
                    <td className="ocultar-m mudo">{l.categoria}</td>
                    <td className="ocultar-m mudo">{l.socio || "Empresa"}</td>
                    <td className={`num ${l.tipo === "despesa" ? "neg" : "pos"}`}>{l.tipo === "despesa" ? "− " : "+ "}{brl(l.valor)}</td>
                    <td><button className={`selo ${l.pago ? "aprovada" : "enviada"}`} onClick={() => alternarPago(l)} title="Clique para alternar">{l.pago ? "Pago" : "A pagar"}</button></td>
                    <td><button className="x" onClick={() => apagar(l.id)} aria-label="Apagar">×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="mudo" style={{ marginTop: 10 }}>Nenhum lançamento ainda. Lance aqui diárias, transporte, alimentação, bobinas…</p>}
      </div>

      <div className="cartao">
        <h2>Resultado e divisão entre sócios</h2>
        <div className="linhas-resultado">
          <div><span>Taxa do site</span><span>{brl(r.taxaOnline)}</span></div>
          <div><span>Taxa da bilheteria</span><span>{brl(r.taxaBilheteria)}</span></div>
          <div><span>Orçamento recebido</span><span>{brl(r.orcamento)}</span></div>
          <div><span>Outras receitas</span><span>{brl(r.outrasReceitas)}</span></div>
          <div className="neg"><span>Despesas</span><span>− {brl(r.despesas)}</span></div>
          <div className="total-l"><span>Lucro do evento</span><span>{brl(r.lucro)}</span></div>
          {divisao(r.lucro, socios).map((s) => (
            <div key={s.nome} className="socio"><span>{s.nome} ({String(s.pct).replace(".", ",")}%)</span><span>{brl(s.valor)}</span></div>
          ))}
          {r.aReceber > 0 && <div className="mudo"><span>Ainda a receber do orçamento</span><span>{brl(r.aReceber)}</span></div>}
          {r.despesasPendentes > 0 && <div className="mudo"><span>Despesas ainda não pagas</span><span>{brl(r.despesasPendentes)}</span></div>}
        </div>
      </div>
    </>
  );
}
