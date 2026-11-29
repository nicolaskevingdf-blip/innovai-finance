-- =====================================================================
-- Lançamento a partir de documento (foto/PDF de nota fiscal).
-- Aditiva: novas colunas opcionais e uma nova origem permitida. Nenhum dado é alterado.
--
-- Rollback:
--   alter table public.attachments drop column content_hash, drop column fiscal_key;
--   alter table public.transactions drop constraint transactions_source_check;
--   alter table public.transactions add constraint transactions_source_check
--     check (source in ('manual','ai_text','voice','import','recurrence','cash_closing'));
-- =====================================================================

-- Impressão digital do arquivo (SHA-256) e chave de acesso da NF-e/NFC-e: detectam documento repetido
alter table public.attachments
  add column if not exists content_hash text check (content_hash is null or content_hash ~ '^[0-9a-f]{64}$'),
  add column if not exists fiscal_key text check (fiscal_key is null or fiscal_key ~ '^[0-9]{44}$');
create index if not exists attachments_hash_idx on public.attachments (workspace_id, content_hash) where content_hash is not null;
create index if not exists attachments_fiscal_key_idx on public.attachments (workspace_id, fiscal_key) where fiscal_key is not null;

-- Nova origem de lançamento: "document"
alter table public.transactions drop constraint if exists transactions_source_check;
alter table public.transactions add constraint transactions_source_check
  check (source in ('manual', 'ai_text', 'voice', 'import', 'recurrence', 'cash_closing', 'document'));

-- Vínculo seguro documento → lançamento. Não há política de UPDATE em attachments; estas funções
-- fazem só o necessário: o anexo precisa ser do próprio usuário, do mesmo ambiente e ainda estar solto.
-- Rollback: drop function public.attach_documents(uuid, uuid[]); drop function public.set_document_key(uuid[], text);
create or replace function public.attach_documents(p_tx uuid, p_ids uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare ws uuid; n int;
begin
  select workspace_id into ws from transactions where id = p_tx;
  if ws is null or not public.can_operate(ws) then raise exception 'Sem permissão'; end if;
  update attachments set transaction_id = p_tx
  where id = any(p_ids) and workspace_id = ws and transaction_id is null and uploaded_by = auth.uid();
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.attach_documents(uuid, uuid[]) from public, anon;
grant execute on function public.attach_documents(uuid, uuid[]) to authenticated;

create or replace function public.set_document_key(p_ids uuid[], p_key text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_key !~ '^[0-9]{44}$' then raise exception 'Chave inválida'; end if;
  update attachments set fiscal_key = p_key
  where id = any(p_ids) and transaction_id is null and uploaded_by = auth.uid() and public.can_operate(workspace_id);
end $$;
revoke execute on function public.set_document_key(uuid[], text) from public, anon;
grant execute on function public.set_document_key(uuid[], text) to authenticated;
