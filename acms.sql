-- Actualizar os números do ACMS todos os meses (só administradores).
-- Executar UMA vez no SQL Editor (precisa de equipa.sql, historico.sql e editar.sql já executados).
create or replace function public.actualizar_acms(p_periodo date, p_linhas jsonb, p_ausentes_a_zero boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  per date := date_trunc('month', p_periodo)::date;
  ultimo date; r jsonb; vistos text[] := '{}';
  n_up int := 0; n_new int := 0; n_aus int := 0;
  base text; nid text; k int;
begin
  if not public.e_admin() then raise exception 'sem permissao'; end if;
  if p_linhas is null or jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) = 0 then
    raise exception 'O ficheiro não tem linhas'; end if;
  select max(periodo) into ultimo from public.historico;
  if ultimo is not null and per < ultimo then
    raise exception 'O mês % é anterior ao último período guardado (%)', per, ultimo; end if;

  -- Fecha o período anterior com o número do livro tal como está agora
  if ultimo is not null and per > ultimo then
    update public.historico h set livro = i.livro from public.igrejas i where h.periodo = ultimo and h.id = i.id;
  end if;

  for r in select * from jsonb_array_elements(p_linhas) loop
    if (r ->> 'id') is not null and exists (select 1 from public.igrejas where id = r ->> 'id') then
      update public.igrejas
         set acms = (r ->> 'acms')::int, organizada = (r ->> 'organizada')::boolean, distrito = r ->> 'distrito'
       where id = r ->> 'id';
      vistos := vistos || (r ->> 'id'); n_up := n_up + 1;
    else
      base := trim(both '-' from lower(regexp_replace(
                translate(coalesce(r ->> 'distrito', '') || ' ' || coalesce(r ->> 'nome', ''),
                  'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
                  'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'), '[^a-zA-Z0-9]+', '-', 'g')));
      nid := base; k := 1;
      while exists (select 1 from public.igrejas where id = nid) loop k := k + 1; nid := base || '-' || k; end loop;
      insert into public.igrejas (id, distrito, nome, organizada, acms)
      values (nid, r ->> 'distrito', r ->> 'nome', (r ->> 'organizada')::boolean, (r ->> 'acms')::int);
      vistos := vistos || nid; n_new := n_new + 1;
    end if;
  end loop;

  select count(*) into n_aus from public.igrejas where id <> all (vistos);
  if p_ausentes_a_zero then
    update public.igrejas set acms = 0 where id <> all (vistos) and acms <> 0;
  end if;

  -- Guarda este mês no histórico (alimenta o gráfico de crescimento)
  insert into public.historico (periodo, id, distrito, acms, livro)
  select per, id, distrito, acms, livro from public.igrejas
  on conflict (periodo, id) do update set distrito = excluded.distrito, acms = excluded.acms, livro = excluded.livro;

  return jsonb_build_object('periodo', per, 'actualizadas', n_up, 'novas', n_new, 'ausentes', n_aus,
                            'membros', (select sum(acms) from public.igrejas));
end $$;

revoke all on function public.actualizar_acms(date, jsonb, boolean) from public, anon;
grant execute on function public.actualizar_acms(date, jsonb, boolean) to authenticated;
notify pgrst, 'reload schema';
