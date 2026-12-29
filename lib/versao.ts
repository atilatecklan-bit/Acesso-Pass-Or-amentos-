/**
 * Histórico de versões. A cada atualização, adicione um item NO TOPO
 * com o número da versão e o que mudou. É isso que aparece para a equipe.
 */
export const NOVIDADES: { versao: string; data: string; itens: string[] }[] = [
  {
    versao: "2.7.0",
    data: "2026-12-29",
    itens: [
      "Repasses: toda venda ou crédito novo entra como “aguardando conferência do financeiro” e só fica disponível para o produtor depois de liberado",
      "Botão Liberar em cada lançamento e Liberar tudo, com registro de quem liberou e quando",
      "O produtor vê o valor “em conferência pela Acesso Pass” separado do que já pode pedir",
    ],
  },
  { versao: "2.6.2", data: "2026-12-28", itens: ["Repasses: um pedido pode ser pago em partes, por contas diferentes (ex.: Sicoob + Asaas), cada parte com valor, data, ID do Pix e vários comprovantes"] },
  { versao: "2.6.1", data: "2026-12-26", itens: ["Extrato do produtor mais simples: vendas do site numa linha só, correções e estornos escondidos, nome fácil e uma explicação em cada linha", "Mostra a reserva de segurança liberada", "Vendas do cartão não somam mais a correção automática do painel (não infla vendas e descontos)"] },
  { versao: "2.6.0", data: "2026-12-22", itens: ["Repasses: as vendas do evento vêm sozinhas do PDV/site (acessopass.com.br) toda vez que a conta é aberta — sem digitar no Financeiro do evento", "Pedidos reembolsados ou cancelados já não contam nas vendas do site; o botão de sincronizar avisa se a leitura falhar e não lança nada"] },
  { versao: "2.5.4", data: "2026-12-22", itens: ["Repasses: o valor é aceito de qualquer jeito que for digitado (4287,99 · 4.287,99 · 4,287,99 · 4287.99)"] },
  { versao: "2.5.3", data: "2026-12-22", itens: ["Extrato em PDF mais limpo: colunas espaçadas, título curto em cada lançamento e observações do acordo", "Novo tipo de lançamento: taxa da máquina de cartão", "Extrato de repasse em PDF mostra só os lançamentos que valem (correções estornadas ficam de fora) e explica como se chega no valor"] },
  { versao: "2.5.2", data: "2026-12-22", itens: ["Repasses: lançamento estornado deixa de contar nas vendas e na reserva (o estorno anula o original em vez de aparecer como desconto)"] },
  { versao: "2.5.1", data: "2026-12-11", itens: ["Link do produtor explica o valor: pago pelos compradores − taxa de 10% = suas vendas; cobranças em aberto aparecem à parte e não entram no saldo", "Financeiro do evento ganhou o campo “Em aberto, não pago”"] },
  { versao: "2.5.0", data: "2026-12-11", itens: ["Repasses: o próprio produtor cadastra a chave Pix pelo link, confirmando com o PIN e só no CPF/CNPJ dele", "A equipe recebe aviso no aparelho e no WhatsApp quando o produtor cadastra ou remove uma chave"] },
  { versao: "2.4.1", data: "2026-12-10", itens: ["Repasses mostram a data e a hora em que as vendas foram atualizadas", "Aviso em vermelho no painel quando as vendas de um evento estão com mais de 24 horas"] },
  { versao: "2.4.0", data: "2026-12-10", itens: ["Aviso de novo pedido de repasse no celular (notificação do app, como a de Pix)", "Mensagem automática no WhatsApp do financeiro via Z-API ou Evolution API (Configurações → Avisos)"] },
  { versao: "2.3.1", data: "2026-12-10", itens: ["Repasses: as vendas e os reembolsos do Financeiro do evento entram sozinhos no extrato ao abrir a conta (painel e link do produtor)"] },
  {
    versao: "2.3.0",
    data: "2026-12-10",
    itens: [
      "Nova aba Repasses: conta corrente de cada evento com extrato, saldo e quanto está disponível",
      "Reservas automáticas: orçamento ainda não descontado e reserva de segurança (% das vendas) para reembolsos e chargebacks, liberada X dias após o evento",
      "Link do produtor com PIN: ele vê saldo, regras e extrato e faz pedidos de repasse ou de pagamento a terceiros (banda, fornecedor, colaborador, boleto), com anexos",
      "Fila de pedidos no painel: aprovar, recusar, marcar como pago com comprovante e avisar o produtor pelo WhatsApp",
      "Quando o produtor deve à Acesso Pass, o link mostra o valor e o Pix para pagamento",
      "Nada se apaga: lançamentos errados são estornados e tudo fica no histórico com data, hora e IP",
    ],
  },
  {
    versao: "2.2.0",
    data: "2026-12-09",
    itens: [
      "Nova aba Contratos: o contrato é gerado a partir do orçamento (cliente, evento, valor aprovado, taxas, repasse e itens no Anexo I)",
      "Cláusulas editáveis em cada contrato e um modelo padrão com os dados da Acesso Pass",
      "Envio do link pelo WhatsApp e assinatura online: o contratante lê no celular, informa nome e CPF/CNPJ e assina com o dedo",
      "Registro de assinaturas no PDF: data e hora, IP, dispositivo e código de integridade (hash) do conteúdo",
      "Histórico de cada contrato: gerado, enviado, aberto pelo link, assinado, reaberto, cancelado",
    ],
  },
  { versao: "2.1.0", data: "2026-12-07", itens: ["Botão “Aprovar orçamento”: marca como Orçamento aprovado e registra quem aprovou, quando, a versão e o valor", "Do orçamento aprovado dá para criar o evento já ligado a ele"] },
  { versao: "2.0.1", data: "2026-12-07", itens: ["Salvar o orçamento não mostra mais o aviso “Sair do site?”"] },
  {
    versao: "2.0.0",
    data: "2026-12-06",
    itens: [
      "Eventos: todos os eventos da Acesso Pass num lugar só, ligados ao orçamento",
      "Checklist de equipamentos por evento (catálogo com regras por catraca, saída e retorno, cópia do ano anterior)",
      "PDF do checklist para a equipe e PDF dos equipamentos usados para o produtor",
      "Financeiro: vendas do site e da bilheteria, % de taxa por evento (festa parceira = 0%), orçamento previsto x recebido, despesas e lucro",
      "Divisão do lucro entre os sócios",
      "Links e programas: sistemas, PDV, leitor de QR e arquivos para baixar, com histórico de versões e download protegido por senha",
    ],
  },
  {
    versao: "1.5.0",
    data: "2026-12-03",
    itens: [
      "Regra de repasse no orçamento: Produtor → Acesso Pass ou Acesso Pass → Produtor",
      "Regras padrão de cada modo editáveis em Configurações",
      "Cronograma de repasses automático (1º repasse X dias após o início das vendas, parcelas do orçamento + taxas do relatório)",
      "PDF “Regras de repasse” com as regras em destaque, para enviar ao produtor pelo WhatsApp",
      "Resumo da regra de repasse em destaque dentro da proposta",
    ],
  },
  {
    versao: "1.4.0",
    data: "2026-12-02",
    itens: [
      "Negociação: desconto ou acréscimo em % ou R$, com botões rápidos (−10%, −5%, +5%, +10%)",
      "“Fechar em”: digite o valor que o cliente aceita e o sistema calcula o ajuste",
      "Opção de embutir o ajuste nos preços dos itens (o PDF mostra só os preços novos)",
      "O histórico de versões anota sozinho a mudança de valor (de R$ X para R$ Y)",
      "Botão Editar direto na lista de orçamentos",
      "Botão WhatsApp: envia a proposta direto para o número do cliente cadastrado no orçamento",
    ],
  },
  {
    versao: "1.3.0",
    data: "2026-11-24",
    itens: [
      "Pedido de acesso: quem entra com o Google aguarda aprovação do administrador",
      "Perfis Administrador e Colaborador",
      "App para celular: instale na tela inicial com o ícone da Acesso Pass",
      "Enviar o PDF direto do celular (WhatsApp, e-mail…) e enviar por link",
      "Aviso de atualização e número da versão no sistema",
    ],
  },
  { versao: "1.2.0", data: "2026-11-24", itens: ["Login com Google"] },
  { versao: "1.1.0", data: "2026-11-23", itens: ["Atualizações de segurança"] },
  {
    versao: "1.0.0",
    data: "2026-11-23",
    itens: ["Sistema online: login, lista de orçamentos, histórico de versões, duplicar e PDF"],
  },
];

export const VERSAO = NOVIDADES[0].versao;
/** Identificador do build (commit). Muda a cada publicação, mesmo sem trocar o número da versão. */
export const BUILD = process.env.NEXT_PUBLIC_BUILD || "local";
