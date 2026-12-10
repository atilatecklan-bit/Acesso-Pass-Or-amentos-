"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROTULO_PAPEL, type Usuario } from "@/lib/types";
import { VERSAO } from "@/lib/versao";

const I = {
  lista: <path d="M4 6h16M4 12h16M4 18h10" />,
  novo: <path d="M12 5v14M5 12h14" />,
  config: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.2-1.3L14.4 3h-4l-.4 2.4a7.6 7.6 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.6 7.6 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z" />,
  evento: <path d="M8 3v3m8-3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm4 7 2 2 4-4" />,
  dinheiro: <path d="M12 3v18M17 7.5C17 5.6 14.8 5 12 5s-5 .9-5 3 2.2 2.6 5 3.2 5 1.2 5 3.3-2.2 3-5 3-5-.8-5-2.7" />,
  contrato: <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 0v5h5M9 13h6M9 17l1.5-1.5 1.5 1.5 2.5-2.5" />,
  repasse: <path d="M4 7h13l-3-3M20 17H7l3 3M4 7v4M20 17v-4" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  pessoas: <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a4 4 0 0 0-3-3.9M15.5 4.1a3 3 0 0 1 0 5.8" />,
};
const Icone = ({ d }: { d: React.ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

export default function Lateral({ usuario, pendentes = 0, repasses = 0 }: { usuario: Usuario; pendentes?: number; repasses?: number }) {
  const p = usePathname();
  const ativo = (href: string) =>
    href === "/" ? p === "/" || (p.startsWith("/propostas") && p !== "/propostas/nova") : href === "/eventos" ? p.startsWith("/eventos") || p.startsWith("/equipamentos") : p.startsWith(href);
  const admin = usuario.papel === "admin";
  type L = { href: string; rot: string; curto: string; i: React.ReactNode; badge?: number; m?: boolean };
  const links: L[] = [
    { href: "/", rot: "Orçamentos", curto: "Orçamentos", i: I.lista, m: true },
    { href: "/propostas/nova", rot: "Novo orçamento", curto: "Novo", i: I.novo, m: !admin },
    { href: "/contratos", rot: "Contratos", curto: "Contratos", i: I.contrato, m: true },
    { href: "/eventos", rot: "Eventos e checklist", curto: "Eventos", i: I.evento, m: true },
    ...(admin ? [{ href: "/repasses", rot: "Repasses", curto: "Repasses", i: I.repasse, m: true, badge: repasses }] : []),
    ...(admin ? [{ href: "/financeiro", rot: "Financeiro", curto: "Financeiro", i: I.dinheiro, m: false }] : []),
    { href: "/links", rot: "Links e programas", curto: "Links", i: I.link, m: false },
    { href: "/configuracoes", rot: "Configurações", curto: "Ajustes", i: I.config, m: true, badge: admin ? pendentes : 0 },
    ...(admin ? [{ href: "/usuarios", rot: "Usuários", curto: "Equipe", i: I.pessoas, badge: pendentes }] : []),
  ];

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <>
      <aside className="lateral">
        <Link href="/" className="marca"><img src="/logo-branco.png" alt="Acesso Pass" /></Link>
        <div className="sub">Orçamentos</div>
        <nav>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={ativo(l.href) ? "ativo" : ""}>
              <Icone d={l.i} />
              <span>{l.rot}</span>
              {!!l.badge && l.href !== "/configuracoes" && <span className="contador">{l.badge}</span>}
            </Link>
          ))}
        </nav>
        <div className="rodape">
          <div className="pessoa">
            {usuario.foto ? <img src={usuario.foto} alt="" className="avatar" referrerPolicy="no-referrer" /> : <span className="avatar ini">{usuario.nome.slice(0, 1)}</span>}
            <div>
              <strong>{usuario.nome}</strong>
              {ROTULO_PAPEL[usuario.papel]}
            </div>
          </div>
          <div className="acoes" style={{ marginTop: 10 }}>
            <button className="btn pequeno" onClick={sair}>Sair</button>
            <Link href="/novidades" className="versao">v{VERSAO}</Link>
          </div>
        </div>
      </aside>

      {/* Celular: barra de cima e abas embaixo, como um aplicativo */}
      <header className="topo-m">
        <Link href="/"><img src="/logo-branco.png" alt="Acesso Pass" /></Link>
        <Link href="/novidades" className="versao">v{VERSAO}</Link>
        <button className="btn pequeno" onClick={sair}>Sair</button>
      </header>
      <nav className="abas-m">
        {links.filter((l) => l.m).map((l) => (
          <Link key={l.href} href={l.href} className={ativo(l.href) ? "ativo" : ""}>
            <Icone d={l.i} />
            <span>{l.curto}</span>
            {!!l.badge && <span className="contador">{l.badge}</span>}
          </Link>
        ))}
      </nav>
    </>
  );
}
