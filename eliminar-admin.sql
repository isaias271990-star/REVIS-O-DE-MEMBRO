-- Só o administrador pode eliminar nomes de membros. Executar UMA vez no SQL Editor (tradução automática desligada).
grant execute on function public.e_admin() to authenticated;
drop policy if exists acesso on public.membros;
drop policy if exists membros_ler on public.membros;
drop policy if exists membros_inserir on public.membros;
drop policy if exists membros_alterar on public.membros;
drop policy if exists membros_eliminar on public.membros;

create policy membros_ler on public.membros for select to authenticated
  using (exists (select 1 from public.igrejas i where i.id = igreja_id and public.pode_aceder(i.distrito)));
create policy membros_inserir on public.membros for insert to authenticated
  with check (exists (select 1 from public.igrejas i where i.id = igreja_id and public.pode_aceder(i.distrito)));
create policy membros_alterar on public.membros for update to authenticated
  using (exists (select 1 from public.igrejas i where i.id = igreja_id and public.pode_aceder(i.distrito)))
  with check (exists (select 1 from public.igrejas i where i.id = igreja_id and public.pode_aceder(i.distrito)));
create policy membros_eliminar on public.membros for delete to authenticated
  using (public.e_admin());
