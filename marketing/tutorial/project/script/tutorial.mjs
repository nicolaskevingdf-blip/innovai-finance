// ROTEIRO DO TUTORIAL — fonte única de verdade.
// Cada "beat" = uma frase narrada + o que aparece na tela. A duração de cada beat vem do áudio da narração.
// Campos: text (legenda) · say (pronúncia, opcional) · v (visual)
// Visuais:
//   chapter  {n, t, s}                    cartela de capítulo
//   shot     {s, f, hl, lb, cur, click, z} captura real: s=captura, f=caixa(s) que a câmera enquadra,
//                                          hl=realces em sequência, lb=rótulo, cur=alvo do cursor, z=zoom extra
//   phone    {s, hl, scroll}              captura de celular dentro do aparelho
//   custom   {c, ...}                     cena de motion design (Problem, Brand, Disclaimer, Snap, Scan, Recap, Outro)

export const CHAPTERS = [
  ["Introdução", ""], ["Primeiro acesso", "Crie sua conta e conheça a interface"], ["Painel", "Entenda os seus números"],
  ["Movimentações", "Registre receitas e despesas"], ["Contas e cartões", "Saldos, faturas e contas do mês"], ["Categorias", "Para onde vai o seu dinheiro"],
  ["Planejamento e metas", "Orçamento e objetivos"], ["Inteligência Innovai", "Menos digitação, mais clareza"], ["Nota fiscal por foto", "Da foto ao lançamento"],
  ["Ambiente empresarial", "As finanças do seu negócio"], ["Relatórios e histórico", "Entenda o seu comportamento financeiro"], ["Configurações", "Ajuste a Innovai ao seu jeito"], ["Encerramento", ""],
];

const ch = (n) => ({ k: "chapter", n: String(n).padStart(2, "0"), t: CHAPTERS[n][0], s: CHAPTERS[n][1] });

