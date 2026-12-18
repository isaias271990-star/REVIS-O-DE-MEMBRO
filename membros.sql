-- Pastores dos distritos e lista de membros. Executar UMA vez no SQL Editor.
create table public.distritos (
  distrito text primary key,
  pastor text check (length(pastor) <= 120)
);
alter table public.distritos enable row level security;
revoke all on public.distritos from anon, authenticated;
grant select on public.distritos to authenticated;
grant insert (distrito, pastor) on public.distritos to authenticated;
grant update (pastor) on public.distritos to authenticated;
create policy acesso on public.distritos for all to authenticated
  using (public.pode_aceder(distrito)) with check (public.pode_aceder(distrito));

create table public.membros (
  id uuid primary key default gen_random_uuid(),
  igreja_id text not null references public.igrejas(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 120),
  estado text not null default 'Activo'
    check (estado in ('Activo','Transferido','Falecido','Paradeiro desconhecido')),
  criado timestamptz not null default now()
);
create index membros_igreja on public.membros (igreja_id);
alter table public.membros enable row level security;
revoke all on public.membros from anon, authenticated;
grant select, delete on public.membros to authenticated;
grant insert (igreja_id, nome, estado) on public.membros to authenticated;
grant update (nome, estado) on public.membros to authenticated;
-- Cada pessoa só vê e altera os nomes das igrejas a que tem acesso
create policy acesso on public.membros for all to authenticated
  using (exists (select 1 from public.igrejas i where i.id = igreja_id and public.pode_aceder(i.distrito)))
  with check (exists (select 1 from public.igrejas i where i.id = igreja_id and public.pode_aceder(i.distrito)));
