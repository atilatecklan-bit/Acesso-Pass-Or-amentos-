"use client";
import { brl, dataBR } from "@/lib/format";
import { PARA_PRODUTOR, TIPOS_MOV, extrato, extratoProdutor, natureza, type Movimento } from "@/lib/repasses";

export default function Extrato({ movs, onEstornar, onLiberar }: { movs: Movimento[]; onEstornar?: (m: Movimento) => void; onLiberar?: (m: Movimento) => void }) {
  // Para o produtor: extrato limpo (sem correções/estornos, vendas do site numa linha só). A equipe vê tudo.
  const linhas = extrato(onEstornar ? movs : extratoProdutor(movs)).reverse();
  const estornados = new Set(movs.filter((m) => m.estorno_de).map((m) => m.estorno_de));
  if (!linhas.length) return <p className="mudo">Nenhum lançamento ainda.</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      {!onEstornar && (
        <p className="mudo" style={{ fontSize: 13, margin: "0 0 8px" }}>
          <b>Como ler:</b> em <span className="pos">verde (+)</span> é o dinheiro que é seu; em <span className="neg">vermelho (−)</span> é o que saiu (taxas e o que já mandamos para você).
          A última coluna, <b>Saldo</b>, mostra quanto ainda é seu depois de cada linha. A linha de cima é a mais nova.
        </p>
      )}
      <table className="lista rp-extrato">
        <thead><tr><th className="rp-col-data">Data</th><th>Lançamento</th><th className="num">Valor</th><th className="num">Saldo</th>{onEstornar && <th></th>}</tr></thead>
        <tbody>
          {linhas.map((m) => (
            <tr key={m.id} className={estornados.has(m.id) ? "estornado" : ""}>
              <td className="mudo rp-col-data">{dataBR(m.data)}</td>
              <td>
                <span className="rp-data-m">{dataBR(m.data)}</span>
                <strong>{(onEstornar ? TIPOS_MOV[m.tipo]?.rotulo : PARA_PRODUTOR[m.tipo]?.rotulo) ?? m.tipo}</strong>
                {m.liberado === false && natureza(m) === "credito" && !estornados.has(m.id) && (
                  <span className="rp-conferir">{onEstornar ? "⏳ Aguardando conferência do financeiro" : "⏳ Em conferência pela Acesso Pass"}</span>
                )}
                {m.descricao && <span className="mudo" style={{ display: "block", fontSize: 12 }}>{m.descricao}</span>}
                {!onEstornar && PARA_PRODUTOR[m.tipo] && <span className="mudo" style={{ display: "block", fontSize: 11, fontStyle: "italic" }}>{PARA_PRODUTOR[m.tipo].explica}</span>}
              </td>
              <td className={`num ${natureza(m) === "credito" ? "pos" : "neg"}`}>{natureza(m) === "credito" ? "+" : "−"} {brl(m.valor)}</td>
              <td className="num"><strong className={m.saldo < 0 ? "neg" : ""}>{brl(m.saldo)}</strong></td>
              {onEstornar && (
                <td style={{ whiteSpace: "nowrap" }}>
                  {onLiberar && m.liberado === false && natureza(m) === "credito" && !estornados.has(m.id) && <button className="btn pequeno primario" onClick={() => onLiberar(m)}>Liberar</button>}{" "}
                  {!m.estorno_de && !m.solicitacao_id && !estornados.has(m.id) && <button className="link-btn" onClick={() => onEstornar(m)}>Estornar</button>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
