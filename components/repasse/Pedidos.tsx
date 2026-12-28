"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { brl, dataBR, dataHoraBR } from "@/lib/format";
import { lerValor, partesDoPago, SELO_PEDIDO, STATUS_PEDIDO, TIPOS_PIX, type Anexo, type Pedido } from "@/lib/repasses";

const destino = (p: Pedido) =>
  p.beneficiario.forma === "boleto" ? `Boleto ${p.beneficiario.boleto}` : `Pix ${TIPOS_PIX[p.beneficiario.pixTipo] ?? ""} ${p.beneficiario.pix}`;

const CONTAS = ["Sicoob", "Asaas", "Nubank", "Inter", "Banco do Brasil", "Caixa", "Itaú", "Bradesco", "Santander", "Mercado Pago", "PicPay", "Dinheiro"];
type ParteForm = { conta: string; valor: string; data: string; idTransacao: string; comprovantes: Anexo[] };
const hojeSP = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

function Pagar({ p, onFim }: { p: Pedido; onFim: () => void }) {
  const [partes, setPartes] = useState<ParteForm[]>([{ conta: "", valor: String(p.valor).replace(".", ","), data: hojeSP(), idTransacao: "", comprovantes: [] }]);
  const [subindo, setSubindo] = useState<{ i: number; pct: number } | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const muda = (i: number, n: Partial<ParteForm>) => setPartes(partes.map((x, j) => (j === i ? { ...x, ...n } : x)));
  const total = Math.round(partes.reduce((t, x) => t + lerValor(x.valor), 0) * 100) / 100;
  const falta = Math.round((p.valor - total) * 100) / 100;

  async function anexar(i: number, files: FileList | null) {
    if (!files?.length) return;
    setErro("");
    const novos: Anexo[] = [];
    for (const f of Array.from(files)) {
      setSubindo({ i, pct: 0 });
      try {
        const b = await upload(`repasses/${p.conta_id}/comprovantes/${f.name.replace(/[^\w.\-]+/g, "_")}`, f, {
          access: "public", handleUploadUrl: "/api/links/upload", onUploadProgress: (x) => setSubindo({ i, pct: Math.round(x.percentage) }),
        });
        novos.push({ nome: f.name, url: b.url, tamanho: f.size });
      } catch {
        setErro(`Falha ao enviar ${f.name}.`);
      }
    }
    setPartes((ps) => ps.map((x, j) => (j === i ? { ...x, comprovantes: [...x.comprovantes, ...novos].slice(0, 6) } : x)));
    setSubindo(null);
  }
  function outraConta() {
    setPartes([...partes, { conta: "", valor: falta > 0 ? falta.toFixed(2).replace(".", ",") : "", data: hojeSP(), idTransacao: "", comprovantes: [] }]);
  }
  async function confirmar() {
    setErro("");
    if (partes.some((x) => !(lerValor(x.valor) > 0))) return setErro("Preencha o valor de cada parte.");
    if (Math.abs(falta) > 0.009 && !confirm(`O total pago (${brl(total)}) é diferente do pedido (${brl(p.valor)}). Confirmar mesmo assim?`)) return;
    setEnviando(true);
    const r = await fetch(`/api/repasses/pedidos/${p.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao: "pagar", partes: partes.map((x) => ({ ...x, valor: lerValor(x.valor) })) }),
    });
    const j = await r.json().catch(() => ({}));
    setEnviando(false);
    if (!r.ok) return setErro(j.erro || "Erro.");
    onFim();
  }
  return (
    <div className="rp-pagar">
      {partes.map((x, i) => (
        <div key={i} className="rp-parte">
          <div className="ct-status">
            <strong>{partes.length > 1 ? `Pagamento ${i + 1}` : "Pagamento"}</strong>
            {partes.length > 1 && <button className="x" title="Remover esta parte" onClick={() => setPartes(partes.filter((_, j) => j !== i))}>×</button>}
          </div>
          <div className="grade g2">
            <label className="campo">Saiu de qual conta<input list="contas-repasse" value={x.conta} onChange={(e) => muda(i, { conta: e.target.value })} placeholder="Ex.: Sicoob, Asaas, Nubank" /></label>
            <label className="campo">Valor desta parte<input value={x.valor} onChange={(e) => muda(i, { valor: e.target.value })} inputMode="decimal" /></label>
            <label className="campo">Data<input type="date" value={x.data} onChange={(e) => muda(i, { data: e.target.value })} /></label>
            <label className="campo">ID do Pix (E2E) — opcional<input value={x.idTransacao} onChange={(e) => muda(i, { idTransacao: e.target.value })} /></label>
          </div>
          <div className="campo">Comprovantes (pode anexar mais de um)
            <div className="rp-anexos">
              {x.comprovantes.map((a, k) => (
                <span key={k} className="rp-anexo">📎 {a.nome} <button className="x" onClick={() => muda(i, { comprovantes: x.comprovantes.filter((_, j) => j !== k) })}>×</button></span>
              ))}
              {subindo?.i === i ? <span className="mudo">Enviando {subindo.pct}%…</span> : x.comprovantes.length < 6 && (
                <label className="btn pequeno">+ Anexar<input type="file" hidden multiple accept="application/pdf,image/*" onChange={(e) => { anexar(i, e.target.files); e.target.value = ""; }} /></label>
              )}
            </div>
          </div>
        </div>
      ))}
      <datalist id="contas-repasse">{CONTAS.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="rp-pagar-total">
        <span>Total pago: <strong>{brl(total)}</strong> de {brl(p.valor)}</span>
        {Math.abs(falta) > 0.009 && <span className={falta > 0 ? "neg" : "pos"}>{falta > 0 ? `faltam ${brl(falta)}` : `${brl(-falta)} a mais`}</span>}
      </div>
      {erro && <div className="aviso erro">{erro}</div>}
      <div className="acoes" style={{ marginTop: 8 }}>
        {partes.length < 10 && <button className="btn pequeno" onClick={outraConta}>+ Pagar parte por outra conta</button>}
        <button className="btn primario" onClick={confirmar} disabled={subindo !== null || enviando}>{enviando ? "Salvando…" : "Confirmar pagamento"}</button>
      </div>
    </div>
  );
}

export default function Pedidos(p: {
  pedidos: Pedido[];
  modo: "admin" | "produtor";
  token?: string;
  whatsProdutor?: string;
  titulo?: string;
  mostrarConta?: boolean;
}) {
  const [aberto, setAberto] = useState<number | null>(null);
  const [pagando, setPagando] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const reload = () => window.location.reload();

  async function acao(ped: Pedido, a: string) {
    setErro("");
    let motivo = "";
    if (a === "recusar") {
      motivo = prompt("Motivo da recusa (o produtor vai ver):") ?? "";
      if (!motivo.trim()) return;
    } else if (a === "cancelar" && !confirm(`Cancelar o pedido nº ${ped.numero}?`)) return;
    else if (a === "aprovar" && !confirm(`Aprovar o pedido nº ${ped.numero} de ${brl(ped.valor)}?`)) return;
    const url = p.modo === "produtor" ? `/api/publico/repasse/${p.token}/pedidos/${ped.id}/cancelar` : `/api/repasses/pedidos/${ped.id}`;
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: a, motivo }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErro(j.erro || "Erro.");
    reload();
  }

  function avisar(ped: Pedido) {
    const fone = (p.whatsProdutor ?? "").replace(/\D/g, "");
    const n = fone.length <= 11 ? "55" + fone : fone;
    const st =
      ped.status === "pago" && ped.pago ? `foi PAGO: ${partesDoPago(ped.pago).map((x) => `${brl(x.valor)} em ${dataBR(x.data)}${x.idTransacao ? ` (ID ${x.idTransacao})` : ""}`).join(" + ")}` :
      ped.status === "aprovado" ? "foi APROVADO e será pago no prazo combinado" :
      ped.status === "recusado" ? `foi RECUSADO. Motivo: ${ped.motivo}` : "está em análise";
    const t = `Olá! Seu pedido de repasse nº ${ped.numero} de ${brl(ped.pago?.valor ?? ped.valor)} (${ped.tipo === "saque" ? "repasse ao produtor" : `${ped.categoria} – ${ped.beneficiario.nome}`}) ${st}.\n\nO extrato completo e o comprovante estão no seu link de repasses.`;
    window.open(`https://wa.me/${n}?text=${encodeURIComponent(t)}`, "_blank");
  }

  if (!p.pedidos.length) return <p className="mudo">Nenhum pedido ainda.</p>;
  return (
    <div className="rp-pedidos">
      {erro && <div className="aviso erro">{erro}</div>}
      {p.pedidos.map((ped) => {
        const ab = aberto === ped.id;
        return (
          <div key={ped.id} className={`rp-pedido st-${ped.status}`}>
            <button className="rp-ped-cab" onClick={() => setAberto(ab ? null : ped.id)}>
              <div>
                <strong>Nº {ped.numero} · {brl(ped.valor)}</strong>
                <span className="mudo">
                  {(p.mostrarConta && (ped as any).conta_titulo) ? `${(ped as any).conta_titulo} · ` : ""}
                  {ped.tipo === "saque" ? `Repasse · ${ped.beneficiario.nome}` : `${ped.categoria} · ${ped.beneficiario.nome}`} · {dataHoraBR(ped.criado_em)}
                </span>
                {p.modo === "admin" && ped.alerta && <span className="rp-alerta">⚠ {ped.alerta}</span>}
              </div>
              <span className={`selo ${SELO_PEDIDO[ped.status]}`}>{STATUS_PEDIDO[ped.status]}</span>
            </button>
            {ab && (
              <div className="rp-ped-corpo">
                <dl>
                  <dt>Para</dt><dd>{ped.beneficiario.nome} · {ped.beneficiario.documento}</dd>
                  <dt>{ped.beneficiario.forma === "boleto" ? "Boleto" : "Pix"}</dt>
                  <dd>
                    {destino(ped)}
                    {p.modo === "admin" && <button className="link-btn" style={{ marginLeft: 8 }} onClick={() => navigator.clipboard.writeText(ped.beneficiario.forma === "boleto" ? ped.beneficiario.boleto : ped.beneficiario.pix)}>copiar</button>}
                  </dd>
                  {ped.beneficiario.banco && <><dt>Banco</dt><dd>{ped.beneficiario.banco}</dd></>}
                  {ped.data_desejada && <><dt>Pagar até</dt><dd>{dataBR(ped.data_desejada)}</dd></>}
                  {ped.descricao && <><dt>Descrição</dt><dd>{ped.descricao}</dd></>}
                  {ped.anexos.length > 0 && <><dt>Anexos</dt><dd>{ped.anexos.map((a, i) => <a key={i} href={a.url} target="_blank" rel="noreferrer" className="rp-anexo">📎 {a.nome}</a>)}</dd></>}
                  {ped.motivo && <><dt>Motivo</dt><dd>{ped.motivo}</dd></>}
                  {ped.pago && (
                    <>
                      <dt>Pago</dt>
                      <dd>
                        {partesDoPago(ped.pago).map((x, k, arr) => (
                          <div key={k} className="rp-parte-pago">
                            <strong>{brl(x.valor)}</strong> em {dataBR(x.data)}{x.conta ? ` · conta ${x.conta}` : ""}{x.idTransacao ? ` · ID ${x.idTransacao}` : ""}
                            {arr.length > 1 && <span className="mudo"> (parte {k + 1} de {arr.length})</span>}
                            {x.comprovantes.length > 0 && (
                              <div>{x.comprovantes.map((a, j) => <a key={j} href={a.url} target="_blank" rel="noreferrer" className="rp-anexo">📎 {x.comprovantes.length > 1 ? `comprovante ${j + 1}` : "comprovante"}</a>)}</div>
                            )}
                          </div>
                        ))}
                        {partesDoPago(ped.pago).length > 1 && <div><strong>Total: {brl(ped.pago.valor)}</strong></div>}
                      </dd>
                    </>
                  )}
                  {ped.decisor && p.modo === "admin" && <><dt>Decidido por</dt><dd>{ped.decisor} · {ped.decidido_em ? dataHoraBR(ped.decidido_em) : ""}</dd></>}
                  {ped.origem === "painel" && <><dt>Origem</dt><dd>Lançado pela equipe</dd></>}
                </dl>
                <div className="acoes">
                  {p.modo === "produtor" && ped.status === "pendente" && <button className="btn pequeno perigo" onClick={() => acao(ped, "cancelar")}>Cancelar pedido</button>}
                  {p.modo === "admin" && (
                    <>
                      {ped.status === "pendente" && <button className="btn pequeno primario" onClick={() => acao(ped, "aprovar")}>Aprovar</button>}
                      {(ped.status === "pendente" || ped.status === "aprovado") && <button className="btn pequeno whats" onClick={() => setPagando(pagando === ped.id ? null : ped.id)}>Marcar como pago</button>}
                      {(ped.status === "pendente" || ped.status === "aprovado") && <button className="btn pequeno perigo" onClick={() => acao(ped, "recusar")}>Recusar</button>}
                      {p.whatsProdutor && <button className="btn pequeno" onClick={() => avisar(ped)}>Avisar produtor no WhatsApp</button>}
                    </>
                  )}
                </div>
                {pagando === ped.id && <Pagar p={ped} onFim={reload} />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
