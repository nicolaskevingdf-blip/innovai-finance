-- Permite fechamento (virada) do cartão no dia 29.
-- Em fevereiro sem dia 29, o app fecha a fatura no último dia do mês.
-- Só amplia a regra; nenhum dado é alterado.
alter table public.credit_cards drop constraint if exists credit_cards_closing_day_check;
alter table public.credit_cards add constraint credit_cards_closing_day_check check (closing_day between 1 and 29);
