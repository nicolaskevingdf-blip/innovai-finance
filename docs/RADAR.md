# Innovai Radar — inteligência competitiva e leitura de notas fiscais

Pesquisa realizada em **29/11/2026**. Dados completos e fontes: `src/lib/radar/research/pesquisa-2026-11-29.json`
(carregados no Radar pelo botão **Importar pesquisa**). Ausência de informação = **Não confirmado**.

## 1. Relatório de mercado (Etapa 1)

### Concorrentes analisados (18)
| Segmento | Produtos |
|---|---|
| Finanças pessoais — Brasil | Mobills, Organizze, Minhas Economias |
| Finanças pessoais — internacionais | Wallet (BudgetBakers), YNAB, Monarch Money, Copilot Money, Toshl Finance |
| Casais | Honeydue |
| Empresas — Brasil | Conta Azul, Nibo, Granatum |
| Empresas — internacionais | QuickBooks Online, Zoho Books, Wave, Expensify |
| Nicho / IA / documentos | AnotaQi (NFC-e), Porquim IA (WhatsApp) |

### O que o mercado mostra (com evidência)
- **Sincronização bancária é a principal reclamação**: conexões que quebram, transações que somem ou duplicam (Wallet, YNAB, Monarch, Mobills/Open Finance no Reclame Aqui). *Opinião de usuário, várias fontes.*
- **Leitura de recibos por foto já é padrão no segmento empresarial internacional**: QuickBooks (confirmado), Zoho Books (inclusive no plano gratuito, 50/mês), Wave (pago), Expensify (referência). Monarch **anunciou** em dez/2025. No Brasil, só nichos (AnotaQi) anunciam leitura de NFC-e.
- **IA conversacional chegou aos líderes**: Monarch (confirmado), Copilot (beta), QuickBooks (anunciado). YNAB não lista assistente.
- **Categorização que aprende** é o recurso mais elogiado do Copilot.
- **Preço é sensível**: reclamações de reajuste (Conta Azul, renovação 2026) e de preço alto (YNAB US$ 14,99/mês, Monarch).
- **WhatsApp** virou canal de lançamento no Brasil (Porquim IA, assistentes de bancos).

### O que a Innovai já faz melhor (com base no levantamento)
- Pessoal **e** empresarial no mesmo produto, com ambientes separados (concorrentes BR são um ou outro).
- Estornos corretos (conta e fatura), parcelas, contas parciais, histórico imutável de alterações.
- Respostas calculadas sem IA (custo zero, sem invenção) e IA com cota.
- PWA multiplataforma (Copilot é só Apple; vários concorrentes empresariais são só web).

### O que estamos perdendo (lacunas com evidência)
Open Finance (7 concorrentes), foto de nota (5 → **implementado nesta etapa**), app nas lojas, categorização que aprende, conciliação bancária, emissão de NF.

## 2. Oportunidades priorizadas (impacto × esforço)
| # | Oportunidade | Impacto | Esforço | Quadrante | Status |
|---|---|---|---|---|---|
| 1 | Nota fiscal por foto/PDF/QR | 5 | 3 | Fazer primeiro | **Entregue nesta etapa** |
| 2 | Categorização que aprende com correções | 4 | 2 | Fazer primeiro | Planejado |
| 2 | Preço claro, sem reajuste surpresa | 3 | 1 | Avaliar (decisão comercial) | Avaliando |
| 3 | Importação de extrato OFX/CSV | 4 | 2 | Fazer primeiro | Planejado |
| 4 | Assistente pelo WhatsApp | 4 | 4 | Planejar | Avaliando |
| 5 | Finanças a dois com privacidade | 3 | 3 | Avaliar | Ideia |
| 6 | Open Finance | 4 | 5 | Planejar (com cautela) | Avaliando |
| 7 | Conciliação bancária (empresa) | 4 | 3 | Fazer primeiro (depende do item 3) | Ideia |
| 9 | Emissão de NFS-e e boletos | 3 | 5 | Evitar por enquanto | Descartado |
| 10 | App nativo nas lojas | 2 | 4 | Evitar por enquanto | Ideia |

**Diferenciais difíceis de copiar:** NFC-e brasileira com validação da chave de acesso; categoria pelo histórico do próprio usuário; pessoal + empresa no mesmo app; IA que nunca inventa valores (cálculo determinístico + revisão obrigatória).

