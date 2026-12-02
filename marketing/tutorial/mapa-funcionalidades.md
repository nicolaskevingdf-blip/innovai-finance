# Mapa de funcionalidades — Innovai Finance

Levantado em 02/12/2026 no código do app (versão em produção `b472c1d`) e navegando pela build de produção local com a conta de demonstração fictícia (Ana Souza / Café Aroma).

**Legenda**
- ✅ Confirmada e funcional: usada na gravação.
- 🟡 Funcional parcialmente, ou depende do aparelho.
- ⚪ Não confirmada na gravação.
- 🚧 Em desenvolvimento ou no roadmap.

## Planos
Durante o beta, todos os recursos estão liberados ("Pessoal Premium · Beta — acesso completo", em Configurações). Os limites por plano estão definidos em `src/lib/plans.ts`, mas não bloqueiam nada enquanto durar o beta. Os preços ainda não foram definidos.

## Páginas públicas
| Página | Caminho | O que faz | Status |
|---|---|---|---|
| Site | `/` | Apresentação: pessoal, empresa e Inteligência. Botões "Começar agora", "Criar conta" e "Entrar". | ✅ |
| Criar conta | `/cadastro` | Nome, e-mail, senha e aceite dos termos. | ✅ |
| Entrar | `/entrar` | E-mail e senha, "Esqueci minha senha" e reenvio de confirmação. | ✅ |
| Recuperar senha | `/recuperar-senha` | Envia o link de redefinição por e-mail. | ✅ (não gravado) |
| Termos e Privacidade | `/termos`, `/privacidade` | Textos legais. | ✅ |
| Offline | `/offline` | Tela do app instalado (PWA) quando não há internet. | ✅ (não gravado) |

## Primeiro acesso
| Função | Como acessar | Status |
|---|---|---|
| Assistente de configuração em 4 passos: tipo (pessoal ou empresa), sobre você ou o negócio, renda ou funcionamento, conta principal com saldo e cartão opcional | Aparece automaticamente após o cadastro | ✅ |
| Guia "Vamos preparar sua Innovai", com progresso e próximo passo; pode ser ocultado | Painel inicial | ✅ |
| Ambientes separados (pessoal, empresa) e troca entre eles | Menu do ambiente, no topo da barra lateral | ✅ |
| Novo lançamento a partir de qualquer tela | Botão "Novo lançamento" (computador) ou "+" flutuante (celular) | ✅ |

## Ambiente pessoal
| Área | O que faz | Status |
|---|---|---|
| **Início (painel)** | **Indicadores:** saldo disponível estimado, saldo total, comprometido, saldo previsto, saldo bancário, entradas e saídas do mês e saldo do mês.<br>**Explicação:** cada indicador tem um botão "?".<br>**Blocos:** evolução de 6 meses, próximas contas (15 dias), compromissos por mês, orçamento do mês, metas, cartões, contas e insights. | ✅ |
| **Movimentações** | **Lista:** busca, filtros (período, tipo, situação, categoria, conta, cartão, forma de pagamento e valor), totais e exportação em Excel/CSV.<br>**Novo lançamento:** despesa, receita ou transferência; valor, descrição com sugestão pelo histórico, categoria, conta ou cartão, data, situação (pago/a pagar) e vencimento.<br>**Mais opções:** parcelas, recorrência (semanal, mensal ou anual), forma de pagamento, tags e observações.<br>**Ações no lançamento:** detalhes, editar, pagar/receber, estornar, histórico, anexar documento e excluir (um lançamento, todas as parcelas ou esta e as próximas). | ✅ |
| **Planejamento** | Renda prevista, meta de economia, orçamento por categoria, "planejado x realizado", projeção de gastos (a partir do 5º dia do mês) e alertas em 50, 75 e 90% e ao ultrapassar. | ✅ |
| **Metas** | Metas com prazo, aportes e resgates, progresso, valor necessário por mês e conclusão projetada pelo ritmo real. | ✅ |
| **Contas** | Saldos calculados, nova conta (corrente, poupança, carteira, digital, investimento etc.), extrato por conta, ajuste de saldo e gráfico de evolução. | ✅ |
| **Cartões** | Limite, comprometido, disponível e parcelas futuras; fatura atual com fechamento e vencimento; faturas mês a mês; compromisso dos próximos meses; pagar fatura; ajustar limite; novo cartão. | ✅ |
| **Dívidas** | Empréstimos e financiamentos com parcela, juros, previsão de quitação e registro de pagamento. | ✅ |
| **Categorias** | Categorias e subcategorias de despesas e receitas, gasto dos últimos 3 meses, criar, editar e remover (as que têm histórico são arquivadas). | ✅ |
| **Patrimônio** | Ativos e passivos informados, mais saldos automáticos, patrimônio líquido estimado e evolução. | ✅ |
| **Relatórios** | Períodos (este mês, mês passado, 3 meses, 12 meses, ano atual ou personalizado), comparação com o período anterior, evolução mensal, despesas e receitas por categoria e exportação em Excel/CSV e PDF. | ✅ |
| **Compartilhar** | Convidar pessoas por e-mail com perfis (Administrador, Gerente, Financeiro, Funcionário e Visualizador). | ✅ (convite não enviado na gravação) |
| **Configurações** | Nome do ambiente, alertas de orçamento, saldo mínimo, frequência dos insights, resumo semanal na Inteligência, plano, atividades recentes e zona de perigo (excluir ambiente). | ✅ |
| **Histórico de alterações** | Quem criou, editou ou excluiu cada registro, com os valores anteriores e os novos. É imutável. | ✅ |
| **Minha conta** | Nome, ambientes, adicionar ambiente, exportação de dados (LGPD, JSON) e exclusão de conta. | ✅ |

