# Auditoria de produto, UX e retenção — 01/12/2026

Método: uso real do app em produção local (build de produção), com um usuário recém-cadastrado e outro com dados,
em tela de celular (375 px) e desktop; perguntas reais ao assistente; leitura do código das telas e das regras.

## 1. Diagnóstico
O núcleo financeiro está sólido: saldos, faturas, parcelas, estornos, conciliação e histórico conferem com os lançamentos
e têm testes. Os problemas encontrados são de **clareza, primeiro uso e respostas do assistente** — exatamente o que
decide se um usuário beta volta no segundo dia.

## 2. Problemas encontrados (com evidência) e prioridade

| # | Prioridade | Problema | Evidência | Situação |
|---|---|---|---|---|
| 1 | **P0** | Assistente respondia errado “Quanto tenho comprometido nos cartões?” (devolvia o saldo das contas) | Teste com dados sintéticos | **Corrigido** |
| 2 | **P1** | Perguntas básicas sem resposta calculada: “Quanto gastei este mês?”, “Quanto entrou?”, “Quanto posso gastar?”, “Quais contas vencem esta semana?” — iam para a IA paga (ou ficavam sem resposta sem IA) | Mesmo teste | **Corrigido** |
| 3 | **P1** | “Como foi meu mês comparado ao anterior?” dizia “não há lançamentos” no início do mês, mesmo com o mês anterior cheio | Mesmo teste | **Corrigido** |
| 4 | **P1** | Na fatura, o estorno aparecia como cobrança (R$ 40,00 sem sinal) | Print da tela Cartões | **Corrigido** (−R$ 40,00 crédito, em verde) |
| 5 | **P1** | Fatura sem data de fechamento e sem visão mês a mês do comprometido | Print da tela Cartões | **Corrigido** (fecha/vence, “compras até…”, tabela de 8 meses) |
| 6 | **P1** | Painel não mostrava compromissos dos próximos meses | Painel | **Corrigido** (“Compromissos por mês”: contas + faturas, vencidos destacados) |
| 7 | **P1** | Usuário novo via uma parede de quadros vazios (orçamento, metas, cartões) | Print do painel novo | **Corrigido** (blocos aparecem após o 1º lançamento; guia orienta) |
| 8 | **P1** | Guia de primeiros passos não podia ser ocultado e não incluía meta nem IA | Código e print | **Corrigido** (“Vamos preparar sua Innovai”, progresso, próximo passo, ocultar) |
| 9 | **P1** | Movimentações vazia dizia “Ajuste os filtros” para quem nunca lançou; botão Exportar cortado no celular | Print | **Corrigido** (estado de primeiro uso com “Adicionar movimentação”; botões quebram linha; Exportar só com dados) |
| 10 | **P1** | Lançamento manual não aproveitava o histórico | Uso | **Corrigido** (descrição completa sozinha; categoria e conta/cartão da última vez, com o motivo) |
| 11 | P2 | Recorrências: sem sugestão “parece repetir todo mês” | Uso | Roadmap |
| 12 | P2 | Sem visão “% da renda comprometida com recorrências” | Uso | Roadmap |
| 13 | P2 | Personalização do painel (ordem/ocultar blocos, período padrão) | Pedido | Roadmap |
| 14 | P2 | Erro de hidratação React intermitente visto 2× em ~10 rodadas E2E; não reproduzido em 90 carregamentos | E2E | Monitorar |
| 15 | P3 | Resumo semanal por e-mail; histórico de conversas do assistente | Retenção | Roadmap |

## 3. Melhorias implementadas
- **Assistente (cálculo determinístico, sem custo e sem invenção):** gasto do período, receitas do período,
  quanto posso gastar (com a conta explicada e marcada como estimativa), comprometido nos cartões (fatura atual com
  fechamento/vencimento, limite disponível, próximas faturas), vencimentos por horizonte (hoje, amanhã, semana, 15, 30 dias),
  comparação mensal com mês anterior inteiro quando é cedo. Sugestões de perguntas atualizadas.
- **Cartões:** fechamento e vencimento visíveis, “compras até dd/mm entram nesta fatura”, estorno como crédito,
  “Compromisso nos próximos meses” (8 faturas, pagamentos descontados, clicável).
- **Painel:** “Compromissos por mês” (4 meses), guia de ativação removível, menos ruído para quem está começando.
- **Movimentações:** estado vazio de primeiro uso; Exportar só quando há dados; ações do topo quebram linha no celular (vale para todas as telas).
- **Lançamento:** autocompletar com descrições recentes; sugestão de categoria e conta/cartão pelo histórico/regras do ambiente.
- Cálculo novo `monthlyCommitments` (puro, testado), reaproveitando `forecastItems` — sem duplicar parcelas.

Nenhuma regra financeira foi alterada; nenhuma mudança no banco.

## 4. Não implementado agora (e por quê)
- Personalização do painel: útil, mas só vale depois de ver o que os beta usam.
- Sugestão automática de recorrência: precisa de critério de detecção validado com dados reais para não sugerir errado.
- Resumo semanal por e-mail: depende de agendamento e de opt-in; melhor após o beta.

## 5. Roadmap
1. (P2) Sugerir recorrência quando o mesmo lançamento aparece 3 meses seguidos — sempre com confirmação.
2. (P2) “Renda comprometida com recorrências” no Planejamento.
3. (P2) Ocultar/reordenar blocos do painel; período padrão dos relatórios.
4. (P3) Resumo semanal opcional (e-mail/notificação) com números calculados.
5. (P3) Histórico de conversas do assistente.

## 6. Segurança, performance e mobile
- Segurança: nenhuma política alterada; as novas ações usam o cliente com RLS e validam o ambiente; sugestões usam só dados do próprio ambiente.
- Performance: uma consulta leve a mais no painel (contagem da caixa de entrada) e o autocompletar carrega 300 descrições sob demanda ao abrir o formulário.
- Mobile: telas verificadas a 375 px por captura e de 320 a 430 px pelo teste automático de rolagem horizontal.
