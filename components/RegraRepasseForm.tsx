"use client";
import { brl } from "@/lib/format";
import { FREQUENCIAS, MODOS, cronograma, destaques } from "@/lib/repasse";
import type { DadosProposta, Frequencia, ModoRepasse, RegraRepasse } from "@/lib/types";

const num = (v: string) => Number(String(v).replace(",", ".")) || 0;

interface Props {
  regra: RegraRepasse;
  onChange: (r: RegraRepasse) => void;
  /** troca de modo: o editor carrega a regra padrão do modo escolhido */
  onModo: (m: ModoRepasse) => void;
  /** dados da proposta, para a prévia (omitido nas Configurações) */
  dados?: DadosProposta;
  semData?: boolean;
}

export default function RegraRepasseForm({ regra: r, onChange, onModo, dados, semData }: Props) {
  const set = (p: Partial<RegraRepasse>) => onChange({ ...r, ...p });
  const pt = r.modo === "produtor_ticketeira";
  const linhas = dados ? cronograma(dados, r) : [];

  return (
    <div className="repasse-form">
      {!semData && <div className="modos">
        {(Object.keys(MODOS) as ModoRepasse[]).map((m) => (
          <button key={m} type="button" className={`modo ${r.modo === m ? "ativo" : ""}`} onClick={() => r.modo !== m && onModo(m)}>
            <strong>{MODOS[m].curto}</strong>
            <span>{MODOS[m].explica}</span>
          </button>
        ))}
      </div>}

      <div className="grade g3" style={{ marginTop: semData ? 0 : 14 }}>
        {!semData && (
          <label className="campo">Início das vendas
            <input type="date" value={r.inicioVendas} onChange={(e) => set({ inicioVendas: e.target.value })} />
          </label>
        )}
        <label className="campo">1º repasse (dias após o início das vendas)
          <input type="number" min={0} value={r.primeiroRepasseDias} onChange={(e) => set({ primeiroRepasseDias: num(e.target.value) })} />
        </label>
        <label className="campo">Frequência depois do 1º
          <select value={r.frequencia} onChange={(e) => set({ frequencia: e.target.value as Frequencia })}>
            {(Object.keys(FREQUENCIAS) as Frequencia[]).map((f) => <option key={f} value={f}>{FREQUENCIAS[f][0].toUpperCase() + FREQUENCIAS[f].slice(1)}</option>)}
          </select>
        </label>
        <label className="campo">{pt ? "Orçamento pago em quantas parcelas" : "Abater o orçamento em quantas parcelas"}
          <input type="number" min={0} max={60} value={r.parcelasOrcamento} onChange={(e) => set({ parcelasOrcamento: num(e.target.value) })} />
          <span className="ajuda">0 = o valor do orçamento não entra no repasse</span>
        </label>
        <label className="campo">{pt ? "Prazo para o produtor pagar (dias após o relatório)" : "Prazo para o produtor conferir (dias)"}
          <input type="number" min={0} value={r.prazoDias} onChange={(e) => set({ prazoDias: num(e.target.value) })} />
        </label>
        <label className="campo">{pt ? "Forma de pagamento à Acesso Pass" : "Forma de repasse ao produtor"}
          <input value={r.formaPagamento} onChange={(e) => set({ formaPagamento: e.target.value })} />
        </label>
        <label className="campo">Multa por atraso (%)
          <input type="number" min={0} step="0.1" value={r.multaAtraso} onChange={(e) => set({ multaAtraso: num(e.target.value) })} />
        </label>
        <label className="campo">Juros por mês (%)
          <input type="number" min={0} step="0.1" value={r.jurosMes} onChange={(e) => set({ jurosMes: num(e.target.value) })} />
        </label>
        <label className="campo check">
          <input type="checkbox" checked={r.incluirTaxasVendas} onChange={(e) => set({ incluirTaxasVendas: e.target.checked })} />
          {pt ? "Incluir as taxas sobre as vendas (relatório de vendas)" : "Descontar as taxas sobre as vendas (relatório de vendas)"}
        </label>
      </div>

      <label className="campo" style={{ marginTop: 14 }}>Outras condições (uma por linha)
        <textarea rows={3} value={r.observacoes.join("\n")} onChange={(e) => set({ observacoes: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} />
      </label>

      {dados && (
        <div className="repasse-previa">
          <div className="rot-previa">Como vai sair no PDF</div>
          {destaques(dados, r).map((x) => (
            <div className="destaque" key={x.titulo}><strong>{x.titulo}</strong><span>{x.texto}</span></div>
          ))}
          {linhas.length > 0 && (
            <div style={{ overflowX: "auto" }}>
            <table className="lista" style={{ marginTop: 8 }}>
              <thead><tr><th>Repasse</th><th>Quando</th><th className="num">{pt ? "Parcela do orçamento" : "Abatimento do orçamento"}</th><th>Taxas das vendas</th></tr></thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.n}><td>{l.n}º</td><td>{l.quando}</td><td className="num">{l.parcela ? brl(l.parcela) : "—"}</td><td>{l.taxas ? "conforme relatório" : "—"}</td></tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
