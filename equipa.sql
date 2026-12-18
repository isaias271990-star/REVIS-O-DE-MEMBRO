-- Gestão da equipa: registo livre, acesso só depois de aprovado. Executar UMA vez no SQL Editor.
alter table public.utilizadores add column if not exists admin boolean not null default false;

-- Deixa de ser preciso código de convite: qualquer pessoa pode criar conta,
-- mas só vê dados depois de o administrador a aprovar.
drop trigger if exists validar_registo on auth.users;

-- Administradores principais
insert into public.utilizadores (email, distrito, admin) values
  ('ijoao@alasd.adventist.org', null, true),
  ('isaias271990@gmail.com', null, true)
on conflict (email) do update set admin = true, distrito = null;

create function public.e_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.utilizadores u
    where lower(u.email) = lower(auth.jwt() ->> 'email') and u.admin);
$$;

-- Quem sou eu: aprovado? administrador?
create function public.eu() returns table (aprovado boolean, admin boolean)
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.utilizadores u where lower(u.email) = lower(auth.jwt() ->> 'email')),
         public.e_admin();
$$;

-- Lista da equipa (só administradores): aprovados e pedidos pendentes
create function public.equipa() returns table (email text, distrito text, admin boolean, estado text, criado timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.e_admin() then raise exception 'sem permissao'; end if;
  return query
    select u.email, u.distrito, u.admin, 'aprovado'::text, null::timestamptz from public.utilizadores u
    union all
    select a.email::text, null::text, false, 'pendente'::text, a.created_at from auth.users a
      where a.email is not null and not exists (select 1 from public.utilizadores u where lower(u.email) = lower(a.email))
    order by 4 desc, 1;
end $$;

-- Aprovar ou alterar o acesso. Distrito null = sede (todos os distritos)
create function public.aprovar(p_email text, p_distrito text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.e_admin() then raise exception 'sem permissao'; end if;
  if p_distrito is not null and not exists (select 1 from public.igrejas where distrito = p_distrito) then
    raise exception 'Distrito não existe'; end if;
  insert into public.utilizadores (email, distrito) values (lower(trim(p_email)), p_distrito)
  on conflict (email) do update set distrito = excluded.distrito;
end $$;

-- Retirar o acesso e apagar a conta (a pessoa terá de se registar de novo)
create function public.remover(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.e_admin() then raise exception 'sem permissao'; end if;
  if lower(trim(p_email)) = lower(auth.jwt() ->> 'email') then raise exception 'Não pode remover a sua própria conta'; end if;
  delete from public.utilizadores where lower(email) = lower(trim(p_email));
  delete from auth.users where lower(email) = lower(trim(p_email));
end $$;

revoke all on function public.e_admin(), public.eu(), public.equipa(), public.aprovar(text, text), public.remover(text) from public, anon;
grant execute on function public.eu(), public.equipa(), public.aprovar(text, text), public.remover(text) to authenticated;
