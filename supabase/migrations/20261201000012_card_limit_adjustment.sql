-- =====================================================================
-- Ajuste manual do limite do cartão (calibrar o "disponível" com o que o banco mostra).
-- Aditiva: uma coluna opcional com padrão 0. Nenhum dado existente é alterado.
-- Compras que não consomem o limite usam a tag "fora-do-limite" (sem mudança de esquema).
-- Rollback: alter table public.credit_cards drop column limit_adjustment;
-- =====================================================================
alter table public.credit_cards add column if not exists limit_adjustment numeric(14,2) not null default 0;
