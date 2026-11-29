# Innovai Intelligence

Caixa de Entrada Financeira, categorização que aprende, leitura de comprovantes, lançamento por texto e voz,
insights proativos e importação de extratos com conciliação. Tudo evolui o que já existia: **um único fluxo de
lançamento** (`createTransaction`), as mesmas categorias, contas, cartões, permissões, anexos e histórico.

## 1. Diagnóstico da arquitetura (antes desta fase)

| Área | Como funcionava | O que foi reaproveitado |
|---|---|---|
| Leitura de notas | `readDocument` → IA com visão (Haiku 5.5, JSON com esquema) → `normalizeExtraction` valida CNPJ, chave de acesso, data, soma | Mesmo leitor, com esquema ampliado (comprovante Pix, boleto, fatura) |
| Documentos | Storage privado `documents/{workspace}/…`, tabela `attachments` (hash SHA-256, chave fiscal) | Mesmo armazenamento; anexo agora pertence a um item da caixa de entrada até a confirmação |
| Lançamentos | `createTransaction` (parcelas, cartão, recorrência), RLS por papel | Único ponto de criação; recebe `inbox_id` e confirma o item |
| Categorias | Por ambiente, com subcategorias | Regras apontam para as categorias reais do ambiente |
| IA | Cota diária (`consume_ai_quota`), telemetria de tokens, interpretação local antes da IA | Mesma cota e telemetria para documento, texto e voz |
| Isolamento | RLS por `workspace_id` + `prevent_workspace_move` | Novas tabelas seguem o mesmo padrão |
| Histórico | `audit_log` somente acréscimo, com antes/depois | Regras inteligentes também entram no histórico |

**Problemas encontrados e corrigidos nesta fase**
- Documento enviado e abandonado (sem salvar nem descartar) ficava órfão e invisível. Agora fica na caixa de entrada, “Pronto para revisão”.
- O perfil “funcionário” não conseguia descartar o próprio documento (política exigia `can_write`). Nova política permite apagar apenas os próprios anexos ainda não vinculados.
- O interpretador de texto cortava palavras acentuadas na descrição (“cartão” → “cartã”, “serviço” → “serviç”) porque `\b` do JavaScript não reconhece letras acentuadas.
- Após salvar, o temporizador que fecha o formulário podia fechar o próximo formulário aberto logo em seguida.

## 2. Caixa de Entrada (Fase A)

`/w/{ambiente}/inteligencia` (central) e `/inteligencia/caixa` (lista com busca, filtro por tipo e situação).

- Entradas: **fotografar**, **imagem ou PDF** (até 4 arquivos, 4 MB), **escrever**, **falar** (reconhecimento de voz do próprio navegador, sem custo e sem guardar áudio) e **extrato OFX/CSV**.
- Cada item guarda o **original** (arquivo ou texto), o tipo identificado, estabelecimento, valor, data, categoria e conta/cartão sugeridos, confiança, motor usado e datas de recebimento/processamento/confirmação.
- Situações: Aguardando análise · Processando · Pronto para revisão · Confirmado · Descartado · Erro no processamento.
- **Um item não é um lançamento.** O lançamento só existe depois de “Confirmar lançamento”, que passa pelo `createTransaction` e chama a função `confirm_inbox_item` (vincula o documento e marca o item).
- “Descartar” apaga o arquivo original e não afeta nenhum lançamento.

## 3. Categorização que aprende (Fase B)

Ordem de decisão (`src/lib/intelligence/categorize.ts`, funções puras e testadas):
1. **Regra personalizada** do ambiente: CNPJ → estabelecimento igual → descrição contém.
2. **Histórico** do próprio ambiente: categorias já usadas com o mesmo estabelecimento (nome normalizado, sem acentos, números e sufixos como LTDA). Também sugere a conta/cartão usado da última vez.
3. **IA ou palavra-chave**, sempre restrita às categorias existentes no ambiente.

A sugestão mostra o motivo (“Sua regra…”, “Você lançou 3 de 3 compras parecidas em…”, “Sugerido pela IA…”).

**Aprendizado seguro**
- Nenhuma regra é criada automaticamente. Após confirmar, se o usuário **corrigiu** a categoria sugerida (ou repetiu o mesmo padrão do histórico), a Innovai pergunta: “Deseja manter essa preferência?”.
- Não pergunta quando o estabelecimento foi lido com baixa confiança.
- Regras são **por ambiente** (pessoal e cada empresa separados); a categoria da regra precisa ser do mesmo ambiente (validado no banco).
- “Minhas regras inteligentes” (`/inteligencia/regras`): criar, editar, pausar, ativar e excluir; mostra uso e origem. Também lista **padrões do histórico** (≥ 3 lançamentos sempre na mesma categoria) para virar regra com um toque.
- Criar/alterar/excluir regras aparece no **Histórico de alterações**.

## 4. Leitura de documentos e comprovantes (Fase C)

O esquema da IA passou a identificar o que o documento representa:

| Leitura | Resultado na Innovai |
|---|---|
| Nota/cupom/recibo de compra | Despesa |
| Boleto ou fatura a pagar | Conta a pagar (pendente, com vencimento) |
| Recibo de valor recebido | Receita |
| Comprovante Pix/TED enviado pelo titular | Despesa |
| Comprovante Pix/TED recebido pelo titular | Receita |
| Pix/TED entre contas do próprio titular | Transferência (não é receita nem despesa) |
| Comprovante de algo já lançado (mesmo valor ±3 dias) | Sugere **“É este: só anexar”** ao lançamento existente |
| Extrato ou arquivo sem movimentação | Orienta usar a importação de extrato ou descartar |

Quem é o titular é decidido **no servidor**, comparando pagador/recebedor com o nome do perfil e do ambiente; esses nomes não são enviados à IA.

