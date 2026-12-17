-- Registo de pastores com código de convite. Executar UMA vez no SQL Editor.
alter table public.utilizadores add column codigo text;

-- Só cria conta quem foi convidado e escreve o código certo
create function public.validar_registo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.utilizadores u
    where lower(u.email) = lower(new.email)
      and upper(u.codigo) = upper(trim(new.raw_user_meta_data ->> 'codigo'))
  ) then
    raise exception 'registo nao autorizado';
  end if;
  return new;
end $$;
create trigger validar_registo before insert on auth.users
  for each row execute function public.validar_registo();

-- Ninguém pode trocar o e-mail da conta (senão passaria a ver outro distrito)
create function public.bloquear_email() returns trigger
language plpgsql as $$
begin
  raise exception 'nao e permitido mudar o e-mail';
end $$;
create trigger bloquear_email before update on auth.users
  for each row when (old.email is distinct from new.email or coalesce(new.email_change, '') <> '')
  execute function public.bloquear_email();

-- Convidar: devolve o código. Distrito null = sede (todos os distritos)
create function public.convidar(p_email text, p_distrito text) returns text
language plpgsql set search_path = '' as $$
declare c text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
begin
  if p_distrito is not null and not exists (select 1 from public.igrejas where distrito = p_distrito) then
    raise exception 'Distrito não existe: %', p_distrito;
  end if;
  insert into public.utilizadores (email, distrito, codigo)
  values (lower(trim(p_email)), p_distrito, c)
  on conflict (email) do update set distrito = excluded.distrito, codigo = excluded.codigo;
  return c;
end $$;
revoke all on function public.convidar(text, text) from public, anon, authenticated;
