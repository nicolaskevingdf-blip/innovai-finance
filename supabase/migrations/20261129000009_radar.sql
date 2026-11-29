-- =====================================================================
-- INNOVAI RADAR — inteligência competitiva (área exclusiva do administrador da plataforma).
-- Aditiva: só cria tabelas novas. Não toca em dados financeiros de usuários.
--
-- Rollback (apaga apenas dados do Radar):
--   drop table if exists public.radar_log, public.radar_ratings, public.radar_opportunities,
--     public.radar_sources, public.radar_findings, public.radar_support, public.radar_features,
--     public.radar_competitors cascade;
--   drop function if exists public.radar_log_trigger(), public.is_platform_admin();
--   drop table if exists public.platform_admins;
-- =====================================================================

-- Administradores da PLATAFORMA (não confundir com administradores de um ambiente).
-- Só é possível incluir alguém por SQL/migração: não há política de escrita para usuários.
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
create policy platform_admins_self on public.platform_admins for select using (user_id = auth.uid());

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid())
$$;
revoke execute on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

-- Concorrentes
create table public.radar_competitors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  website text,
  country text,
  segment text not null check (segment in ('personal', 'business', 'both', 'niche')),
  audience text,
  summary text,
  pricing text,
  plans jsonb not null default '[]',
  platforms jsonb not null default '{}',
  strengths text[] not null default '{}',
  weaknesses text[] not null default '{}',
  differentiators text[] not null default '{}',
  opportunities text[] not null default '{}',
  tags text[] not null default '{}',
  favorite boolean not null default false,
  notes text,
  researched_at date,
  updated_at timestamptz not null default now()
);

-- Catálogo de funcionalidades comparadas (inclui o status da própria Innovai)
create table public.radar_features (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  grp text not null,
  name text not null,
  description text,
  innovai text not null default 'no' check (innovai in ('yes', 'partial', 'no')),
  innovai_note text,
  sort int not null default 0
);

-- Quem oferece o quê, com o tipo de evidência
create table public.radar_support (
  competitor_id uuid not null references public.radar_competitors(id) on delete cascade,
  feature_id uuid not null references public.radar_features(id) on delete cascade,
  status text not null check (status in ('yes', 'partial', 'no', 'unconfirmed', 'premium')),
  evidence text not null default 'confirmed' check (evidence in ('confirmed', 'announced', 'observed', 'user_opinion', 'hypothesis')),
  note text,
  source_url text,
  checked_at date not null default current_date,
  primary key (competitor_id, feature_id)
);

-- Elogios e reclamações de usuários (opinião, com fonte)
create table public.radar_findings (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid references public.radar_competitors(id) on delete cascade,
  kind text not null check (kind in ('complaint', 'praise')),
  text text not null,
  evidence text not null default 'user_opinion' check (evidence in ('confirmed', 'announced', 'observed', 'user_opinion', 'hypothesis')),
  source_url text,
  found_at date not null default current_date
);

-- Registro de pesquisas e fontes consultadas
create table public.radar_sources (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid references public.radar_competitors(id) on delete cascade,
  url text not null,
  title text,
  kind text not null default 'other' check (kind in ('official', 'store', 'review', 'community', 'press', 'academic', 'other')),
  accessed_at date not null default current_date,
  note text
);

-- Notas internas (0–10) — sempre com justificativa e evidência
create table public.radar_ratings (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.radar_competitors(id) on delete cascade,
  criterion text not null check (criterion in ('ux', 'facilidade', 'organizacao', 'recursos', 'ia', 'automacao', 'empresarial', 'mobile', 'personalizacao', 'custo_beneficio', 'seguranca')),
  score numeric(3,1) not null check (score between 0 and 10),
  justification text not null check (char_length(justification) >= 10),
  evidence text,
  source_url text,
  rated_at date not null default current_date,
  rater text not null,
  created_at timestamptz not null default now()
);

-- Oportunidades de produto (matriz impacto × esforço)
create table public.radar_opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  problem text,
  competitors text[] not null default '{}',
  evidence text,
  benefit text,
  differentiator text,
  complexity int check (complexity between 1 and 5),
  cost text,
  impact int not null check (impact between 1 and 5),
  effort int not null check (effort between 1 and 5),
  priority int,
  status text not null default 'ideia' check (status in ('ideia', 'avaliando', 'planejado', 'em_desenvolvimento', 'entregue', 'descartado')),
  identified_at date not null default current_date,
  updated_at timestamptz not null default now()
);

-- Histórico de alterações do Radar
create table public.radar_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  entity text not null,
  entity_label text,
  action text not null
);

create or replace function public.radar_log_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into radar_log (actor, entity, entity_label, action)
  values (auth.uid(), tg_table_name, coalesce(r->>'name', r->>'title', r->>'criterion', r->>'url', r->>'text', r->>'feature_id'), lower(tg_op));
  return null;
end $$;
revoke execute on function public.radar_log_trigger() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['radar_competitors','radar_features','radar_support','radar_findings','radar_sources','radar_ratings','radar_opportunities'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy radar_admin on public.%I for all using (public.is_platform_admin()) with check (public.is_platform_admin())', t);
    execute format('create trigger radar_log after insert or update or delete on public.%I for each row execute function public.radar_log_trigger()', t);
  end loop;
end $$;
alter table public.radar_log enable row level security;
create policy radar_log_read on public.radar_log for select using (public.is_platform_admin());

create index radar_support_feature_idx on public.radar_support (feature_id);
create index radar_findings_comp_idx on public.radar_findings (competitor_id);
create index radar_sources_comp_idx on public.radar_sources (competitor_id);
create index radar_ratings_comp_idx on public.radar_ratings (competitor_id);
