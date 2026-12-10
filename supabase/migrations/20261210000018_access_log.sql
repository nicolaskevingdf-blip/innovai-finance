-- Registro de acesso (Marco Civil da Internet, Lei 12.965/2014, art. 15): IP e data/hora de cada entrada,
-- guardados por 6 meses em ambiente controlado. Sem acesso pelo app (RLS sem políticas).
-- Mantido mesmo após a exclusão da conta, pelo prazo legal (LGPD art. 16, I).
-- Reversão: drop function public.log_access(text, text); drop table public.access_logs;
create table if not exists public.access_logs (
  id bigserial primary key,
  user_id uuid not null,
  ip inet,
  event text not null check (event in ('login', 'email_link', 'oauth')),
  at timestamptz not null default now()
);
create index if not exists access_logs_at_idx on public.access_logs (at);
alter table public.access_logs enable row level security;
revoke all on public.access_logs from anon, authenticated;

create or replace function public.log_access(p_ip text, p_event text)
returns void language plpgsql security definer set search_path = public as $$
declare v_ip inet;
begin
  if auth.uid() is null or p_event not in ('login', 'email_link', 'oauth') then return; end if;
  begin v_ip := nullif(p_ip, '')::inet; exception when others then v_ip := null; end;
  insert into access_logs (user_id, ip, event) values (auth.uid(), v_ip, p_event);
  -- limpeza do que passou do prazo (6 meses + margem)
  delete from access_logs where at < now() - interval '6 months 15 days';
end $$;
revoke execute on function public.log_access(text, text) from public, anon;
grant execute on function public.log_access(text, text) to authenticated;
