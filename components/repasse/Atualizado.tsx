/** Mostra quando os números de vendas foram atualizados; em vermelho se estiverem velhos (só para a equipe). */
export default function Atualizado({ em, horas, equipe }: { em: string | null; horas: number | null; equipe?: boolean }) {
  if (!em) return equipe ? <div className="rp-atual velho">⚠ As vendas deste evento nunca foram atualizadas pelo painel da ticketeira.</div> : null;
  const txt = em.length > 10 ? new Date(em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).replace(",", " às") : em.split("-").reverse().join("/");
  const velho = horas !== null && horas > 24;
  if (!equipe) return <div className="rp-atual">Vendas atualizadas em {txt}</div>;
  return (
    <div className={`rp-atual ${velho ? "velho" : ""}`}>
      {velho ? `⚠ Vendas atualizadas em ${txt} (há mais de ${Math.floor(horas! / 24)} dia${horas! >= 48 ? "s" : ""}). A leitura automática do PDV não está respondendo: não aprove nem pague antes de conferir (chave INTEGRACAO_TOKEN na Vercel ou o Financeiro do evento).` : `Vendas atualizadas em ${txt}`}
    </div>
  );
}
