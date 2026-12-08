-- Painel "Uso do app" (Radar), apenas para administradores da plataforma.
-- Retorna contagens agregadas e a lista de cadastros com NOME e marcos de uso (datas).
-- Não retorna e-mail, telefone, valores nem conteúdo de lançamentos.
-- Reversão: drop function public.admin_usage_metrics(int);
create or replace function public.admin_usage_metrics(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare
  d int := greatest(least(coalesce(p_days, 30), 365), 1);
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  since date := today - (d - 1);
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'days', d,
    'totals', (select jsonb_build_object(
        'users', count(*),
        'confirmed', count(*) filter (where u.email_confirmed_at is not null),
        'onboarded', count(*) filter (where p.onboarded_at is not null),
        'tutorial', count(*) filter (where p.tutorial_seen_at is not null),
        'with_entries', count(*) filter (where exists (select 1 from public.transactions t where t.created_by = u.id)),
        'new_7d', count(*) filter (where u.created_at >= now() - interval '7 days'),
        'new_period', count(*) filter (where (u.created_at at time zone 'America/Sao_Paulo')::date >= since),
        'first_signup', min(u.created_at))
      from auth.users u left join public.profiles p on p.id = u.id),
    'active', (select jsonb_build_object(
        'd1', count(distinct created_by) filter (where created_at >= now() - interval '1 day'),
        'd7', count(distinct created_by) filter (where created_at >= now() - interval '7 days'),
        'd30', count(distinct created_by) filter (where created_at >= now() - interval '30 days'),
        'entries_7d', count(*) filter (where created_at >= now() - interval '7 days'),
        'entries_30d', count(*))
      from public.transactions where created_at >= now() - interval '30 days'),
    'workspaces', (select jsonb_build_object('personal', count(*) filter (where kind = 'personal'), 'business', count(*) filter (where kind = 'business'), 'shared', count(*) filter (where kind = 'shared'), 'total', count(*)) from public.workspaces),
    'people', (select coalesce(jsonb_agg(x order by x->>'signed_up' desc), '[]') from (
      select jsonb_build_object(
        'name', coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Sem nome'),
        'signed_up', u.created_at,
        'confirmed', u.email_confirmed_at is not null,
        'onboarded', p.onboarded_at is not null,
        'tutorial', p.tutorial_seen_at is not null,
        'entries', (select count(*) from public.transactions t where t.created_by = u.id),
        'last_entry', (select max(t.created_at) from public.transactions t where t.created_by = u.id)) x
      from auth.users u left join public.profiles p on p.id = u.id
      order by u.created_at desc limit 500) q),
    'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', g.day::date, 'signups', coalesce(s.n, 0), 'active', coalesce(a.n, 0), 'entries', coalesce(a.e, 0)) order by g.day), '[]')
      from generate_series(since, today, interval '1 day') as g(day)
      left join (select (created_at at time zone 'America/Sao_Paulo')::date as day, count(*) n from auth.users group by 1) s on s.day = g.day::date
      left join (select (created_at at time zone 'America/Sao_Paulo')::date as day, count(distinct created_by) n, count(*) e
                 from public.transactions where created_at >= since::timestamp at time zone 'America/Sao_Paulo' group by 1) a on a.day = g.day::date)
  );
end $$;
revoke execute on function public.admin_usage_metrics(int) from public, anon;
grant execute on function public.admin_usage_metrics(int) to authenticated;