## 3. Leitura de documentos — análise de arquitetura (Fase 8)
| Alternativa | Qualidade em cupom térmico | Custo por documento* | Prós | Contras |
|---|---|---|---|---|
| OCR tradicional (Tesseract) | Baixa (texto apagado, colunas) | Grátis + servidor próprio | Sem fornecedor | Não estrutura dados; difícil de rodar na Vercel |
| OCR em nuvem (AWS Textract AnalyzeExpense, Google Document AI) | Boa | ~US$ 0,01/página (fontes oficiais) | Campos de recibo prontos | 10–20× mais caro; pior em formatos brasileiros (NFC-e, Pix) |
| **IA com visão (Claude Haiku 5.5)** | Boa, entende contexto brasileiro | **~US$ 0,0005–0,001** (≈ R$ 0,003–0,006) | Extração estruturada, categoria, itens, PDF | Precisa de validação (feita) e chave da API |
| OCR + IA | Boa | soma dos dois | Redundância | Complexidade e custo maiores |
| QR Code NFC-e | Excelente para identificar a nota | Grátis | Chave com dígito verificador → CNPJ, mês, série, número, anti-duplicidade | Valor e itens ficam no portal da SEFAZ de cada estado (sem API pública para o consumidor; páginas diferentes por UF, algumas com captcha) |
| Integração fiscal (XML via Distribuição DF-e) | Perfeita | Certificado digital A1 da empresa | Dados oficiais completos | Só para a empresa destinatária (CNPJ); não vale para pessoa física |

\* Estimativa: imagem de até 2000 px ≈ 2–4 mil tokens de entrada + ~600 de saída, aos preços de tabela do Haiku 5.5 (US$ 0,10 / US$ 0,50 por milhão de tokens). Confira com a consulta de custo em `docs/OPERACAO.md`.

### Arquitetura implementada (econômica e confiável)
1. **Navegador:** comprime a foto (máx. 2000 px, JPEG; converte HEIC no iPhone) e lê o **QR Code** quando o navegador suporta (Chrome/Android).
2. **Servidor:** valida tipo real do arquivo (assinatura), tamanho (4 MB no total, até 4 arquivos), calcula **SHA-256** e procura **duplicatas** (mesmo arquivo, mesma chave de acesso, mesmo valor na mesma data).
3. **Guarda o original** no armazenamento privado do ambiente *antes* da leitura (anexo sem lançamento).
4. **IA com visão** (Haiku 5.5, saída em JSON com esquema fixo, regra “copie só o que está visível”), consumindo a cota diária.
5. **Validação determinística** (`src/lib/fiscal.ts`): valor plausível e conferido com a soma dos itens; data não futura; **CNPJ com dígito verificador** (inclusive alfanumérico); **chave de acesso com DV módulo 11**, que prevalece sobre a leitura da IA; categoria só se existir na lista do usuário.
6. **Categoria:** primeiro o **histórico do usuário** com o mesmo estabelecimento; depois a sugestão da IA.
7. **Revisão obrigatória:** o formulário de lançamento existente é preenchido; campos incertos ficam destacados; nada é salvo sem o usuário tocar em “Salvar”.
8. Ao salvar, o documento é **vinculado** ao lançamento por função segura no banco (só o autor, mesmo ambiente, anexo ainda solto). “Descartar” apaga o arquivo.

### Segurança aplicada
Sem registro automático · sem valores inventados · baixa confiança destacada · original preservado · duplicidade detectada · logs só com contagens · RLS + funções com verificação de permissão · limite de tamanho e tipo · armazenamento privado por ambiente.

**Para ativar a leitura automática em produção:** definir `ANTHROPIC_API_KEY` na Vercel. Sem a chave, o botão continua funcionando: o documento é anexado e o usuário preenche os dados.

## 4. Operação do Radar
- **Acesso:** somente administradores da plataforma (tabela `platform_admins`, sem escrita pela API). Outros usuários recebem 404.
  ```sql
  insert into platform_admins select id from auth.users where email = 'seu-email@exemplo.com';
  ```
- **Nova rodada de pesquisa:** criar `src/lib/radar/research/pesquisa-AAAA-MM-DD.json`, trocar o import em `research/index.ts`, publicar e clicar em **Reimportar pesquisa** (idempotente; não apaga notas nem observações manuais).
- **Notas internas:** sempre manuais, com justificativa, evidência, fonte, data e avaliador; ranking usa a nota mais recente de cada avaliador.