export const BEATS = [
  // ── 0 · INTRODUÇÃO ─────────────────────────────────────────────
  { ch: 0, id: "intro-problema", text: "Organizar o dinheiro costuma ser assim: contas espalhadas, cartões com parcelas, notas no bolso…", v: { k: "custom", c: "Problem", phase: 0 } },
  { ch: 0, id: "intro-duvida", text: "…e aquela dúvida no fim do mês: quanto eu realmente posso gastar?", v: { k: "custom", c: "Problem", phase: 1 } },
  { ch: 0, id: "intro-marca", text: "A Innovai Finance foi criada para trazer clareza.", v: { k: "custom", c: "Brand" } },
  { ch: 0, id: "intro-proposta", text: "Ela reúne suas finanças pessoais e as da sua empresa, em ambientes separados, com a ajuda da inteligência artificial.", v: { k: "custom", c: "Pillars" } },
  { ch: 0, id: "intro-promessa", text: "Neste tutorial, você vai aprender, passo a passo, a usar cada parte do aplicativo. Vamos começar.", v: { k: "shot", s: "acesso/site", f: null } },

  // ── 1 · PRIMEIRO ACESSO ────────────────────────────────────────
  { ch: 1, id: "c1", text: "", v: ch(1) },
  { ch: 1, id: "acesso-site", text: "Acesse innovaifinance.com.br e toque em Criar conta. Se você já tem cadastro, toque em Entrar.", say: "Acesse inovái fáinens ponto com ponto bê érre, e toque em Criar conta. Se você já tem cadastro, toque em Entrar.", v: { k: "shot", s: "acesso/site", f: null, hl: ["cta", "entrar"], cur: "cta" } },
  { ch: 1, id: "acesso-cadastro", text: "Informe seu nome, seu e-mail e uma senha com pelo menos oito caracteres, com letras e números. Aceite os termos e toque em Criar conta.", v: { k: "shot", s: "acesso/cadastro-preenchido", f: ["nome", "botao"], z: 0.8, hl: ["nome", "email", "senha", "termos"], cur: "botao", click: true } },
  { ch: 1, id: "acesso-tipo", text: "Um assistente rápido prepara tudo. Primeiro, escolha o tipo de ambiente: finanças pessoais ou finanças da empresa.", v: { k: "shot", s: "acesso/onb-1-tipo", f: ["pessoal", "empresa"], hl: ["pessoal", "empresa"], cur: "pessoal" } },
  { ch: 1, id: "acesso-sobre", text: "Depois, conte um pouco sobre você e seus objetivos e, se quiser, informe sua renda. Esses passos são opcionais.", v: { k: "shot", s: "acesso/onb-2-sobre", f: null, z: 1.5, then: "acesso/onb-3-renda", hl2: ["renda"] } },
  { ch: 1, id: "acesso-conta", text: "Por fim, cadastre sua conta principal com o saldo atual. Se quiser, adicione também um cartão de crédito, com limite, fechamento e vencimento.", v: { k: "shot", s: "acesso/onb-4-conta", f: null, hl: ["conta", "saldo", "cartao"], cur: "comecar", click: true } },
  { ch: 1, id: "acesso-guia", text: "Pronto! O guia “Vamos preparar sua Innovai” mostra os próximos passos, como registrar o primeiro lançamento e definir uma meta.", v: { k: "shot", s: "acesso/primeiro-painel", f: "guia", hl: ["guia"] } },
  { ch: 1, id: "acesso-menu", text: "No computador, o menu fica na lateral: em cima, as áreas principais; logo abaixo, os recursos. E o botão Novo lançamento está sempre à mão.", v: { k: "shot", s: "painel/topo", f: "sidebar", z: 0.9, hl: ["menu", "novo"] } },
  { ch: 1, id: "acesso-celular", text: "No celular, as áreas principais ficam na barra inferior, e o botão de mais abre um novo lançamento em qualquer tela.", v: { k: "phone", s: "painel/celular", hl: ["barra", "fab"] } },

  // ── 2 · PAINEL ─────────────────────────────────────────────────
  { ch: 2, id: "c2", text: "", v: ch(2) },
  { ch: 2, id: "painel-intro", text: "Este é o painel. Ele responde, logo de cara, à pergunta mais importante: quanto dinheiro você tem de verdade.", v: { k: "shot", s: "painel/painel", f: ["saldo", "saldoMes"], z: 0.92 } },
  { ch: 2, id: "painel-disponivel", text: "O saldo disponível estimado é o que sobra até o fim do mês: o saldo total, menos as contas pendentes e as faturas que vencem até lá.", v: { k: "shot", s: "painel/painel", f: "saldo", hl: ["saldoValor"], lb: "Saldo disponível estimado" } },
  { ch: 2, id: "painel-explicacao", text: "Ficou em dúvida sobre algum número? Toque no ponto de interrogação e veja a explicação.", v: { k: "shot", s: "painel/explicacao", f: ["saldo", "pop"], hl: ["pop"] } },
  { ch: 2, id: "painel-saldos", text: "Logo abaixo: o saldo total de todas as contas, o valor já comprometido, o saldo previsto para o fim do mês e o saldo bancário.", v: { k: "shot", s: "painel/painel", f: "saldo", hl: ["total", "comprometido", "previsto", "bancario"] } },
  { ch: 2, id: "painel-mes", text: "Entradas e saídas mostram o que movimentou o mês, incluindo as compras no cartão.", v: { k: "shot", s: "painel/painel", f: ["entradas", "saldoMes"], hl: ["entradas", "saidas", "saldoMes"] } },
  { ch: 2, id: "painel-evolucao", text: "O gráfico de evolução compara receitas e despesas dos últimos seis meses.", v: { k: "shot", s: "painel/painel", f: "evolucao", hl: ["evolucao"] } },
  { ch: 2, id: "painel-proximas", text: "Em Próximas contas, você vê o que vence nos próximos quinze dias. E em Compromissos por mês, o que já está assumido para os meses seguintes.", v: { k: "shot", s: "painel/painel", f: "proximas", hl: ["proximas", "compromissos"] } },
  { ch: 2, id: "painel-blocos", text: "Mais abaixo ficam o orçamento do mês, suas metas, os cartões, os saldos de cada conta e os alertas da Inteligência Innovai.", v: { k: "shot", s: "painel/painel", f: ["orcamento", "cartoes"], pan: ["orcamento", "insights"], hl: ["orcamento", "metas", "cartoes", "insights"] } },

  // ── 3 · MOVIMENTAÇÕES ──────────────────────────────────────────
  { ch: 3, id: "c3", text: "", v: ch(3) },
  { ch: 3, id: "mov-novo", text: "Tudo começa pelos lançamentos. Para registrar um gasto, toque em Novo lançamento.", v: { k: "shot", s: "painel/topo", f: "sidebar", z: 0.9, cur: "novo", click: true } },
  { ch: 3, id: "mov-tipo", text: "Escolha o tipo: despesa, receita ou transferência entre contas. Depois, digite o valor.", v: { k: "shot", s: "mov/novo-vazio", f: "sheet", hl: ["tipos", "valor"] } },
  { ch: 3, id: "mov-historico", text: "Na descrição, a Innovai lembra do seu histórico: ao escrever “Farmácia”, ela já sugere a categoria e o cartão que você costuma usar.", v: { k: "shot", s: "mov/novo-preenchido", f: ["descricao", "pagoCom"], hl: ["descricao", "dica", "categoria", "pagoCom"] } },
  { ch: 3, id: "mov-campos", text: "Confira a categoria, de onde saiu o dinheiro e a data. Se a conta ainda vai ser paga, marque “A pagar” e informe o vencimento.", v: { k: "shot", s: "mov/novo-vazio", f: ["categoria", "situacao"], hl: ["categoria", "pagoCom", "data", "situacao"] } },
  { ch: 3, id: "mov-opcoes", text: "Em mais opções, você parcela uma compra, cria uma recorrência mensal e registra a forma de pagamento.", v: { k: "shot", s: "mov/novo-opcoes", f: ["parcelas", "mais"], hl: ["parcelas"] } },
  { ch: 3, id: "mov-salvar", text: "Toque em Salvar lançamento. Pronto: ele já aparece em Movimentações.", v: { k: "shot", s: "mov/novo-preenchido", f: "salvar", z: 0.6, cur: "salvar", click: true, then: "mov/lista-com-novo", hl2: ["linha"] } },
  { ch: 3, id: "mov-receita", text: "Receitas funcionam do mesmo jeito: escolha Receita, informe o valor e a conta em que o dinheiro entrou.", v: { k: "shot", s: "mov/receita", f: ["tipos", "situacao"], hl: ["tipos", "valor", "recebido"] } },
  { ch: 3, id: "mov-detalhe", text: "Para ver os detalhes, toque em qualquer lançamento. Ali você edita, registra um estorno ou exclui.", v: { k: "shot", s: "mov/detalhe", f: "sheet", hl: ["abas"], then: "mov/editar" } },
  { ch: 3, id: "mov-estorno", text: "O estorno devolve o valor como crédito, sem apagar a compra original. E o histórico de alterações guarda cada mudança.", v: { k: "shot", s: "mov/estornar", f: "sheet", then: "mov/historico" } },
  { ch: 3, id: "mov-filtros", text: "Na lista, use a busca e os filtros por período, categoria, conta, cartão ou valor. E, quando precisar, exporte tudo para o Excel.", v: { k: "shot", s: "mov/filtros", f: "filtros", hl: ["filtros"], then: "mov/lista", hl2: ["exportar"] } },

  // ── 4 · CONTAS E CARTÕES ───────────────────────────────────────
  { ch: 4, id: "c4", text: "", v: ch(4) },
  { ch: 4, id: "contas-lista", text: "Em Contas, você acompanha o saldo de cada conta, calculado a partir do saldo inicial e de todas as movimentações.", v: { k: "shot", s: "rec/contas", f: ["total", "lista"], hl: ["total", "lista"] } },
  { ch: 4, id: "contas-nova", text: "Para adicionar uma conta, toque em Nova conta e escolha o tipo: corrente, poupança, carteira e outras.", v: { k: "shot", s: "rec/conta-nova", f: "sheet" } },
  { ch: 4, id: "contas-extrato", text: "Ao abrir uma conta, você vê o extrato e a evolução do saldo.", v: { k: "shot", s: "rec/conta-extrato", f: null } },
  { ch: 4, id: "cartoes-resumo", text: "Em Cartões, cada cartão mostra o limite, quanto já está comprometido, o disponível e as parcelas futuras.", v: { k: "shot", s: "rec/cartoes", f: "resumo", hl: ["limite", "disponivel"] } },
  { ch: 4, id: "cartoes-fatura", text: "A fatura atual informa o fechamento e o vencimento. Logo abaixo, você navega pelas faturas, mês a mês.", v: { k: "shot", s: "rec/cartoes", f: ["fatura", "meses"], hl: ["fatura", "meses"] } },
  { ch: 4, id: "cartoes-compromisso", text: "E o quadro de compromisso mostra quanto das próximas faturas já está assumido com parcelas.", v: { k: "shot", s: "rec/cartoes", f: "compromisso", hl: ["compromisso"] } },
  { ch: 4, id: "cartoes-pagar", text: "No vencimento, toque em Pagar fatura e escolha a conta de onde o dinheiro vai sair.", v: { k: "shot", s: "rec/cartao-pagar", f: "sheet" } },
  { ch: 4, id: "contasmes-visao", text: "Em Contas do mês, você vê tudo o que vence no mês, dia a dia: as contas agendadas e o total de cada fatura de cartão, sem listar as parcelas.", v: { k: "shot", s: "rec/contas-mes", f: "vencimentos", hl: ["conta", "fatura"] } },
  { ch: 4, id: "contasmes-resumo", text: "No topo, aparecem o total do mês, quanto já foi pago e quanto ainda falta pagar. Toque numa conta para pagar ou editar.", v: { k: "shot", s: "rec/contas-mes", f: ["resumo", "conta"], hl: ["resumo", "conta"], cur: "conta" } },
  { ch: 4, id: "contasmes-proximo", text: "E em Próximo mês, você já enxerga quanto vai gastar no mês que vem, com as contas, as parcelas e a fatura prevista.", v: { k: "shot", s: "rec/contas-mes-proximo", f: ["atalhos", "vencimentos"], hl: ["atalhos", "fatura"], cur: "atalhos" } },
  { ch: 4, id: "dividas", text: "Se você tem empréstimos, financiamentos ou bens, use Dívidas e Patrimônio para ver o quadro completo.", v: { k: "shot", s: "rec/dividas", f: ["resumo", "divida"], then: "rec/patrimonio" } },

  // ── 5 · CATEGORIAS ─────────────────────────────────────────────
  { ch: 5, id: "c5", text: "", v: ch(5) },
  { ch: 5, id: "cat-lista", text: "As categorias mostram para onde o seu dinheiro vai. A Innovai já vem com categorias prontas, com subcategorias: em Alimentação, por exemplo, mercado, restaurantes e delivery.", v: { k: "shot", s: "org/categorias", f: null, hl: ["alimentacao"] } },
  { ch: 5, id: "cat-nova", text: "Você pode criar, editar ou remover categorias. As que já têm histórico são arquivadas, para não perder nada.", v: { k: "shot", s: "org/categoria-nova", f: "sheet" } },
  { ch: 5, id: "cat-relatorio", text: "Nos relatórios, elas viram uma visão clara de onde estão os maiores gastos.", v: { k: "shot", s: "rel/relatorios-3m", f: "categorias", hl: ["categorias"] } },

  // ── 6 · PLANEJAMENTO E METAS ───────────────────────────────────
  { ch: 6, id: "c6", text: "", v: ch(6) },
  { ch: 6, id: "plan-editar", text: "Em Planejamento, informe quanto espera ganhar no mês, quanto quer economizar e um limite para cada categoria.", v: { k: "shot", s: "plan/planejamento-editar", f: "sheet" } },
  { ch: 6, id: "plan-ritmo", text: "Durante o mês, a barra de planejado versus realizado mostra o seu ritmo, e cada categoria indica quanto ainda resta.", v: { k: "shot", s: "plan/planejamento", f: ["resumo", "categorias"], hl: ["barra", "categorias"] } },
  { ch: 6, id: "plan-alertas", text: "Quando um limite chega perto do fim, você recebe alertas em cinquenta, setenta e cinco e noventa por cento.", v: { k: "shot", s: "plan/planejamento", f: "moradia", z: 0.7, hl: ["moradia"] } },
  { ch: 6, id: "metas-lista", text: "Em Metas, crie objetivos como uma reserva de emergência ou uma viagem, com valor e prazo.", v: { k: "shot", s: "plan/metas", f: ["reserva", "viagem"], hl: ["reserva", "viagem"] } },
  { ch: 6, id: "metas-aporte", text: "A cada aporte, a Innovai atualiza o progresso e calcula quanto você precisa guardar por mês, e quando vai chegar lá, com base no seu ritmo real.", v: { k: "shot", s: "plan/meta-aporte", f: "sheet", then: "plan/metas", f2: "reserva" } },

  // ── 7 · INTELIGÊNCIA ───────────────────────────────────────────
  { ch: 7, id: "c7", text: "", v: ch(7) },
  { ch: 7, id: "ia-formas", text: "A Inteligência Innovai reduz a digitação. Você pode fotografar um documento, enviar uma imagem ou PDF, escrever, falar ou importar o extrato do banco.", v: { k: "shot", s: "ia/visao-geral", f: "painel", hl: ["foto", "arquivo", "escrever", "falar", "extrato"] } },
  { ch: 7, id: "ia-escrever", text: "Por exemplo: toque em Escrever e digite, do seu jeito: “ontem gastei 45 reais de uber”.", say: "Por exemplo: toque em Escrever e digite, do seu jeito: ontem gastei quarenta e cinco reais de úber.", v: { k: "shot", s: "ia/escrever", f: "campo", z: 0.75, hl: ["campo"], type: "ontem gastei 45 reais de uber" } },
  { ch: 7, id: "ia-revisao", text: "A Innovai entende o valor, a data e a categoria, e prepara o lançamento. Nada entra nas suas finanças sem a sua confirmação.", v: { k: "shot", s: "ia/escrever-revisao", f: ["mensagem", "rapido"], hl: ["rapido"] } },
  { ch: 7, id: "ia-lancar", text: "Está tudo certo? Toque em Lançar.", v: { k: "shot", s: "ia/escrever-revisao", f: "rapido", cur: "lancar", click: true, then: "ia/escrever-confirmado", hl2: ["status"] } },
  { ch: 7, id: "ia-assistente", text: "Na aba Insights fica o assistente financeiro. Pergunte, por exemplo: quanto tenho comprometido nos cartões?", say: "Na aba Insáits fica o assistente financeiro. Pergunte, por exemplo: quanto tenho comprometido nos cartões?", v: { k: "shot", s: "ia/assistente-2", f: "assistente@b" } },
  { ch: 7, id: "ia-calculo", text: "As respostas são calculadas com os seus próprios dados, e você vê de onde vêm os números.", v: { k: "shot", s: "ia/assistente-3", f: "assistente@b" } },
  { ch: 7, id: "ia-insights", text: "Os insights apontam o que merece atenção, como um gasto acima da média ou um orçamento perto do limite, sempre com o próximo passo.", say: "Os insáits apontam o que merece atenção, como um gasto acima da média ou um orçamento perto do limite, sempre com o próximo passo.", v: { k: "shot", s: "ia/insights", f: "primeiro", z: 0.8, hl: ["primeiro"] } },
  { ch: 7, id: "ia-regras", text: "E as regras inteligentes aprendem com você: quando um estabelecimento sempre cai na mesma categoria, a Innovai sugere transformar isso em regra.", v: { k: "shot", s: "ia/regras", f: "padroes", hl: ["padroes"], cur: "criar" } },
  { ch: 7, id: "ia-aviso", text: "Lembre-se: a inteligência artificial ajuda a organizar e a entender seus números, mas não substitui a orientação de um profissional financeiro.", v: { k: "custom", c: "Disclaimer" } },

  // ── 8 · NOTA FISCAL POR FOTO ───────────────────────────────────
  { ch: 8, id: "c8", text: "", v: ch(8) },
  { ch: 8, id: "nota-botao", text: "Para lançar uma nota fiscal, abra a Inteligência e toque em Fotografar documento.", v: { k: "phone", s: "nota/celular-inteligencia", hl: ["foto"] } },
  { ch: 8, id: "nota-foto", text: "Enquadre a nota inteira, com boa luz, e tire a foto.", v: { k: "custom", c: "Snap" } },
  { ch: 8, id: "nota-leitura", text: "Em poucos segundos, a Innovai identifica o estabelecimento, a data, o valor total, a forma de pagamento e até os itens.", v: { k: "custom", c: "Scan" } },
  { ch: 8, id: "nota-revisao", text: "Na tela Revisar e confirmar, confira o resumo. Revise sempre os dados antes de confirmar.", v: { k: "shot", s: "nota/revisao-tela", f: "rapido", hl: ["rapido"], lb: "Confira antes de lançar" } },
  { ch: 8, id: "nota-ajustar", text: "Se algo precisar de ajuste, como a conta ou a categoria, toque em Ajustar informações e corrija.", v: { k: "shot", s: "nota/ajustar", f: ["categoria", "pagoCom"], hl: ["categoria", "pagoCom"] } },
  { ch: 8, id: "nota-confirmar", text: "Depois, é só confirmar. A foto fica guardada junto do lançamento, como comprovante.", v: { k: "shot", s: "nota/confirmado", f: "status", z: 0.7, hl: ["status"] } },

  // ── 9 · EMPRESA ────────────────────────────────────────────────
  { ch: 9, id: "c9", text: "", v: ch(9) },
  { ch: 9, id: "emp-trocar", text: "Se você tem um negócio, crie um ambiente de empresa e alterne pelo seletor no topo do menu. Os dados pessoais e os da empresa nunca se misturam.", v: { k: "shot", s: "emp/trocar", f: "menu", z: 0.7, hl: ["cafe"], cur: "cafe", click: true } },
  { ch: 9, id: "emp-painel", text: "O painel da empresa mostra o resultado estimado do mês, o resultado de caixa, o faturamento e o capital de giro.", v: { k: "shot", s: "emp/painel", f: "resultado", hl: ["resultado"] } },
  { ch: 9, id: "emp-financeiro", text: "Em Financeiro, você registra vendas e despesas e acompanha as contas a pagar e a receber: o que venceu e o que vence nos próximos dias.", v: { k: "shot", s: "emp/pagar", f: null, hl: ["abas"], then: "emp/receber" } },
  { ch: 9, id: "emp-vendas", text: "Em Caixa, registre o faturamento do dia por forma de pagamento: dinheiro, Pix, débito, crédito e aplicativos, cada um com o seu prazo de recebimento.", v: { k: "shot", s: "emp/vendas-dia", f: "sheet" } },
  { ch: 9, id: "emp-fechar", text: "No fim do expediente, informe o valor contado na gaveta e feche o caixa. A Innovai compara com o saldo esperado.", v: { k: "shot", s: "emp/caixa-com-vendas", f: ["resumo", "vendas"], hl: ["vendas"], then: "emp/fechar-caixa", f2: "sheet" } },
  { ch: 9, id: "emp-fluxo", text: "O fluxo de caixa projeta os próximos dias usando apenas o que está cadastrado: saldos e contas a pagar e a receber.", v: { k: "shot", s: "emp/fluxo", f: ["resumo", "grafico"], hl: ["grafico"] } },
  { ch: 9, id: "emp-contatos", text: "Você também cadastra clientes e fornecedores, e acompanha quanto cada um já pagou ou tem em aberto.", v: { k: "shot", s: "emp/contatos", f: "lista", hl: ["lista"] } },
  { ch: 9, id: "emp-assistente", text: "E o assistente responde perguntas do negócio, como: quanto temos para pagar?", v: { k: "shot", s: "emp/assistente-1", f: "assistente@b" } },

  // ── 10 · RELATÓRIOS ────────────────────────────────────────────
  { ch: 10, id: "c10", text: "", v: ch(10) },
  { ch: 10, id: "rel-periodo", text: "Em Relatórios, escolha o período: este mês, o mês passado, três meses, doze meses ou um intervalo personalizado.", v: { k: "shot", s: "rel/relatorios", f: "periodos", z: 0.75, hl: ["periodos"] } },
  { ch: 10, id: "rel-visao", text: "Você vê receitas, despesas e o resultado, comparados com o período anterior, além da evolução mês a mês.", v: { k: "shot", s: "rel/relatorios-3m", f: null, hl: ["periodos"] } },
  { ch: 10, id: "rel-empresa", text: "Na empresa, o resultado gerencial organiza faturamento, custos e despesas: uma estimativa para apoiar as suas decisões.", v: { k: "shot", s: "emp/relatorios", f: "resultado", hl: ["resultado"] } },
  { ch: 10, id: "rel-exportar", text: "Precisa levar os números para outro lugar? Exporte para o Excel ou gere um PDF.", say: "Precisa levar os números para outro lugar? Exporte para o Excel ou gere um pê dê éfe.", v: { k: "shot", s: "rel/relatorios", f: "exportar", z: 0.6, hl: ["exportar"], cur: "exportar" } },

  // ── 11 · CONFIGURAÇÕES ─────────────────────────────────────────
  { ch: 11, id: "c11", text: "", v: ch(11) },
  { ch: 11, id: "cfg-ajustes", text: "Em Configurações, ajuste os alertas de orçamento, defina um saldo mínimo desejado e a frequência dos insights.", say: "Em Configurações, ajuste os alertas de orçamento, defina um saldo mínimo desejado e a frequência dos insáits.", v: { k: "shot", s: "cfg/configuracoes", f: ["alertas", "insights"], hl: ["alertas", "minimo", "insights"] } },
  { ch: 11, id: "cfg-compartilhar", text: "Em Compartilhar, convide outras pessoas para o ambiente, cada uma com o seu perfil: do visualizador ao administrador.", v: { k: "shot", s: "cfg/compartilhar", f: null, hl: ["perfis"], then: "cfg/convidar", f2: "sheet" } },
  { ch: 11, id: "cfg-conta", text: "E em Minha conta, você altera seu nome, gerencia seus ambientes e pode exportar todos os seus dados quando quiser.", v: { k: "shot", s: "cfg/conta", f: ["perfil", "dados"], hl: ["perfil", "ambientes", "dados"] } },

  // ── 12 · ENCERRAMENTO ──────────────────────────────────────────
  { ch: 12, id: "fim-recap", text: "Recapitulando: você aprendeu a criar sua conta, ler o painel, registrar movimentações, acompanhar contas e cartões, planejar, usar a inteligência artificial, cuidar da empresa e gerar relatórios.", v: { k: "custom", c: "Recap" } },
  { ch: 12, id: "fim-cta", text: "Agora você já sabe como utilizar a Innovai Finance para organizar melhor suas finanças. Comece hoje.", v: { k: "custom", c: "Outro" } },
];
