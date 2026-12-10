-- Exclusão da própria conta pelo titular (LGPD art. 18, VI), sem depender de chave de administrador no servidor.
-- Apaga os ambientes de que é proprietário (e tudo dentro deles), desvincula a autoria em ambientes de outras
-- pessoas e remove o login. Registros de acesso (access_logs) ficam pelo prazo legal.
-- Reversão: drop function public.delete_my_account();
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Não autenticado'; end if;
  -- ambientes em que é o proprietário: apagados por inteiro (cascata)
  delete from workspaces w where exists (select 1 from workspace_members m where m.workspace_id = w.id and m.user_id = uid and m.role = 'owner');
  if exists (select 1 from workspaces where created_by = uid) then
    raise exception 'Você criou um ambiente que hoje pertence a outra pessoa. Fale com o suporte para concluir a exclusão.' using errcode = 'P0001';
  end if;
  -- ambientes de outras pessoas: os lançamentos continuam com o dono, sem o vínculo com você
  update transactions set created_by = null where created_by = uid;
  update attachments set uploaded_by = null where uploaded_by = uid;
  update cash_closings set closed_by = null where closed_by = uid;
  delete from workspace_invites where invited_by = uid;
  delete from auth.users where id = uid;  -- remove perfil e participações (cascata)
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
