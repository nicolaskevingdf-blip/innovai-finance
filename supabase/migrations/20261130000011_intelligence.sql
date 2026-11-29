-- =====================================================================
-- Innovai Intelligence: Caixa de Entrada, regras inteligentes de categorização,
-- importação de extratos e métricas administrativas de consumo da IA.
-- Aditiva: novas tabelas, colunas opcionais, políticas e funções. Nenhum dado existente é alterado.
--
-- Rollback (nesta ordem):
--   drop function public.admin_intelligence_metrics(int);
--   drop function public.confirm_inbox_item(uuid, uuid, int); drop function public.rule_check_same_workspace() cascade;
--   drop function public.touch_category_rule(uuid);
--   drop policy att_del_own_pending on public.attachments;
--   drop policy docs_delete_own_pending on storage.objects;
--   alter table public.attachments drop column inbox_item_id;
--   alter table public.transactions drop column external_id;
--   drop table public.category_rules; drop table public.inbox_items;
-- =====================================================================

-- ---------- 1) Caixa de Entrada ----------
-- Um item recebido NÃO é um lançamento. O lançamento só existe depois da confirmação do usuário
-- (transaction_id preenchido por confirm_inbox_item).
create table if not exists public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('document', 'text', 'voice', 'statement')),
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'confirmed', 'discarded', 'error')),
  -- texto digitado/transcrito (o original, preservado)
  input_text text check (input_text is null or char_length(input_text) <= 500),
  -- classificação: expense | income | payment | transfer | existing | none
  classification text check (classification is null or classification in ('expense', 'income', 'payment', 'transfer', 'existing', 'none')),
  title text check (title is null or char_length(title) <= 140),
  amount numeric(14,2),
  occurred_on date,
  confidence text check (confidence is null or confidence in ('high', 'medium', 'low')),
  engine text check (engine is null or engine in ('local', 'claude', 'parser', 'cache')),
  -- sugestão completa (estabelecimento, itens, categoria, conta, motivo) e, para extratos, as linhas
  suggestion jsonb,
  error text check (error is null or char_length(error) <= 200),
  transaction_id uuid references public.transactions(id) on delete set null,
  confirmed_count int,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  confirmed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists inbox_items_ws_idx on public.inbox_items (workspace_id, status, received_at desc);
create index if not exists inbox_items_tx_idx on public.inbox_items (transaction_id) where transaction_id is not null;

alter table public.inbox_items enable row level security;
-- Quem enviou vê o próprio item; papéis financeiros (owner/admin/manager/finance) veem os do ambiente.
create policy inbox_read on public.inbox_items for select
  using (public.is_member(workspace_id) and (created_by = auth.uid() or public.can_write(workspace_id)));
create policy inbox_ins on public.inbox_items for insert
  with check (public.can_operate(workspace_id) and created_by = auth.uid());
-- Atualização (processamento, descarte) — confirmação só pela função confirm_inbox_item
create policy inbox_upd on public.inbox_items for update
  using (public.can_operate(workspace_id) and (created_by = auth.uid() or public.can_write(workspace_id)))
  with check (public.can_operate(workspace_id) and (created_by = auth.uid() or public.can_write(workspace_id)) and status <> 'confirmed');
create policy inbox_del on public.inbox_items for delete
  using (public.can_operate(workspace_id) and (created_by = auth.uid() or public.can_write(workspace_id)) and status <> 'confirmed');

drop trigger if exists no_ws_move on public.inbox_items;
create trigger no_ws_move before update on public.inbox_items for each row execute function public.prevent_workspace_move();

-- Documento do item (o original fica guardado; vincula ao lançamento na confirmação)
alter table public.attachments
  add column if not exists inbox_item_id uuid references public.inbox_items(id) on delete set null;
create index if not exists attachments_inbox_idx on public.attachments (inbox_item_id) where inbox_item_id is not null;

-- Quem enviou pode descartar o próprio documento ainda não vinculado (inclusive o perfil "funcionário")
create policy att_del_own_pending on public.attachments for delete
  using (transaction_id is null and uploaded_by = auth.uid() and public.can_operate(workspace_id));
create policy docs_delete_own_pending on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and owner = auth.uid() and public.can_operate(((storage.foldername(name))[1])::uuid)
         and not exists (select 1 from public.attachments a where a.path = name and a.transaction_id is not null));

-- ---------- 2) Regras inteligentes de categorização ----------
-- Por ambiente: regras de uma empresa nunca valem para outra, nem para o ambiente pessoal.
-- Só existem por decisão do usuário (aceitar a sugestão ou criar manualmente).
create table if not exists public.category_rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  match_field text not null check (match_field in ('merchant', 'cnpj', 'contains')),
  pattern text not null check (char_length(pattern) between 2 and 80),
  label text check (label is null or char_length(label) <= 80),
  tx_type text not null default 'expense' check (tx_type in ('income', 'expense')),
  category_id uuid not null references public.categories(id) on delete cascade,
  active boolean not null default true,
  origin text not null default 'manual' check (origin in ('manual', 'correction')),
  hits int not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, match_field, pattern, tx_type)
);
create index if not exists category_rules_ws_idx on public.category_rules (workspace_id, active);

alter table public.category_rules enable row level security;
create policy rules_read on public.category_rules for select using (public.is_member(workspace_id));
create policy rules_ins on public.category_rules for insert with check (public.can_write(workspace_id) and created_by = auth.uid());
create policy rules_upd on public.category_rules for update using (public.can_write(workspace_id)) with check (public.can_write(workspace_id));
create policy rules_del on public.category_rules for delete using (public.can_write(workspace_id));

