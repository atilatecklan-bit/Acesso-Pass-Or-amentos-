"use client";
import { useState } from "react";
import { APLICA, CATEGORIAS_EQUIP, calcQtd, ordenarItens, textoRegra, type Equipamento, type Regra } from "@/lib/eventos";

export default function EquipamentosAdmin({ inicial, admin }: { inicial: Equipamento[]; admin: boolean }) {
  const [lista, setLista] = useState(inicial);
  const [sim, setSim] = useState(8);
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const muda = (id: string, p: Partial<Equipamento>) => { setLista(lista.map((e) => (e.id === id ? { ...e, ...p } : e))); setSujo(true); };

  async function salvar() {
    const r = await fetch("/api/equipamentos", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lista) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { t: "ok", m: "Catálogo salvo. Eventos novos já usam estas regras." } : { t: "erro", m: j.erro || "Erro ao salvar." });
    if (r.ok) setSujo(false);
  }
  const ordenados = ordenarItens(lista.map((e) => ({ ...e, k: e.id, eqId: e.id, qtd: 0, manual: false })));
  let cat = "";

  return (
    <>
      {msg && <div className={`aviso ${msg.t}`}>{msg.m}</div>}
      <div className="cartao acoes" style={{ justifyContent: "space-between" }}>
        <label className="acoes">Simular com <input type="number" min={0} value={sim} onChange={(e) => setSim(Number(e.target.value) || 0)} style={{ width: 80 }} /> catracas</label>
        {admin && (
          <div className="acoes">
            <button className="btn" onClick={() => { setLista([...lista, { id: "eq" + Date.now().toString(36), nome: "Novo equipamento", categoria: "Outros", unidade: "un", regra: "fixo", fator: 1, aCada: 1, reserva: 0, aplica: "sempre", ativo: true, obs: "" }]); setSujo(true); }}>+ Equipamento</button>
            <button className="btn primario" onClick={salvar} disabled={!sujo}>{sujo ? "Salvar catálogo" : "Salvo"}</button>
          </div>
        )}
      </div>
      <div className="cartao" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table className="lista equip">
            <thead><tr><th>Equipamento</th><th>Categoria</th><th>Regra</th><th className="num">Qtd</th><th>A cada</th><th className="num">Reserva</th><th>Vale para</th><th className="num">p/ {sim}</th><th></th></tr></thead>
            <tbody>
              {ordenados.map((o) => {
                const e = lista.find((x) => x.id === o.k)!;
                const cab = e.categoria !== cat ? (cat = e.categoria) : null;
                return [
                  cab ? <tr className="cat" key={"c" + e.id}><td colSpan={9}>{cab}</td></tr> : null,
                  <tr key={e.id} className={e.ativo === false ? "inativo" : ""}>
                    <td>
                      <input value={e.nome} disabled={!admin} onChange={(x) => muda(e.id, { nome: x.target.value })} />
                      <input className="obs" value={e.obs} disabled={!admin} placeholder="Observação padrão" onChange={(x) => muda(e.id, { obs: x.target.value })} />
                    </td>
                    <td><input list="cats" value={e.categoria} disabled={!admin} onChange={(x) => muda(e.id, { categoria: x.target.value })} /></td>
                    <td>
                      <select value={e.regra} disabled={!admin} onChange={(x) => muda(e.id, { regra: x.target.value as Regra })}>
                        <option value="por_catraca">Por catraca</option><option value="a_cada">A cada N catracas</option><option value="fixo">Fixo por evento</option>
                      </select>
                      <div className="mudo">{textoRegra(e)}</div>
                    </td>
                    <td className="num"><input type="number" step="0.5" min={0} value={e.fator} disabled={!admin} onChange={(x) => muda(e.id, { fator: Number(x.target.value) || 0 })} style={{ width: 70 }} /></td>
                    <td><input type="number" min={1} value={e.aCada} disabled={!admin || e.regra !== "a_cada"} onChange={(x) => muda(e.id, { aCada: Number(x.target.value) || 1 })} style={{ width: 70 }} /></td>
                    <td className="num"><input type="number" min={0} value={e.reserva} disabled={!admin} onChange={(x) => muda(e.id, { reserva: Number(x.target.value) || 0 })} style={{ width: 70 }} /></td>
                    <td>
                      <select value={e.aplica} disabled={!admin} onChange={(x) => muda(e.id, { aplica: x.target.value as Equipamento["aplica"] })}>
                        {Object.entries(APLICA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </td>
                    <td className="num"><strong>{calcQtd(e, sim)}</strong></td>
                    <td>
                      {admin && (
                        <div className="acoes" style={{ flexWrap: "nowrap" }}>
                          <button className="btn pequeno" onClick={() => muda(e.id, { ativo: e.ativo === false })}>{e.ativo === false ? "Ativar" : "Desativar"}</button>
                          <button className="x" onClick={() => { if (confirm(`Excluir “${e.nome}” do catálogo? Eventos já criados não mudam.`)) { setLista(lista.filter((y) => y.id !== e.id)); setSujo(true); } }}>×</button>
                        </div>
                      )}
                    </td>
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </div>
      </div>
      <datalist id="cats">{CATEGORIAS_EQUIP.map((c) => <option key={c} value={c} />)}</datalist>
    </>
  );
}
