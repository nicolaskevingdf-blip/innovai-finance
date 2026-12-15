-- =====================================================================
-- Indicações: cada pessoa tem um código; quem se cadastra pelo link fica vinculado a quem indicou.
-- A comissão é definida pela Innovai por parceiro (sem valor padrão) e calculada sobre os pagamentos
-- APROVADOS dos ambientes criados pelas pessoas indicadas (estornos não contam).
-- Aditiva. Reversão:
--   drop trigger if exists on_auth_user_referral on auth.users; drop trigger if exists protect_referral_columns on public.profiles;
--   drop function if exists public.protect_referral_columns(), private.apply_referral(uuid, text), private.referral_paid(uuid);
--   drop function if exists public.handle_new_user_referral(), public.claim_referral(text), public.my_referrals(),
--     public.admin_referrals(), public.admin_set_referral_commission(uuid, numeric), private.new_ref_code();
--   alter table public.profiles drop column ref_code, drop column referred_by, drop column referred_at, drop column referral_commission_pct;
-- =====================================================================

alter table public.profiles
  add column if not exists ref_code text unique,
  add column if not exists referred_by uuid references auth.users(id) on delete set null,
  add column if not exists referred_at timestamptz,
  add column if not exists referral_commission_pct numeric(5,2) check (referral_commission_pct is null or referral_commission_pct between 0 and 100);
create index if not exists profiles_referred_by_idx on public.profiles (referred_by) where referred_by is not null;

-- Ninguém altera esses campos direto pelo app (só as funções abaixo, que rodam como dono do banco).
-- As políticas existentes de perfil continuam valendo para nome etc.
create or replace function public.protect_referral_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and (
       new.ref_code is distinct from old.ref_code or new.referred_by is distinct from old.referred_by
    or new.referred_at is distinct from old.referred_at or new.referral_commission_pct is distinct from old.referral_commission_pct) then
    raise exception 'Campos de indicação não podem ser alterados diretamente';
  end if;
  return new;
end $$;
revoke execute on function public.protect_referral_columns() from public, anon, authenticated;
drop trigger if exists protect_referral_columns on public.profiles;
create trigger protect_referral_columns before update on public.profiles for each row execute function public.protect_referral_columns();

-- Código curto sem letras/números ambíguos (0/O, 1/I/L).
create schema if not exists private;
create or replace function private.new_ref_code()
returns text language plpgsql volatile set search_path = public, extensions as $$
declare chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := '';
    for i in 1..7 loop c := c || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    exit when not exists (select 1 from public.profiles where ref_code = c);
  end loop;
  return c;
end $$;

-- Vincula quem indicou. Só vale para contas novas (até 7 dias), uma única vez, e não para si mesmo.
create or replace function private.apply_referral(p_user uuid, p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare ref uuid;
begin
  if p_user is null or p_code is null or p_code !~ '^[A-Z2-9]{7}$' then return false; end if;
  select id into ref from profiles where ref_code = p_code;
  if ref is null or ref = p_user then return false; end if;
  update profiles set referred_by = ref, referred_at = now()
   where id = p_user and referred_by is null and created_at > now() - interval '7 days';
  return found;
end $$;
revoke all on function private.apply_referral(uuid, text) from public, anon, authenticated;

-- Cadastro por e-mail: o código vem nos metadados do cadastro (ref).
create or replace function public.handle_new_user_referral()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform private.apply_referral(new.id, upper(nullif(new.raw_user_meta_data->>'ref', '')));
  return new;
exception when others then return new; -- indicação nunca impede o cadastro
end $$;
revoke execute on function public.handle_new_user_referral() from public, anon, authenticated;
drop trigger if exists on_auth_user_referral on auth.users;
-- nome posterior a on_auth_user_created: roda depois que o perfil existe
create trigger on_auth_user_referral after insert on auth.users for each row execute function public.handle_new_user_referral();

-- Outros caminhos (login social, confirmação por link): o app chama com o código guardado no cookie.
create or replace function public.claim_referral(p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  return private.apply_referral(auth.uid(), upper(nullif(trim(p_code), '')));
end $$;
revoke execute on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

-- Pagamentos aprovados dos ambientes criados por uma pessoa (base da comissão).
create or replace function private.referral_paid(p_user uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(b.amount), 0) from billing_payments b join workspaces w on w.id = b.workspace_id
   where w.created_by = p_user and b.status = 'approved'
$$;
revoke all on function private.referral_paid(uuid) from public, anon, authenticated;

-- Painel de quem indica. Mostra só o primeiro nome, o mês do cadastro e se assina (sem e-mail nem valores individuais).
create or replace function public.my_referrals()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); me profiles; r jsonb;
begin
  if uid is null then raise exception 'Não autenticado'; end if;
  select * into me from profiles where id = uid;
  if me.id is null then raise exception 'Perfil não encontrado'; end if;
  if me.ref_code is null then
    update profiles set ref_code = private.new_ref_code() where id = uid returning * into me;
  end if;
  with people as (
    select p.id, split_part(coalesce(nullif(trim(p.full_name), ''), 'Pessoa'), ' ', 1) as first_name, p.referred_at,
           private.referral_paid(p.id) as paid
      from profiles p where p.referred_by = uid
  )
  select jsonb_build_object(
    'code', me.ref_code,
    'commission_pct', me.referral_commission_pct,
    'signups', (select count(*) from people),
    'paying', (select count(*) from people where paid > 0),
    -- o valor pago só aparece para parceiro com comissão combinada (é a base do cálculo)
    'paid_total', case when me.referral_commission_pct is null then null else (select coalesce(sum(paid), 0) from people) end,
    'people', coalesce((select jsonb_agg(jsonb_build_object('name', first_name, 'since', to_char(date_trunc('month', referred_at), 'YYYY-MM-DD'), 'paying', paid > 0) order by referred_at desc)
                          from (select * from people order by referred_at desc limit 200) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke execute on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;

-- Visão da plataforma (Radar): parceiros que trouxeram alguém, com total pago e comissão devida.
create or replace function public.admin_referrals()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.paid_total desc, x.signups desc) from (
      select ref.id, coalesce(nullif(trim(ref.full_name), ''), 'Sem nome') as name, ref.ref_code as code, ref.referral_commission_pct as commission_pct,
             count(p.id) as signups,
             count(p.id) filter (where private.referral_paid(p.id) > 0) as paying,
             coalesce(sum(private.referral_paid(p.id)), 0) as paid_total
        from profiles ref join profiles p on p.referred_by = ref.id
       group by ref.id) x), '[]'::jsonb);
end $$;
revoke execute on function public.admin_referrals() from public, anon;
grant execute on function public.admin_referrals() to authenticated;

create or replace function public.admin_set_referral_commission(p_user uuid, p_pct numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão'; end if;
  if p_pct is not null and (p_pct < 0 or p_pct > 100) then raise exception 'Percentual inválido' using errcode = 'P0001'; end if;
  update profiles set referral_commission_pct = p_pct where id = p_user;
end $$;
revoke execute on function public.admin_set_referral_commission(uuid, numeric) from public, anon;
grant execute on function public.admin_set_referral_commission(uuid, numeric) to authenticated;
