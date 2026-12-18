-- Histórico para ver o crescimento. Executar UMA vez no SQL Editor.
create table public.historico (
  periodo date not null,
  id text not null,
  distrito text not null,
  acms integer not null,
  livro integer,
  primary key (periodo, id)
);
alter table public.historico enable row level security;
revoke all on public.historico from anon, authenticated;
grant select on public.historico to authenticated;
create policy ver on public.historico for select to authenticated
  using (public.pode_aceder(distrito));

-- Totais por período e distrito (cada pessoa só vê o que pode ver)
create view public.crescimento with (security_invoker = true) as
  select periodo, distrito, sum(acms)::int as acms, sum(livro)::int as livro,
         count(livro)::int as lancadas, count(*)::int as total
  from public.historico group by periodo, distrito;
revoke all on public.crescimento from anon, authenticated;
grant select on public.crescimento to authenticated;

-- Guardar a situação actual como um período (só a sede, pelo SQL Editor)
create function public.fechar_periodo(p date) returns integer
language plpgsql set search_path = '' as $$
declare n integer;
begin
  insert into public.historico (periodo, id, distrito, acms, livro)
  select date_trunc('month', p)::date, id, distrito, acms, livro from public.igrejas
  on conflict (periodo, id) do update
    set distrito = excluded.distrito, acms = excluded.acms, livro = excluded.livro;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.fechar_periodo(date) from public, anon, authenticated;

-- Primeiro período: Dezembro de 2026
select public.fechar_periodo('2026-12-01');