**Duplicidade** (avisa, nunca bloqueia): mesmo arquivo (hash), mesma chave de acesso, mesma nota (CNPJ + número), mesmo valor em até 3 dias. Mensagem: “Encontramos uma movimentação parecida. Deseja conferir antes de continuar?”.

## 5. Texto e voz (Fase D)

`interpretText` (`src/lib/intelligence/interpret.ts`): interpretação local primeiro (grátis), IA só se faltar algo e houver cota; depois detecta **conta, cartão e cliente/fornecedor citados** entre os cadastrados (“no cartão Nubank”, “no dinheiro”, “do cliente João”) sem confundir “no mercado” com a conta “Mercado Pago”; aplica regras e histórico. Se faltar algo essencial, a revisão mostra só o que falta (“Só falta: o valor”).

## 6. Insights proativos (Fase E)

Novos, calculados por funções determinísticas (`src/lib/finance/insights.ts`), cada um com **período e origem dos números** e link para a tela dos dados:
- Previsão de saldo no fim do mês (marcada como **estimativa**, só lançamentos cadastrados).
- Contas que vencem nos próximos 5 dias.
- Mais compras parceladas que no mês anterior.
- Assinaturas recorrentes (mesmo serviço, valor parecido nos 3 últimos meses fechados).

Os já existentes (orçamento, categorias acima da média, despesas crescendo mais que receitas, caixa projetado, metas, cartões, separação PF/PJ) ganharam a explicação de período onde faltava. Insights podem ser dispensados e respeitam a frequência configurada.

## 7. Extratos e conciliação (Fase F)

- Formatos: **OFX** e **CSV** (detecção de separador, cabeçalho, colunas valor ou débito/crédito, datas brasileiras, Windows-1252). Leitura **determinística, sem IA e sem custo**.
- **PDF de extrato não é importado**: o formato muda por banco e a leitura não seria confiável. O usuário é orientado a exportar OFX/CSV.
- Conciliação por linha: **Já existe** (vincular) · **Conta em aberto** (dar baixa, sem duplicar) · **Nova** · **Divergência de data** · **Divergência de valor** · **Possível duplicidade** · **Já importada**.
- Transferências e pagamentos de fatura **nunca** viram receita/despesa por padrão.
- O servidor refaz a conciliação ao confirmar (valores vêm do arquivo guardado, não do navegador). Cada linha importada guarda `external_id` (FITID ou impressão digital): **reenviar o mesmo extrato não duplica nada**.

## 8. Banco de dados (migração `20261130000011_intelligence.sql`)

Somente aditiva (rollback no cabeçalho do arquivo):
- `inbox_items` (RLS: quem enviou vê o próprio; papéis financeiros veem todos do ambiente; confirmação só pela função).
- `category_rules` (RLS por ambiente; escrita para papéis financeiros; categoria do mesmo ambiente; histórico).
- `attachments.inbox_item_id`; `transactions.external_id`.
- Políticas `att_del_own_pending` e `docs_delete_own_pending` (descartar o próprio documento ainda não vinculado).
- Funções: `confirm_inbox_item`, `touch_category_rule`, `admin_intelligence_metrics` (somente contagens; só administrador da plataforma).

## 9. Custos e controle da IA

| Ação | Motor | Custo estimado* |
|---|---|---|
| Texto com valor e tipo claros | Local | R$ 0 |
| Texto ambíguo | Haiku 5.5 (1 chamada) | ≈ R$ 0,001 |
| Foto/PDF de documento | Haiku 5.5 com visão (1 chamada) | ≈ R$ 0,003–0,006 |
| Mesmo arquivo enviado de novo | Reaproveita a leitura anterior | R$ 0 |
| Extrato OFX/CSV | Leitor determinístico | R$ 0 |
| Voz | Reconhecimento do navegador | R$ 0 |
| Categoria por regra/histórico | Local | R$ 0 |

\* Preço de tabela do Haiku 5.5 (US$ 0,10 / US$ 0,50 por milhão de tokens), US$ 1 ≈ R$ 5,80.

- **Limite diário por usuário**: `AI_DAILY_LIMIT` (padrão 30) vale para documento, texto e assistente. Atingido o limite, o documento fica guardado como “Aguardando análise” e pode ser preenchido à mão ou lido depois (“Ler novamente”).
- **Pior caso por usuário**: 30 leituras/dia ≈ R$ 0,18/dia ≈ R$ 5,40/mês. Uso típico (20 notas/mês) ≈ R$ 0,12/mês.
- Logs registram apenas contagens, tipo de documento e motor — nunca valores, nomes, itens ou textos.
- **Métricas administrativas**: `/radar/consumo` (só administrador da plataforma) mostra chamadas, usuários, tokens, custo estimado por dia e por usuário, itens da caixa de entrada por tipo/situação e uso das regras — somente números agregados.

## 10. Testes

- Unitários (`src/lib/intelligence/__tests__`): categorização, regras, oferta de regra, OFX/CSV, conciliação, menções de conta/cartão/cliente, classificação de comprovantes, exemplos reais de texto e novos insights.
- Banco (`supabase/tests/db_rules_test.sql`): item não cria lançamento, confirmação só pela função, vínculo do documento, outro ambiente bloqueado, regras isoladas, histórico, funcionário, outro usuário, métricas só para admin.
- Ponta a ponta (`e2e/run.mjs`, com IA simulada: `E2E_AI=1` + `node e2e/mock-anthropic.mjs`): documento abandonado, boleto, regra aprendida e aplicada, “só anexar”, Pix, falha da IA, arquivo inválido, texto, OFX (existente, nova, baixa, transferência), reimportação sem duplicar, CSV, PDF recusado, isolamento e responsividade de 320 a 430 px.
