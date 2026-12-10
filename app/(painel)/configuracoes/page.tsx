import ConfigForm from "@/components/ConfigForm";
import AtivarNotificacoes from "@/components/AtivarNotificacoes";
import NotificacoesWhats from "@/components/NotificacoesWhats";
import { exigirUsuario } from "@/lib/auth";
import { lerConfig } from "@/lib/repo";

export const metadata = { title: "Configurações" };

export default async function Configuracoes() {
  const u = await exigirUsuario();
  const cfg = await lerConfig();
  return (
    <>
      <div className="topo">
        <div>
          <h1>Configurações</h1>
          <p>Dados da empresa, catálogo de preços e o modelo que todo orçamento novo usa.</p>
        </div>
      </div>
      <div className="cartao acoes" style={{ marginBottom: 16 }}>
        <a className="btn" href="/links">Links e programas</a>
        {u.papel === "admin" && <a className="btn" href="/contratos/modelo">Modelo do contrato</a>}
      </div>
      {u.papel === "admin" && (
        <div className="cartao acoes" style={{ marginBottom: 16 }}>
          <a className="btn" href="/usuarios">Usuários e pedidos de acesso</a>
          <a className="btn" href="/equipamentos">Catálogo de equipamentos</a>
          <a className="btn" href="/financeiro">Financeiro e sócios</a>
          <a className="btn" href="/repasses">Repasses aos produtores</a>
        </div>
      )}
      {u.papel === "admin" && (
        <section className="cartao" id="notificacoes" style={{ marginBottom: 16 }}>
          <h2 className="ct-sec">Avisos de novos pedidos de repasse</h2>
          <h3 className="ct-h">No celular ou computador (como notificação de Pix)</h3>
          <p className="ajuda" style={{ marginBottom: 8 }}>Ative em cada aparelho que deve tocar: o celular do financeiro, o seu, o computador do escritório.</p>
          <AtivarNotificacoes />
          <h3 className="ct-h" style={{ marginTop: 18 }}>No WhatsApp do financeiro (automático)</h3>
          <NotificacoesWhats />
        </section>
      )}
      <ConfigForm inicial={cfg} admin={u.papel === "admin"} />
    </>
  );
}
