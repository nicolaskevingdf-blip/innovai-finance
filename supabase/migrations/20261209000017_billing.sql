-- =====================================================================
-- Cobrança (Mercado Pago, pagamento avulso por período: 1 mês ou 1 ano).
-- Aditiva: não altera assinaturas existentes (quem está em 'beta' continua com acesso completo).
-- Novos ambientes passam a nascer com 14 dias de teste ('trialing').
-- Reversão:
--   drop function public.billing_apply_payment(text,text,text,uuid,text,text,numeric,text,text);
--   drop function public.founder_seats_left(); drop function public.workspace_plan(uuid);
--   drop function public.effective_plan_code(uuid);
--   drop trigger if exists plan_limit on public.financial_accounts; drop trigger if exists plan_limit on public.goals;
--   drop function public.enforce_plan_resource_limit();
--   drop table public.billing_payments; drop table private.app_secrets;
--   alter table public.subscriptions drop column billing_cycle, drop column founder;
--   alter table public.plans drop column price_month, drop column price_year, drop column founder_month,
--     drop column founder_year, drop column sellable, drop column tagline;
--   delete from public.plans where code = 'business_free';
--   (e restaurar create_workspace e enforce_member_limit das migrations 001 e 007)
-- =====================================================================

-- ---------- Preços ----------
alter table public.plans
  add column if not exists price_month numeric(10,2),
  add column if not exists price_year numeric(10,2),
  add column if not exists founder_month numeric(10,2),
  add column if not exists founder_year numeric(10,2),
  add column if not exists sellable boolean not null default false,
  add column if not exists tagline text;

update public.plans set price_month = 0, price_year = 0, sellable = true, limits = limits || '{"users":1}',
  tagline = 'Para começar a organizar suas finanças' where code = 'personal_free';
update public.plans set price_month = 14.90, price_year = 129.00, founder_month = 9.90, founder_year = 99.00, sellable = true,
  tagline = 'IA, cartões, relatórios e contas ilimitadas' where code = 'personal_premium';
update public.plans set price_month = 39.90, price_year = 399.00, founder_month = 29.90, founder_year = 299.00, sellable = true,
  tagline = 'Para MEI e autônomos' where code = 'business_starter';
update public.plans set price_month = 79.90, price_year = 799.00, founder_month = 59.90, founder_year = 599.00, sellable = true,
  tagline = 'Para pequenas empresas com equipe' where code = 'business_pro';
update public.plans set sellable = false where code = 'business_advanced';

-- Plano básico (não vendido) para empresas cujo teste ou período pago acabou. Nada é apagado.
insert into public.plans (code, name, audience, features, limits, sort, sellable, price_month, price_year, tagline)
values ('business_free', 'Empresa Básico', 'business', array['transactions','categories','dashboard','payables','receivables','cashflow_basic'],
        '{"users":1}', 0, false, 0, 0, 'Acesso básico sem plano pago')
on conflict (code) do nothing;

alter table public.subscriptions
  add column if not exists billing_cycle text check (billing_cycle is null or billing_cycle in ('month', 'year')),
  add column if not exists founder boolean not null default false;

