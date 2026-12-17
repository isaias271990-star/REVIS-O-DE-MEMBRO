-- Executar uma vez no Supabase: SQL Editor > New query > colar > Run

create table public.igrejas (
  id text primary key,
  distrito text not null,
  nome text not null,
  organizada boolean not null,
  acms integer not null check (acms >= 0),
  livro integer check (livro >= 0),
  ordem integer not null
);

-- Quem pode entrar. Distrito vazio = vê e edita todos (sede).
create table public.utilizadores (
  email text primary key,
  distrito text
);

alter table public.igrejas enable row level security;
alter table public.utilizadores enable row level security;

create function public.pode_aceder(d text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.utilizadores u
    where lower(u.email) = lower(auth.jwt() ->> 'email')
      and (u.distrito is null or u.distrito = d)
  );
$$;

revoke all on public.igrejas, public.utilizadores from anon, authenticated;
grant select on public.igrejas to authenticated;
grant update (livro) on public.igrejas to authenticated;  -- só o número do livro pode mudar

create policy ver on public.igrejas for select to authenticated
  using (public.pode_aceder(distrito));
create policy lancar on public.igrejas for update to authenticated
  using (public.pode_aceder(distrito)) with check (public.pode_aceder(distrito));
