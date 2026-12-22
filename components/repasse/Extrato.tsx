"use client";
import { brl, dataBR } from "@/lib/format";
import { TIPOS_MOV, extrato, natureza, type Movimento } from "@/lib/repasses";

export default function Extrato({ movs, onEstornar }: { movs: Movimento[]; onEstornar?: (m: Movimento) => void }) {
  // Para o produtor, correções estornadas (e os estornos) somem: se anulam e só confundem.
  const anulados = new Set<number>();
  if (!onEstornar) for (const m of movs) if (m.estorno_de && movs.some((o) => o.id === m.estorno_de)) { anulados.add(m.id); anulados.add(m.estorno_de); }
  const linhas = extrato(movs.filter((m) => !anulados.has(m.id))).reverse();
  const estornados = new Set(movs.filter((m) => m.estorno_de).map((m) => m.estorno_de));
  if (!linhas.length) return <p className="mudo">Nenhum lançamento ainda.</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="lista rp-extrato">
        <thead><tr><th className="rp-col-data">Data</th><th>Lançamento</th><th className="num">Valor</th><th className="num">Saldo</th>{onEstornar && <th></th>}</tr></thead>
        <tbody>
          {linhas.map((m) => (
            <tr key={m.id} className={estornados.has(m.id) ? "estornado" : ""}>
              <td className="mudo rp-col-data">{dataBR(m.data)}</td>
              <td>
                <span className="rp-data-m">{dataBR(m.data)}</span>
                <strong>{TIPOS_MOV[m.tipo]?.rotulo ?? m.tipo}</strong>
                {m.descricao && <span className="mudo" style={{ display: "block", fontSize: 12 }}>{m.descricao}</span>}
              </td>
              <td className={`num ${natureza(m) === "credito" ? "pos" : "neg"}`}>{natureza(m) === "credito" ? "+" : "−"} {brl(m.valor)}</td>
              <td className="num"><strong className={m.saldo < 0 ? "neg" : ""}>{brl(m.saldo)}</strong></td>
              {onEstornar && (
                <td>{!m.estorno_de && !m.solicitacao_id && !estornados.has(m.id) && <button className="link-btn" onClick={() => onEstornar(m)}>Estornar</button>}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