-- ---------- Plano efetivo ----------
-- beta: acesso do plano contratado. trialing: até trial_ends_at. active/canceled/past_due: até current_period_end + 3 dias de tolerância.
-- Fora disso: plano gratuito do tipo do ambiente.
create or replace function public.effective_plan_code(p_ws uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when s.status = 'beta' then s.plan_code
    when s.status = 'trialing' and s.trial_ends_at > now() then s.plan_code
    when s.status in ('active', 'canceled', 'past_due') and s.current_period_end + interval '3 days' > now() then s.plan_code
    when w.kind = 'business' then 'business_free'
    else 'personal_free' end
  from public.workspaces w left join public.subscriptions s on s.workspace_id = w.id
  where w.id = p_ws
$$;
revoke execute on function public.effective_plan_code(uuid) from public, anon;
grant execute on function public.effective_plan_code(uuid) to authenticated;

-- Situação do plano para a interface (só para membros do ambiente).
create or replace function public.workspace_plan(p_ws uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; eff text;
begin
  if not public.is_member(p_ws) then return null; end if;
  eff := public.effective_plan_code(p_ws);
  select jsonb_build_object(
    'plan_code', eff,
    'paid_plan_code', s.plan_code,
    'status', s.status,
    'trial_ends_at', s.trial_ends_at,
    'current_period_end', s.current_period_end,
    'billing_cycle', s.billing_cycle,
    'founder', coalesce(s.founder, false),
    'expired', s.status is not null and eff <> s.plan_code,
    'features', (select to_jsonb(p.features) from plans p where p.code = eff))
  into r from public.subscriptions s where s.workspace_id = p_ws;
  return r;
end $$;
revoke execute on function public.workspace_plan(uuid) from public, anon;
grant execute on function public.workspace_plan(uuid) to authenticated;

-- ---------- Limites por plano usam o plano efetivo ----------
create or replace function public.enforce_member_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; used int; joining_email text;
begin
  select (p.limits->>'users')::int into lim from plans p where p.code = public.effective_plan_code(new.workspace_id);
  if lim is null then return new; end if;
  if tg_table_name = 'workspace_members' then
    select email into joining_email from auth.users where id = new.user_id;
    -- o dono que cria o ambiente sempre entra
    if not exists (select 1 from workspace_members m where m.workspace_id = new.workspace_id) then return new; end if;
  end if;
  select (select count(*) from workspace_members m where m.workspace_id = new.workspace_id)
       + (select count(*) from workspace_invites i where i.workspace_id = new.workspace_id and i.accepted_at is null
          and i.expires_at > now() and (joining_email is null or lower(i.email) <> lower(joining_email)))
    into used;
  if used >= lim then
    raise exception 'Limite de % usuário(s) do plano atingido', lim using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_member_limit() from public, anon, authenticated;

-- Contas e metas (limits.accounts / limits.goals). Itens arquivados não contam. Só vale para novos cadastros.
create or replace function public.enforce_plan_resource_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; used int; key text := case tg_table_name when 'financial_accounts' then 'accounts' else 'goals' end;
begin
  select (p.limits->>key)::int into lim from plans p where p.code = public.effective_plan_code(new.workspace_id);
  if lim is null then return new; end if;
  execute format('select count(*) from public.%I where workspace_id = $1 and not archived', tg_table_name) into used using new.workspace_id;
  if used >= lim then
    raise exception 'Seu plano permite até % %. Assine o Premium para ter mais.', lim,
      case key when 'accounts' then 'contas' else 'metas' end using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_plan_resource_limit() from public, anon, authenticated;
drop trigger if exists plan_limit on public.financial_accounts;
create trigger plan_limit before insert on public.financial_accounts for each row execute function public.enforce_plan_resource_limit();
drop trigger if exists plan_limit on public.goals;
create trigger plan_limit before insert on public.goals for each row execute function public.enforce_plan_resource_limit();

-- ---------- Novos ambientes: 14 dias de teste ----------
create or replace function public.create_workspace(p_kind workspace_kind, p_name text, p_trade_name text default null, p_segment text default null, p_settings jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare ws uuid; uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'Não autenticado'; end if;
  select count(*) into n from workspace_members where user_id = uid and role = 'owner';
  if n >= 10 then raise exception 'Limite de ambientes atingido'; end if;
  insert into workspaces (kind, name, trade_name, segment, settings, created_by)
  values (p_kind, p_name, p_trade_name, p_segment, coalesce(p_settings, '{}'), uid) returning id into ws;
  insert into workspace_members (workspace_id, user_id, role) values (ws, uid, 'owner');
  insert into subscriptions (workspace_id, plan_code, status, trial_ends_at)
  values (ws, case when p_kind = 'business' then 'business_pro' else 'personal_premium' end, 'trialing', now() + interval '14 days');
  return ws;
end $$;

-- ---------- Pagamentos ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_secrets (name text primary key, sha256 text not null, created_at timestamptz not null default now());
revoke all on private.app_secrets from public, anon, authenticated;

create table if not exists public.billing_payments (
  id text primary key,                         -- id do pagamento no Mercado Pago
  provider text not null default 'mercadopago',
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  plan_code text not null references public.plans(code),
  cycle text not null check (cycle in ('month', 'year')),
  amount numeric(10,2) not null,
  founder boolean not null default false,
  status text not null,                        -- approved, pending, in_process, rejected, refunded, cancelled, charged_back
  status_detail text,
  method text,
  applied_until timestamptz,                   -- vencimento concedido por este pagamento (se aprovado)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists billing_payments_ws_idx on public.billing_payments (workspace_id, created_at desc);
alter table public.billing_payments enable row level security;
drop policy if exists billing_read on public.billing_payments;
create policy billing_read on public.billing_payments for select using (public.can_admin(workspace_id));
-- sem políticas de escrita: só a função abaixo grava

-- Vagas do Plano Fundador (100 ambientes com pagamento aprovado a preço de fundador). Retorna só um número.
create or replace function public.founder_seats_left()
returns int language sql stable security definer set search_path = public as $$
  select greatest(100 - (select count(distinct workspace_id) from billing_payments where founder and status = 'approved'), 0)::int
$$;
grant execute on function public.founder_seats_left() to anon, authenticated;

-- Aplica um pagamento já CONFIRMADO NA API do Mercado Pago pelo servidor do app.
-- Protegida por segredo do servidor (não basta estar logado). Idempotente por id do pagamento.
create or replace function public.billing_apply_payment(
  p_secret text, p_payment_id text, p_status text, p_ws uuid, p_plan text, p_cycle text,
  p_amount numeric, p_status_detail text default null, p_method text default null)
returns text language plpgsql security definer set search_path = public, private, extensions as $$
declare
  pl plans; sub subscriptions; prev billing_payments; is_founder boolean; expected numeric; base timestamptz; until timestamptz;
  step interval := case p_cycle when 'year' then interval '1 year' else interval '1 month' end;
begin
  if not exists (select 1 from private.app_secrets where name = 'billing' and sha256 = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')) then
    raise exception 'Sem permissão';
  end if;
  if p_cycle not in ('month', 'year') then raise exception 'Ciclo inválido'; end if;
  select * into pl from plans where code = p_plan and sellable and price_month > 0;
  if pl.code is null then raise exception 'Plano inválido'; end if;
  select * into sub from subscriptions where workspace_id = p_ws for update;
  if sub.workspace_id is null then raise exception 'Ambiente sem assinatura'; end if;
  if (pl.audience = 'business') <> ((select kind from workspaces where id = p_ws) = 'business') then raise exception 'Plano não corresponde ao ambiente'; end if;

  -- preço pago define se é fundador; menos que o preço de fundador é recusado
  expected := case p_cycle when 'year' then pl.price_year else pl.price_month end;
  is_founder := p_amount < expected;
  if p_amount < (case p_cycle when 'year' then coalesce(pl.founder_year, pl.price_year) else coalesce(pl.founder_month, pl.price_month) end) then
    raise exception 'Valor pago menor que o preço do plano';
  end if;

  select * into prev from billing_payments where id = p_payment_id for update;

  if p_status = 'approved' then
    if prev.status = 'approved' then return 'already_applied'; end if;
    base := case when sub.plan_code = p_plan and sub.status in ('active', 'canceled', 'past_due') and sub.current_period_end > now()
                 then sub.current_period_end else now() end;
    until := base + step;
    insert into billing_payments (id, workspace_id, plan_code, cycle, amount, founder, status, status_detail, method, applied_until)
    values (p_payment_id, p_ws, p_plan, p_cycle, p_amount, is_founder, 'approved', p_status_detail, p_method, until)
    on conflict (id) do update set status = 'approved', status_detail = excluded.status_detail, method = excluded.method,
      applied_until = excluded.applied_until, updated_at = now();
    update subscriptions set plan_code = p_plan, status = 'active', current_period_end = until, billing_cycle = p_cycle,
      founder = founder or is_founder, provider = 'mercadopago', provider_ref = p_payment_id, updated_at = now()
    where workspace_id = p_ws;
    return 'applied';
  elsif p_status in ('refunded', 'cancelled', 'charged_back') and prev.status = 'approved' then
    update billing_payments set status = p_status, status_detail = p_status_detail, updated_at = now() where id = p_payment_id;
    -- devolve o período concedido por este pagamento
    update subscriptions set current_period_end = greatest(now(), current_period_end - step), updated_at = now()
    where workspace_id = p_ws and provider_ref = p_payment_id;
    return 'reverted';
  else
    insert into billing_payments (id, workspace_id, plan_code, cycle, amount, founder, status, status_detail, method)
    values (p_payment_id, p_ws, p_plan, p_cycle, p_amount, is_founder, p_status, p_status_detail, p_method)
    on conflict (id) do update set status = case when billing_payments.status = 'approved' then billing_payments.status else excluded.status end,
      status_detail = excluded.status_detail, updated_at = now();
    return 'recorded';
  end if;
end $$;
revoke execute on function public.billing_apply_payment(text,text,text,uuid,text,text,numeric,text,text) from public, anon, authenticated;
grant execute on function public.billing_apply_payment(text,text,text,uuid,text,text,numeric,text,text) to anon, authenticated;

-- Página pública de preços: visitantes podem ler os planos à venda (sem dados de usuários).
drop policy if exists plans_read_public on public.plans;
create policy plans_read_public on public.plans for select to anon using (sellable);
