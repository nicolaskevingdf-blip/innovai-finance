#!/usr/bin/env bash
# Recria a conta de demonstração no Supabase LOCAL e refaz todas as capturas do app.
# Pré-requisitos: npx supabase start; app em :3000 com ANTHROPIC_BASE_URL apontando para tools/demo-ai.mjs.
set -euo pipefail
cd "$(dirname "$0")/../../../.."           # raiz do repositório
npx supabase db reset >/dev/null
set -a; . ./.env.local; set +a
node marketing/tutorial/project/tools/seed-demo.mjs | tail -1
cd marketing/tutorial/project
rm -rf public/shots/acesso public/shots/painel public/shots/mov public/shots/rec public/shots/org public/shots/plan public/shots/rel public/shots/cfg public/shots/ia public/shots/nota public/shots/emp public/shots/layout.json
for s in cap-site cap-01-acesso cap-02-movimentacoes cap-03-recursos cap-04-inteligencia cap-05-empresa cap-06-contas-mes; do echo "== $s"; node tools/$s.mjs; done
