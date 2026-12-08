-- Registra quando a pessoa viu (ou dispensou) o vídeo de boas-vindas. Coluna nova e opcional: não altera dados existentes.
alter table public.profiles add column if not exists tutorial_seen_at timestamptz;