## Innovai Intelligence
| Função | O que faz | Status |
|---|---|---|
| Fotografar documento, ou enviar imagem/PDF | A IA lê nota, cupom, boleto ou comprovante e prepara o lançamento. Na tela "Revisar e confirmar", o usuário toca em "Lançar" ou em "Ajustar informações". | ✅ (na gravação, a leitura foi simulada localmente com um cupom fictício; veja as limitações) |
| Escrever | Exemplo: "ontem gastei 45 reais de uber". A frase é interpretada (inclusive sem custo, pela interpretação local) e vai para a revisão. | ✅ |
| Falar | Ditado por voz (reconhecimento de fala do navegador). | 🟡 Depende do navegador ou aparelho; não gravado |
| Importar extrato (OFX ou CSV) | Concilia o extrato com o que já foi lançado. | ✅ (não gravado) |
| Caixa de entrada | Itens para revisar, confirmados e descartados. Detecta documentos duplicados. | ✅ |
| Assistente financeiro | Perguntas em linguagem natural. As perguntas comuns ("quanto gastei", "quanto posso gastar", "cartões", "vencimentos", "fluxo de caixa"…) são calculadas pelo sistema, marcadas como "Cálculo do sistema". | ✅ |
| Insights | Alertas de orçamento, gastos acima da média, limite de cartão e ritmo de metas, com origem dos números e próximo passo. | ✅ |
| Regras inteligentes | Aprendem com as correções e sugerem regras a partir dos padrões do histórico. | ✅ |

## Ambiente empresarial
| Área | O que faz | Status |
|---|---|---|
| Início | Resultado estimado do mês, resultado de caixa, faturamento, entradas e saídas, saldo, capital de giro de 30 dias, contas a pagar e a receber e fluxo de 60 dias. | ✅ |
| Financeiro | Vendas e despesas; abas "Todas", "Contas a pagar" e "Contas a receber"; filtros e indicadores de vencidos e próximos 7 e 30 dias. | ✅ |
| Caixa | Faturamento do dia por forma de pagamento (dinheiro, Pix, débito, crédito e aplicativos com prazo de repasse), saldo esperado e fechamento da gaveta com valor contado. | ✅ |
| Fluxo de caixa | Projeção de 7, 30, 60 ou 90 dias, diária, semanal ou mensal, usando apenas os dados cadastrados. | ✅ |
| Clientes e fornecedores | Cadastro com recebido, em aberto e vencido, e histórico. | ✅ |
| Documentos | Notas, boletos e comprovantes em armazenamento privado. | ✅ (vazio na demonstração) |
| Relatórios | Os mesmos do pessoal, mais o "Resultado gerencial (competência)": faturamento, custos, margem de contribuição, despesas fixas etc. É uma estimativa e não substitui a contabilidade. | ✅ |
| Metas, Usuários, Configurações e Inteligência | Iguais ao ambiente pessoal, com perguntas próprias de empresa no assistente. | ✅ |

## Fora do tutorial
- **Innovai Radar** (`/radar`): ferramenta interna de análise de concorrência, só para administradores da plataforma. Não aparece para usuários.
- **Roadmap (🚧), não apresentado como disponível:**
  - sugestão automática de recorrência;
  - "renda comprometida com recorrências";
  - personalização do painel;
  - resumo semanal por e-mail;
  - histórico de conversas do assistente.
