-- Testes de regras no banco (rodar contra um Supabase local; tudo é desfeito no final).
-- psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/db_rules_test.sql
begin;
insert into auth.users (id, email, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','t-a@innovai.test','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b1','t-b@innovai.test','authenticated','authenticated');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
create temp table r(k text, ok boolean, detail text);
do $$
declare ws uuid; ws2 uuid; a1 uuid; c uuid; p uuid; b numeric; n int; q boolean;
begin
  ws := public.create_workspace('personal','A');
  ws2 := public.create_workspace('business','A empresa');
  insert into financial_accounts (workspace_id,name,type,opening_balance) values (ws,'Banco','digital',1000) returning id into a1;
  insert into credit_cards (workspace_id,name,limit_amount,closing_day,due_day) values (ws,'Visa',5000,5,12) returning id into c;
  -- compra em conta + estorno em conta
  insert into transactions (workspace_id,type,amount,description,account_id,date,competence_date,paid_at) values (ws,'expense',300,'Compra',a1,'2026-11-05','2026-11-05','2026-11-05') returning id into p;
  insert into transactions (workspace_id,type,amount,description,account_id,parent_id,date,competence_date,paid_at) values (ws,'refund',100,'Estorno',a1,p,'2026-11-06','2026-11-06','2026-11-06');
  -- estorno no cartão não mexe no saldo
  insert into transactions (workspace_id,type,amount,description,card_id,invoice_month,date,competence_date) values (ws,'refund',50,'Estorno cartão',c,'2026-12-01','2026-11-20','2026-12-01');
  select balance into b from account_balances where account_id = a1;
  insert into r values ('saldo com estorno = 800', b = 800, b::text);
  -- estorno precisa de conta OU cartão
  begin insert into transactions (workspace_id,type,amount,description,date,competence_date,paid_at) values (ws,'refund',1,'x',current_date,current_date,current_date); insert into r values ('estorno sem conta/cartão bloqueado', false, 'aceitou');
  exception when check_violation then insert into r values ('estorno sem conta/cartão bloqueado', true, sqlerrm); end;
  -- mover lançamento para outro ambiente (mesmo sendo membro dos dois)
  begin update transactions set workspace_id = ws2 where id = p; insert into r values ('mover lançamento entre ambientes bloqueado', false, 'moveu');
  exception when others then insert into r values ('mover lançamento entre ambientes bloqueado', true, sqlerrm); end;
  begin update financial_accounts set workspace_id = ws2 where id = a1; insert into r values ('mover conta entre ambientes bloqueado', false, 'moveu');
  exception when others then insert into r values ('mover conta entre ambientes bloqueado', true, sqlerrm); end;
  -- cota de IA
  q := public.consume_ai_quota(2); q := public.consume_ai_quota(2) and q; 
  insert into r values ('cota de IA permite até o limite', q, '');
  insert into r values ('cota de IA bloqueia acima do limite', not public.consume_ai_quota(2), '');
  -- histórico financeiro: criação, edição (antes/depois e campos) e exclusão
  select count(*) into n from audit_log where entity_id = p and action = 'insert' and after->>'amount' = '300.00';
  insert into r values ('histórico registra criação com valor', n = 1, n::text);
  update transactions set amount = 350, description = 'Compra editada' where id = p;
  select count(*) into n from audit_log where entity_id = p and action = 'update'
    and changed = array['amount','description'] and before->>'amount' = '300.00' and after->>'amount' = '350.00' and actor is not null;
  insert into r values ('histórico registra edição com antes/depois e autor', n = 1, n::text);
  update transactions set description = 'Compra editada' where id = p;
  select count(*) into n from audit_log where entity_id = p and action = 'update';
  insert into r values ('edição sem mudança não gera registro', n = 1, n::text);
  update audit_log set actor = 'forjado' where entity_id = p; get diagnostics n = row_count;
  insert into r values ('usuário não altera o histórico', n = 0, n::text);
  delete from audit_log where entity_id = p; get diagnostics n = row_count;
  insert into r values ('usuário não apaga o histórico', n = 0, n::text);
  declare ws3 uuid; t3 uuid; begin
    ws3 := public.create_workspace('personal','Temporário');
    insert into financial_accounts (workspace_id,name,type,opening_balance) values (ws3,'Conta','digital',0) returning id into a1;
    insert into transactions (workspace_id,type,amount,description,account_id,date,competence_date,paid_at) values (ws3,'income',10,'x',a1,current_date,current_date,current_date) returning id into t3;
    delete from transactions where id = t3;
    select count(*) into n from audit_log where entity_id = t3 and action = 'delete' and before->>'amount' = '10.00';
    insert into r values ('histórico registra exclusão com valor anterior', n = 1, n::text);
    delete from workspaces where id = ws3; get diagnostics n = row_count;
    insert into r values ('excluir ambiente inteiro (LGPD) continua funcionando', n = 1, n::text);
  exception when others then insert into r values ('excluir ambiente inteiro (LGPD) continua funcionando', false, sqlerrm); end;
  -- outro usuário
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
  select count(*) into n from transactions; insert into r values ('B não lê lançamentos de A', n = 0, n::text);
  select count(*) into n from account_balances; insert into r values ('B não lê saldos de A', n = 0, n::text);
  select count(*) into n from ai_usage; insert into r values ('B não lê uso de IA de A', n = 0, n::text);
  update transactions set amount = 1 where workspace_id = ws; get diagnostics n = row_count;
  insert into r values ('B não altera lançamentos de A', n = 0, n::text);
  delete from financial_accounts where workspace_id = ws; get diagnostics n = row_count;
  insert into r values ('B não exclui contas de A', n = 0, n::text);
  begin insert into transactions (workspace_id,type,amount,description,date,competence_date,paid_at) values (ws,'income',1,'x',current_date,current_date,current_date); insert into r values ('B não insere no ambiente de A', false, 'inseriu');
  exception when others then insert into r values ('B não insere no ambiente de A', true, sqlerrm); end;
  begin insert into workspace_members values (ws, '00000000-0000-0000-0000-0000000000b1', 'owner'); insert into r values ('B não se adiciona como membro', false, 'entrou');
  exception when others then insert into r values ('B não se adiciona como membro', true, sqlerrm); end;
end $$;
-- Limite de usuários do plano (Empresas Inicial = 2 usuários)
reset role;
update subscriptions set plan_code = 'business_starter' where workspace_id = (select id from workspaces where name = 'A empresa' and created_by = '00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$
declare w uuid := (select id from workspaces where name = 'A empresa');
begin
  insert into workspace_invites (workspace_id, email, role, invited_by) values (w, 'x1@innovai.test', 'viewer', '00000000-0000-0000-0000-0000000000a1');
  insert into r values ('convite dentro do limite do plano', true, '');
  begin
    insert into workspace_invites (workspace_id, email, role, invited_by) values (w, 'x2@innovai.test', 'viewer', '00000000-0000-0000-0000-0000000000a1');
    insert into r values ('convite acima do limite do plano bloqueado', false, 'aceitou');
  exception when others then insert into r values ('convite acima do limite do plano bloqueado', true, sqlerrm); end;
end $$;
-- Documento lido (foto/PDF) só é vinculado pelo próprio autor, no mesmo ambiente
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$ declare w uuid := (select id from workspaces where name = 'A'); t uuid; a uuid; n int; begin
  insert into attachments (workspace_id, kind, path, file_name, uploaded_by, content_hash) values (w, 'receipt', w::text || '/teste-doc.png', 'nota.png', '00000000-0000-0000-0000-0000000000a1', repeat('a', 64)) returning id into a;
  select id into t from transactions where workspace_id = w limit 1;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
  begin perform public.attach_documents(t, array[a]); insert into r values ('outro usuário não vincula documento alheio', false, 'vinculou');
  exception when others then insert into r values ('outro usuário não vincula documento alheio', true, sqlerrm); end;
  perform public.set_document_key(array[a], repeat('1', 44));
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
  select count(*) into n from attachments where id = a and fiscal_key is null; insert into r values ('outro usuário não altera chave de documento alheio', n = 1, n::text);
  n := public.attach_documents(t, array[a]); insert into r values ('autor vincula o próprio documento ao lançamento', n = 1, n::text);
  n := public.attach_documents(t, array[a]); insert into r values ('documento já vinculado não é revinculado', n = 0, n::text);
end $$;
reset role;
-- Innovai Intelligence: caixa de entrada, regras e confirmação
reset role;
create temp table tmp_ids(k text, v uuid);
grant all on tmp_ids to authenticated;
insert into auth.users (id, email, aud, role) values ('00000000-0000-0000-0000-0000000000c1','t-c@innovai.test','authenticated','authenticated');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$
declare wp uuid := (select id from workspaces where name = 'A' and created_by = '00000000-0000-0000-0000-0000000000a1' limit 1);
        wb uuid := (select id from workspaces where name = 'A empresa' limit 1);
        acc uuid; cp uuid; cb uuid; it uuid; it2 uuid; t uuid; att uuid; n int; ok boolean;
begin
  select id into acc from financial_accounts where workspace_id = wp limit 1;
  insert into categories (workspace_id, name, kind) values (wp, 'Combustível', 'expense') returning id into cp;
  insert into categories (workspace_id, name, kind) values (wb, 'Combustível', 'expense') returning id into cb;
  insert into inbox_items (workspace_id, created_by, kind, status, input_text) values (wp, auth.uid(), 'text', 'ready', 'gastei 10') returning id into it;
  select count(*) into n from transactions where workspace_id = wp and description = 'Inbox teste';
  insert into r values ('item da caixa de entrada não cria lançamento', n = 0, n::text);
  begin update inbox_items set status = 'confirmed' where id = it; insert into r values ('confirmar só pela função segura (não por update direto)', false, 'confirmou');
  exception when others then insert into r values ('confirmar só pela função segura (não por update direto)', true, sqlerrm); end;
  insert into transactions (workspace_id,type,amount,description,account_id,date,competence_date,paid_at) values (wp,'expense',10,'Inbox teste',acc,current_date,current_date,current_date) returning id into t;
  insert into attachments (workspace_id, path, file_name, uploaded_by, inbox_item_id) values (wp, wp::text || '/inbox-teste.png', 'x.png', auth.uid(), it) returning id into att;
  ok := public.confirm_inbox_item(it, t, 1);
  select count(*) into n from inbox_items where id = it and status = 'confirmed' and transaction_id = t;
  insert into r values ('confirmação marca o item e vincula o lançamento', ok and n = 1, n::text);
  select count(*) into n from attachments where id = att and transaction_id = t;
  insert into r values ('confirmação vincula o documento ao lançamento', n = 1, n::text);
  insert into r values ('item confirmado não é confirmado de novo', not public.confirm_inbox_item(it, t, 1), '');
  -- lançamento de outro ambiente não pode ser usado na confirmação
  insert into inbox_items (workspace_id, created_by, kind, status) values (wb, auth.uid(), 'text', 'ready') returning id into it2;
  begin perform public.confirm_inbox_item(it2, t, 1); insert into r values ('confirmação com lançamento de outro ambiente bloqueada', false, 'aceitou');
  exception when others then insert into r values ('confirmação com lançamento de outro ambiente bloqueada', true, sqlerrm); end;
  -- regras: categoria precisa ser do mesmo ambiente; histórico registra
  insert into category_rules (workspace_id, created_by, match_field, pattern, category_id) values (wp, auth.uid(), 'merchant', 'posto shell', cp);
  begin insert into category_rules (workspace_id, created_by, match_field, pattern, category_id) values (wp, auth.uid(), 'merchant', 'outro', cb); insert into r values ('regra com categoria de outro ambiente bloqueada', false, 'aceitou');
  exception when others then insert into r values ('regra com categoria de outro ambiente bloqueada', true, sqlerrm); end;
  select count(*) into n from category_rules where workspace_id = wb; insert into r values ('regra do ambiente pessoal não aparece na empresa', n = 0, n::text);
  select count(*) into n from audit_log where entity = 'category_rules' and action = 'insert'; insert into r values ('criação de regra vai para o histórico', n = 1, n::text);
  update category_rules set hits = hits + 1 where workspace_id = wp;
  select count(*) into n from audit_log where entity = 'category_rules' and action = 'update'; insert into r values ('contagem de uso não polui o histórico', n = 0, n::text);
  insert into tmp_ids values ('it', it), ('t', t);
end $$;
reset role;
-- funcionário de um ambiente empresarial novo (sem limite de plano)
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$ declare w uuid := public.create_workspace('business','Func'); c uuid; begin
  insert into categories (workspace_id, name, kind) values (w, 'Outros', 'expense') returning id into c;
  insert into tmp_ids values ('wf', w), ('cf', c); end $$;
reset role;
insert into workspace_members select v, '00000000-0000-0000-0000-0000000000c1', 'employee' from tmp_ids where k = 'wf';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
do $$
declare wb uuid := (select v from tmp_ids where k = 'wf'); it uuid := (select v from tmp_ids where k = 'it'); t uuid := (select v from tmp_ids where k = 't');
        cb uuid; it2 uuid; att uuid; n int;
begin
  cb := (select v from tmp_ids where k = 'cf');
  -- funcionário: vê só os próprios itens e descarta o próprio documento pendente
  select count(*) into n from inbox_items; insert into r values ('funcionário não vê itens de outras pessoas', n = 0, n::text);
  insert into inbox_items (workspace_id, created_by, kind, status) values (wb, auth.uid(), 'document', 'ready') returning id into it2;
  insert into attachments (workspace_id, path, file_name, uploaded_by, inbox_item_id) values (wb, wb::text || '/func.png', 'f.png', auth.uid(), it2) returning id into att;
  delete from attachments where id = att; get diagnostics n = row_count;
  insert into r values ('funcionário descarta o próprio documento pendente', n = 1, n::text);
  begin insert into category_rules (workspace_id, created_by, match_field, pattern, category_id) values (wb, auth.uid(), 'merchant', 'func', cb); insert into r values ('funcionário não cria regras', false, 'criou');
  exception when others then insert into r values ('funcionário não cria regras', true, sqlerrm); end;
  -- outro usuário sem vínculo
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
  select count(*) into n from inbox_items; insert into r values ('B não vê a caixa de entrada de A', n = 0, n::text);
  select count(*) into n from category_rules; insert into r values ('B não vê as regras de A', n = 0, n::text);
  begin perform public.confirm_inbox_item(it, t, 1); insert into r values ('B não confirma item de A', false, 'confirmou');
  exception when others then insert into r values ('B não confirma item de A', true, sqlerrm); end;
  begin perform public.admin_intelligence_metrics(30); insert into r values ('métricas de IA só para admin da plataforma', false, 'leu');
  exception when others then insert into r values ('métricas de IA só para admin da plataforma', true, sqlerrm); end;
end $$;
reset role;
-- Innovai Radar: área exclusiva do administrador da plataforma
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from radar_competitors; insert into r values ('Radar invisível para usuário comum', n = 0, n::text);
  insert into r values ('usuário comum não é admin da plataforma', not public.is_platform_admin(), '');
  begin insert into platform_admins values ('00000000-0000-0000-0000-0000000000a1'); insert into r values ('usuário não se promove a admin', false, 'promoveu');
  exception when others then insert into r values ('usuário não se promove a admin', true, sqlerrm); end;
  begin insert into radar_opportunities (title, impact, effort) values ('x', 3, 3); insert into r values ('usuário comum não grava no Radar', false, 'gravou');
  exception when others then insert into r values ('usuário comum não grava no Radar', true, sqlerrm); end;
end $$;
reset role;
insert into platform_admins values ('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$ declare n int; begin
  insert into radar_competitors (slug, name, segment) values ('teste-radar', 'Teste Radar', 'personal');
  select count(*) into n from radar_competitors; insert into r values ('admin da plataforma vê e grava no Radar', n > 0, n::text);
  insert into radar_ratings (competitor_id, criterion, score, justification, rater) select id, 'ux', 8, 'Justificativa suficiente', 'teste' from radar_competitors limit 1;
  insert into r values ('admin registra nota com justificativa', true, '');
  begin insert into radar_ratings (competitor_id, criterion, score, justification, rater) select id, 'ux', 11, 'Justificativa suficiente', 'teste' from radar_competitors limit 1; insert into r values ('nota acima de 10 bloqueada', false, 'aceitou');
  exception when others then insert into r values ('nota acima de 10 bloqueada', true, sqlerrm); end;
  begin insert into radar_ratings (competitor_id, criterion, score, justification, rater) select id, 'ux', 5, 'curta', 'teste' from radar_competitors limit 1; insert into r values ('nota sem justificativa bloqueada', false, 'aceitou');
  exception when others then insert into r values ('nota sem justificativa bloqueada', true, sqlerrm); end;
  select count(*) into n from radar_log where entity = 'radar_ratings'; insert into r values ('alteração no Radar vai para o histórico', n >= 1, n::text);
  perform public.admin_intelligence_metrics(30); insert into r values ('admin lê métricas agregadas de IA', true, '');
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
do $$ declare n int; begin
  select count(*) into n from radar_ratings; insert into r values ('outro usuário não vê notas do Radar', n = 0, n::text);
end $$;
reset role;
-- Nem o dono do banco altera o histórico pela aplicação (trigger append-only)
reset role;
do $$ begin
  update audit_log set actor = 'forjado' where id = (select max(id) from audit_log);
  insert into r values ('histórico imutável mesmo sem RLS', false, 'alterou');
exception when others then insert into r values ('histórico imutável mesmo sem RLS', true, sqlerrm); end $$;
select case when ok then 'PASS' else 'FAIL' end as resultado, k as teste, case when ok then '' else detail end as detalhe from r;
select count(*) filter (where not ok) as falhas from r;
rollback;
