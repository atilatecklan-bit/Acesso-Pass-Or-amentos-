import { notFound } from "next/navigation";
import { atualizarDoEvento } from "@/lib/sincronizar-repasse";
import AcessoPin from "@/components/repasse/AcessoPin";
import NovoPedidoProdutor from "@/components/repasse/NovoPedidoProdutor";
import ResumoRepasse from "@/components/repasse/Resumo";
import Extrato from "@/components/repasse/Extrato";
import Pedidos from "@/components/repasse/Pedidos";
import { brl, dataBR } from "@/lib/format";
import { textoRegras } from "@/lib/repasses";
import { acessoLiberado, contaPorToken, idadeHoras, infoVendas, resumoConta, vendasAtualizadasEm } from "@/lib/repo-repasses";
import ComoCalcula from "@/components/repasse/ComoCalcula";
import Atualizado from "@/components/repasse/Atualizado";
import ChavesProdutor from "@/components/repasse/ChavesProdutor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Repasses · Acesso Pass", robots: { index: false, follow: false } };

/** Link do produtor: saldo, regras, extrato e pedidos de repasse. */
export default async function RepasseProdutor({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await contaPorToken(token);
  if (!c) notFound();
  if (!c.tem_pin)
    return <div className="rp-publico"><div className="cartao rp-pin"><img src="/logo.png" alt="Acesso Pass" /><h1>Repasses</h1><p>Este link ainda não foi liberado pela Acesso Pass.</p></div></div>;
  if (!(await acessoLiberado(c.id))) return <div className="rp-publico"><AcessoPin token={token} titulo={c.titulo} /></div>;

  await atualizarDoEvento(c);
  const { resumo, movimentos, pedidos } = await resumoConta(c);
  const atualizado = await vendasAtualizadasEm(c);
  const info = await infoVendas(c);
  const bloqueado = !c.ativo ? "Esta conta foi encerrada. Para qualquer pedido, fale com a Acesso Pass." : resumo.produtorDeve > 0 ? "Não há saldo para novos pedidos." : "";
  return (
    <div className="rp-publico">
      <header className="rp-topo">
        <img src="/logo.png" alt="Acesso Pass" />
        <div>
          <h1>{c.titulo}</h1>
          <p>{c.produtor.nome}{c.data_evento ? ` · evento em ${dataBR(c.data_evento)}` : ""}</p>
        </div>
      </header>

      <ResumoRepasse r={resumo} produtor />
      <Atualizado em={atualizado} horas={idadeHoras(atualizado)} />
      {info && <ComoCalcula i={info} />}

      {resumo.produtorDeve > 0 && c.regras.pixAcessoPass && (
        <div className="cartao rp-deve">
          <strong>Como pagar a Acesso Pass</strong>
          <p>Pix: <b>{c.regras.pixAcessoPass}</b> · valor {brl(resumo.produtorDeve)}. Depois de pagar, envie o comprovante para a equipe.</p>
        </div>
      )}

      <NovoPedidoProdutor token={token} contaId={c.id} titulo={c.titulo} chaves={c.chaves} regras={c.regras} disponivel={resumo.disponivel} bloqueado={bloqueado} />

      <ChavesProdutor token={token} chaves={c.chaves} produtor={{ nome: c.produtor.nome, documento: c.produtor.documento }} />

      <section className="cartao">
        <h2 className="ct-sec">Meus pedidos</h2>
        <Pedidos pedidos={pedidos} modo="produtor" token={token} />
      </section>

      <section className="cartao">
        <div className="ct-status"><h2 className="ct-sec" style={{ margin: 0 }}>Extrato</h2><a className="btn pequeno" href={`/r/${token}/extrato`}>Baixar PDF</a></div>
        <Extrato movs={movimentos} />
      </section>

      <section className="cartao">
        <h2 className="ct-sec">Regras do repasse</h2>
        <ul className="rp-regras">{textoRegras(c.regras, c.data_evento, brl).map((t, i) => <li key={i}>{t}</li>)}</ul>
        {c.regras.observacoes && <p style={{ whiteSpace: "pre-line" }}>{c.regras.observacoes}</p>}
      </section>
      <p className="ajuda" style={{ textAlign: "center" }}>Acesso Pass · todos os pedidos e lançamentos ficam registrados com data, hora e IP.</p>
    </div>
  );
}