drop trigger if exists no_ws_move on public.category_rules;
create trigger no_ws_move before update on public.category_rules for each row execute function public.prevent_workspace_move();

-- Categoria da regra deve ser do mesmo ambiente
create or replace function public.rule_check_same_workspace()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from categories where id = new.category_id and workspace_id = new.workspace_id) then
    raise exception 'Categoria não pertence ao ambiente';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.rule_check_same_workspace() from public, anon, authenticated;
drop trigger if exists rule_ws on public.category_rules;
create trigger rule_ws before insert or update on public.category_rules for each row execute function public.rule_check_same_workspace();

-- Histórico (somente acréscimo) das regras: criar, alterar e excluir aparecem no histórico do ambiente
drop trigger if exists audit on public.category_rules;
create trigger audit after insert or update of pattern, category_id, active, tx_type, match_field or delete on public.category_rules
  for each row execute function public.audit_trigger();

-- Contagem de uso (sem expor escrita direta para quem só opera)
create or replace function public.touch_category_rule(p_rule uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update category_rules set hits = hits + 1, last_used_at = now()
  where id = p_rule and public.can_operate(workspace_id);
end $$;
revoke execute on function public.touch_category_rule(uuid) from public, anon;
grant execute on function public.touch_category_rule(uuid) to authenticated;

-- ---------- 3) Importação de extratos ----------
-- Identificador da linha no banco (FITID do OFX ou impressão digital da linha do CSV): evita importar duas vezes.
alter table public.transactions add column if not exists external_id text check (external_id is null or char_length(external_id) <= 120);
create index if not exists transactions_external_idx on public.transactions (workspace_id, account_id, external_id) where external_id is not null;

-- ---------- 4) Confirmação segura do item da caixa de entrada ----------
-- Marca o item como confirmado e vincula seus documentos ao lançamento. Exige: mesmo ambiente,
-- quem chama pode ver o item, o lançamento existe e o item ainda não foi confirmado.
create or replace function public.confirm_inbox_item(p_item uuid, p_tx uuid, p_count int default 1)
returns boolean language plpgsql security definer set search_path = public as $$
declare it inbox_items; ws uuid;
begin
  select * into it from inbox_items where id = p_item;
  if it.id is null then return false; end if;
  if not public.can_operate(it.workspace_id) or not (it.created_by = auth.uid() or public.can_write(it.workspace_id)) then
    raise exception 'Sem permissão';
  end if;
  if it.status = 'confirmed' then return false; end if;
  if p_tx is not null then
    select workspace_id into ws from transactions where id = p_tx;
    if ws is distinct from it.workspace_id then raise exception 'Lançamento de outro ambiente'; end if;
    update attachments set transaction_id = p_tx
    where inbox_item_id = it.id and workspace_id = it.workspace_id and transaction_id is null;
  end if;
  update inbox_items i set status = 'confirmed', transaction_id = p_tx, confirmed_count = greatest(coalesce(p_count, 1), 0),
    confirmed_at = now(), updated_at = now(),
    -- a lista passa a mostrar o que foi efetivamente lançado (descrição, valor e data confirmados)
    title = coalesce(t.description, i.title), amount = coalesce(t.amount, i.amount), occurred_on = coalesce(t.date, i.occurred_on),
    classification = case when t.type = 'income' then 'income' when t.type = 'transfer' then 'transfer'
                          when t.type = 'expense' and i.classification in ('income', 'transfer', 'none') then 'expense' else i.classification end
  from (select null::int as x) _ left join transactions t on t.id = p_tx
  where i.id = it.id;
  return true;
end $$;
revoke execute on function public.confirm_inbox_item(uuid, uuid, int) from public, anon;
grant execute on function public.confirm_inbox_item(uuid, uuid, int) to authenticated;

-- ---------- 5) Métricas administrativas (somente contagens, nenhum conteúdo) ----------
create or replace function public.admin_intelligence_metrics(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since date := (now() at time zone 'America/Sao_Paulo')::date - greatest(least(p_days, 365), 1);
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'days', p_days,
    'ai', (select jsonb_build_object('requests', coalesce(sum(requests), 0), 'input_tokens', coalesce(sum(input_tokens), 0),
             'output_tokens', coalesce(sum(output_tokens), 0), 'users', count(distinct user_id),
             'max_user_day', coalesce(max(requests), 0)) from ai_usage where day > since),
    'ai_by_day', (select coalesce(jsonb_agg(x order by x->>'day'), '[]') from (
             select jsonb_build_object('day', day, 'requests', sum(requests), 'input_tokens', sum(input_tokens), 'output_tokens', sum(output_tokens), 'users', count(*)) x
             from ai_usage where day > since group by day) d),
    'inbox', (select coalesce(jsonb_object_agg(k, n), '{}') from (
             select kind || ':' || status as k, count(*) as n from inbox_items where received_at > since group by 1) s),
    'inbox_engine', (select coalesce(jsonb_object_agg(coalesce(engine, 'nenhum'), n), '{}') from (
             select engine, count(*) n from inbox_items where received_at > since group by 1) s),
    'rules', (select jsonb_build_object('active', count(*) filter (where active), 'total', count(*), 'from_corrections', count(*) filter (where origin = 'correction'), 'hits', coalesce(sum(hits), 0)) from category_rules)
  );
end $$;
revoke execute on function public.admin_intelligence_metrics(int) from public, anon;
grant execute on function public.admin_intelligence_metrics(int) to authenticated;
