-- 1) Novos ambientes: teste grátis de 7 dias (antes 14). Testes já em andamento não mudam.
-- 2) Devolução/estorno: se não sobra período pago, o plano é cortado na hora (sem os 3 dias de tolerância).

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
  values (ws, case when p_kind = 'business' then 'business_pro' else 'personal_premium' end, 'trialing', now() + interval '7 days');
  return ws;
end $$;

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
    -- devolve o período concedido por este pagamento; sem período restante, corta na hora (fim da tolerância = agora)
    update subscriptions set current_period_end = case when current_period_end - step > now() then current_period_end - step else now() - interval '3 days' end, updated_at = now()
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
