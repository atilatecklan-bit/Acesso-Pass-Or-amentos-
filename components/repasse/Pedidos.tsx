"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { brl, dataBR, dataHoraBR } from "@/lib/format";
import { SELO_PEDIDO, STATUS_PEDIDO, TIPOS_PIX, type Anexo, type Pedido } from "@/lib/repasses";

const destino = (p: Pedido) =>
  p.beneficiario.forma === "boleto" ? `Boleto ${p.beneficiario.boleto}` : `Pix ${TIPOS_PIX[p.beneficiario.pixTipo] ?? ""} ${p.beneficiario.pix}`;

function Pagar({ p, onFim }: { p: Pedido; onFim: () => void }) {
  const [data, setData] = useState(new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }));
  const [valor, setValor] = useState(String(p.valor));
  const [id, setId] = useState("");
  const [comp, setComp] = useState<Anexo | null>(null);
  const [prog, setProg] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  async function anexar(f?: File) {
    if (!f) return;
    setProg(0);
    try {
      const b = await upload(`repasses/${p.conta_id}/comprovantes/${f.name.replace(/[^\w.\-]+/g, "_")}`, f, { access: "public", handleUploadUrl: "/api/links/upload", onUploadProgress: (x) => setProg(Math.round(x.percentage)) });
      setComp({ nome: f.name, url: b.url, tamanho: f.size });
    } catch {
      setErro("Falha ao enviar o comprovante.");
    } finally {
      setProg(null);
    }
  }
  async function confirmar() {
    setErro("");
    const r = await fetch(`/api/repasses/pedidos/${p.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: "pagar", data, valor: Number(valor.replace(",", ".")), idTransacao: id, comprovante: comp }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErro(j.erro || "Erro.");
    onFim();
  }
  return (
    <div className="rp-pagar">
      <div className="grade g2">
        <label className="campo">Data do pagamento<input type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
        <label className="campo">Valor pago<input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" /></label>
        <label className="campo">ID da transação Pix (E2E) — opcional<input value={id} onChange={(e) => setId(e.target.value)} /></label>
        <div className="campo">Comprovante
          <div className="rp-anexos">
            {comp ? <span className="rp-anexo">📎 {comp.nome} <button className="x" onClick={() => setComp(null)}>×</button></span>
              : prog !== null ? <span className="mudo">Enviando {prog}%…</span>
              : <label className="btn pequeno">Anexar<input type="file" hidden accept="application/pdf,image/*" onChange={(e) => anexar(e.target.files?.[0])} /></label>}
          </div>
        </div>
      </div>
      {erro && <div className="aviso erro">{erro}</div>}
      <button className="btn primario" onClick={confirmar} disabled={prog !== null}>Confirmar pagamento</button>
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
      ped.status === "pago" ? `foi PAGO em ${dataBR(ped.pago?.data ?? "")}${ped.pago?.idTransacao ? ` (ID ${ped.pago.idTransacao})` : ""}` :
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
                        {brl(ped.pago.valor)} em {dataBR(ped.pago.data)}{ped.pago.idTransacao ? ` · ID ${ped.pago.idTransacao}` : ""}
                        {ped.pago.comprovante && <> · <a href={ped.pago.comprovante.url} target="_blank" rel="noreferrer">comprovante</a></>}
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
