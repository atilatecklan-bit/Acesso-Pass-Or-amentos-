"use client";
import { useState } from "react";
import { brl, rotuloAjuste, totalBase, totalProposta, valorAjuste } from "@/lib/format";
import type { DadosProposta } from "@/lib/types";

const num = (v: string) => {
  const t = String(v).trim();
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : 0;
};
const txt = (n: number) => (n ? String(n).replace(".", ",") : "");

/** Painel para subir ou baixar o valor do orçamento na hora de fechar negócio. */
export default function Negociacao({ d, alterar }: { d: DadosProposta; alterar: (f: (x: DadosProposta) => void) => void }) {
  const base = totalBase(d);
  const final = totalProposta(d);
  const aj = valorAjuste(d);
  const a = d.ajuste;
  const [alvo, setAlvo] = useState("");
  const [valorTxt, setValorTxt] = useState(txt(a?.valor ?? 0));

  function definir(parcial: Partial<NonNullable<DadosProposta["ajuste"]>>) {
    alterar((x) => {
      const atual = x.ajuste ?? { modo: "desconto", tipo: "percentual", valor: 0, rotulo: "" };
      x.ajuste = { ...atual, ...parcial } as NonNullable<DadosProposta["ajuste"]>;
      if (!x.ajuste.valor) x.ajuste = null;
    });
    if (parcial.valor !== undefined) setValorTxt(txt(parcial.valor));
  }

  function rapido(pct: number) {
    definir({ modo: pct < 0 ? "desconto" : "acrescimo", tipo: "percentual", valor: Math.abs(pct) });
  }

  function fecharEm() {
    const v = num(alvo);
    if (!v) return;
    const dif = Math.round((v - base) * 100) / 100;
    if (dif === 0) definir({ valor: 0 });
    else definir({ modo: dif < 0 ? "desconto" : "acrescimo", tipo: "valor", valor: Math.abs(dif) });
    setAlvo("");
  }

  function embutir() {
    const itens = d.secoes.reduce((t, s) => t + s.itens.reduce((u, i) => u + i.qtd * i.periodo * i.unitario, 0), 0);
    if (!itens || !aj) return;
    if (!confirm("Distribuir o ajuste nos preços unitários dos itens? O PDF vai mostrar só os preços novos, sem a linha de desconto/acréscimo.")) return;
    const fator = (itens + aj) / itens;
    alterar((x) => {
      for (const s of x.secoes) for (const i of s.itens) i.unitario = Math.round(i.unitario * fator * 100) / 100;
      x.ajuste = null;
    });
    setValorTxt("");
  }

  const pct = base ? ((final - base) / base) * 100 : 0;

  return (
    <div className="cartao negociacao" id="negociacao">
      <h2>Negociação</h2>
      <div className="neg-linha"><span>Valor dos itens</span><span>{brl(base)}</span></div>

      <div className="neg-rapidos">
        {[-10, -5, 5, 10].map((p) => (
          <button key={p} className={`btn pequeno ${p < 0 ? "menos" : "mais"}`} onClick={() => rapido(p)}>
            {p > 0 ? "+" : "−"}{Math.abs(p)}%
          </button>
        ))}
      </div>

      <div className="neg-ajuste">
        <select value={a?.modo ?? "desconto"} onChange={(e) => definir({ modo: e.target.value as "desconto" | "acrescimo" })}>
          <option value="desconto">Desconto</option>
          <option value="acrescimo">Acréscimo</option>
        </select>
        <input
          inputMode="decimal"
          placeholder="0"
          value={valorTxt}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d.,]/g, "");
            setValorTxt(t);
            alterar((x) => {
              const v = num(t);
              const atual = x.ajuste ?? { modo: "desconto", tipo: "percentual", valor: 0, rotulo: "" };
              x.ajuste = v ? { ...atual, valor: v } : null;
            });
          }}
        />
        <select value={a?.tipo ?? "percentual"} onChange={(e) => definir({ tipo: e.target.value as "percentual" | "valor" })}>
          <option value="percentual">%</option>
          <option value="valor">R$</option>
        </select>
      </div>

      <label className="campo" style={{ marginTop: 10 }}>Fechar em (valor que o cliente aceita)
        <div className="neg-alvo">
          <input inputMode="decimal" placeholder="Ex.: 24000" value={alvo} onChange={(e) => setAlvo(e.target.value.replace(/[^\d.,]/g, ""))} onKeyDown={(e) => e.key === "Enter" && fecharEm()} />
          <button className="btn pequeno" onClick={fecharEm} disabled={!alvo}>Aplicar</button>
        </div>
      </label>

      {aj !== 0 && (
        <>
          <div className={`neg-linha ${aj < 0 ? "menos" : "mais"}`}>
            <span>{rotuloAjuste(d)}</span>
            <span>{aj < 0 ? "− " : "+ "}{brl(Math.abs(aj))}</span>
          </div>
          <label className="campo" style={{ marginTop: 6 }}>Nome no PDF
            <input value={a?.rotulo ?? ""} placeholder={a?.modo === "acrescimo" ? "Acréscimo" : "Desconto comercial"} onChange={(e) => definir({ rotulo: e.target.value })} />
          </label>
        </>
      )}

      <div className="neg-final">
        <span>Valor final</span>
        <strong>{brl(final)}</strong>
        {aj !== 0 && <small className={aj < 0 ? "menos" : "mais"}>{pct > 0 ? "+" : ""}{pct.toFixed(1).replace(".", ",")}% sobre o valor dos itens</small>}
      </div>

      {aj !== 0 && (
        <div className="acoes" style={{ marginTop: 10 }}>
          <button className="btn pequeno" onClick={embutir} title="O cliente vê só os preços novos, sem linha de desconto">Embutir nos preços</button>
          <button className="btn pequeno fantasma" onClick={() => definir({ valor: 0 })}>Tirar ajuste</button>
        </div>
      )}
      <p className="ajuda" style={{ marginTop: 10 }}>
        Ao salvar, a versão anterior fica no histórico. Se a negociação não fechar, é só restaurar.
      </p>
    </div>
  );
}
