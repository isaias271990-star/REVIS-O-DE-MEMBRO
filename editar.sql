-- Acrescentar e editar igrejas/grupos. Executar UMA vez no SQL Editor.
create sequence if not exists public.igrejas_ordem_seq start 10000;
alter table public.igrejas alter column ordem set default nextval('public.igrejas_ordem_seq');
alter table public.igrejas alter column acms set default 0;
grant usage on sequence public.igrejas_ordem_seq to authenticated;

alter table public.igrejas add constraint nome_valido
  check (length(trim(nome)) between 1 and 120);

-- Pode mudar: livro, nome e tipo. O ACMS e o distrito não se alteram por aqui.
grant update (livro, nome, organizada) on public.igrejas to authenticated;
grant insert (id, distrito, nome, organizada) on public.igrejas to authenticated;

-- Cada pessoa só acrescenta no(s) distrito(s) a que tem acesso
create policy inserir on public.igrejas for insert to authenticated
  with check (public.pode_aceder(distrito));
