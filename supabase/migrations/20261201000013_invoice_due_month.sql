-- =====================================================================
-- Faturas passam a ter o nome do MÊS DO VENCIMENTO (como nos bancos).
-- Afeta só cartões em que o vencimento é antes/no dia do fechamento (ex.: fecha 28, vence 10):
-- a fatura que fecha em 28/11 e vence em 10/12 passa a se chamar "dezembro" (antes, "novembro").
-- Nenhum valor muda; só o rótulo do mês da fatura de compras, estornos e pagamentos desses cartões.
--
-- Rollback (desfaz o deslocamento):
--   select public.shift_card_invoices(id, -1) from public.credit_cards where due_day <= closing_day;
-- =====================================================================

-- Desloca o mês das faturas de um cartão (usado aqui e quando o fechamento/vencimento do cartão muda)
create or replace function public.shift_card_invoices(p_card uuid, p_months int)
returns int language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if p_months = 0 then return 0; end if;
  update transactions t set
    invoice_month = (t.invoice_month + make_interval(months => p_months))::date,
    competence_date = case when t.competence_date = t.invoice_month then (t.invoice_month + make_interval(months => p_months))::date else t.competence_date end
  where t.card_id = p_card and t.invoice_month is not null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.shift_card_invoices(uuid, int) from public, anon;
grant execute on function public.shift_card_invoices(uuid, int) to authenticated;

-- Correção dos dados existentes (somente cartões que vencem no mês seguinte ao fechamento)
select public.shift_card_invoices(id, 1) from public.credit_cards where due_day <= closing_day;
