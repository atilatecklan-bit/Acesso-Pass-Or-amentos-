"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import FormPedido from "./FormPedido";
import { brl } from "@/lib/format";
import type { ChavePix, Regras } from "@/lib/repasses";

export default function NovoPedidoProdutor(p: { token: string; contaId: number; titulo: string; chaves: ChavePix[]; regras: Regras; disponivel: number; bloqueado: string }) {
  const [aberto, setAberto] = useState(false);
  const [feito, setFeito] = useState<{ numero: number; valor: number; resumo: string } | null>(null);
  const router = useRouter();
  const fone = p.regras.whatsappEquipe.replace(/\D/g, "");
  const n = fone && fone.length <= 11 ? "55" + fone : fone;

  if (feito)
    return (
      <div className="cartao rp-sucesso">
        <div className="rp-ok">✓</div>
        <h3>Pedido nº {feito.numero} enviado</h3>
        <p>{brl(feito.valor)} · {feito.resumo}</p>
        <p className="mudo">A Acesso Pass já recebeu no painel. Você acompanha o andamento aqui mesmo.</p>
        <div className="acoes" style={{ justifyContent: "center" }}>
          {n && (
            <a className="btn whats" target="_blank" rel="noreferrer"
              href={`https://wa.me/${n}?text=${encodeURIComponent(`Olá! Enviei o pedido de repasse nº ${feito.numero} de ${brl(feito.valor)} (${feito.resumo}) do evento ${p.titulo}.`)}`}>
              Avisar no WhatsApp (opcional)
            </a>
          )}
          <button className="btn" onClick={() => setFeito(null)}>Fazer outro pedido</button>
        </div>
      </div>
    );

  if (!aberto)
    return (
      <div className="rp-novo">
        {p.bloqueado ? <div className="aviso">{p.bloqueado}</div> : <button className="btn primario grande" onClick={() => setAberto(true)}>+ Novo pedido de repasse</button>}
      </div>
    );

  return (
    <div className="cartao">
      <h2 className="ct-sec">Novo pedido</h2>
      <FormPedido
        enviarUrl={`/api/publico/repasse/${p.token}/pedidos`}
        uploadUrl={`/api/publico/repasse/${p.token}/upload`}
        pastaUpload={`repasses/${p.contaId}/anexos`}
        chaves={p.chaves}
        regras={p.regras}
        disponivel={p.disponivel}
        onFim={(numero, valor, resumo) => { setFeito({ numero, valor, resumo }); router.refresh(); }}
        onCancelar={() => setAberto(false)}
      />
    </div>
  );
}
