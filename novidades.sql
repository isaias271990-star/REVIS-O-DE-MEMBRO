-- Novidades: palavra-passe, registo de alterações, qualidade dos dados e relatório.
-- Executar UMA vez no SQL Editor (precisa de equipa.sql e ficha.sql já executados). Pode repetir sem problema.

-- 1) Palavras-passe: o administrador define uma palavra-passe temporária a uma conta
create or replace function public.redefinir_senha(p_email text, p_senha text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.e_admin() then raise exception 'sem permissao'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'A palavra-passe precisa de 8 ou mais caracteres'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf', 10)), updated_at = now()
   where lower(email) = lower(trim(p_email));
  if not found then raise exception 'Conta não encontrada'; end if;
end $$;

-- 2) Registo de alterações (quem mudou o quê). Só o administrador consulta.
create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  quem text,
  tabela text not null,
  operacao text not null,
  registo text,
  distrito text,
  antes jsonb,
  depois jsonb
);
create index if not exists auditoria_quando on public.auditoria (id desc);
alter table public.auditoria enable row level security;
revoke all on public.auditoria from anon, authenticated;

create or replace function public.registar_alteracao() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a jsonb; d jsonb; dist text; reg text; novo jsonb; velho jsonb;
begin
  if TG_OP = 'INSERT' then a := null; d := to_jsonb(NEW);
  elsif TG_OP = 'DELETE' then a := to_jsonb(OLD); d := null;
  else
    a := to_jsonb(OLD); d := to_jsonb(NEW);
    select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into novo
      from jsonb_each(d) e where a -> e.key is distinct from e.value;
    select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into velho
      from jsonb_each(a) e where d -> e.key is distinct from e.value;
    if novo = '{}'::jsonb then return NEW; end if;
    a := velho; d := novo;
  end if;
  if TG_TABLE_NAME = 'igrejas' then
    reg := coalesce(NEW.id, OLD.id); dist := coalesce(NEW.distrito, OLD.distrito);
  elsif TG_TABLE_NAME = 'distritos' then
    reg := coalesce(NEW.distrito, OLD.distrito); dist := reg;
  else
    reg := coalesce(NEW.id, OLD.id)::text;
    select i.distrito into dist from public.igrejas i where i.id = coalesce(NEW.igreja_id, OLD.igreja_id);
  end if;
  insert into public.auditoria (quem, tabela, operacao, registo, distrito, antes, depois)
  values (coalesce(auth.jwt() ->> 'email', 'sistema'), TG_TABLE_NAME, TG_OP, reg, dist, a, d);
  return coalesce(NEW, OLD);
end $$;

drop trigger if exists audit_igrejas on public.igrejas;
create trigger audit_igrejas after insert or update or delete on public.igrejas
  for each row execute function public.registar_alteracao();
drop trigger if exists audit_membros on public.membros;
create trigger audit_membros after insert or update or delete on public.membros
  for each row execute function public.registar_alteracao();
drop trigger if exists audit_distritos on public.distritos;
create trigger audit_distritos after insert or update or delete on public.distritos
  for each row execute function public.registar_alteracao();

create or replace function public.alteracoes(p_distrito text default null, p_antes bigint default null, p_limite int default 150)
returns table (id bigint, quando timestamptz, quem text, tabela text, operacao text, registo text, distrito text, antes jsonb, depois jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.e_admin() then raise exception 'sem permissao'; end if;
  return query
    select a.id, a.quando, a.quem, a.tabela, a.operacao, a.registo, a.distrito, a.antes, a.depois
      from public.auditoria a
     where (p_distrito is null or a.distrito = p_distrito) and (p_antes is null or a.id < p_antes)
     order by a.id desc limit least(greatest(p_limite, 1), 500);
end $$;

-- 3) Qualidade dos dados (respeitam as permissões de cada pessoa)
create or replace function public.norm_nome(t text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(btrim(translate(coalesce(t, ''),
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn')), '\s+', ' ', 'g'));
$$;

create or replace function public.repetidos(p_distrito text default null)
returns table (chave text, nome text, membro_id uuid, igreja_id text, igreja text, distrito text, estado text, pai text, mae text, forca text)
language sql stable security invoker set search_path = '' as $$
  with m as (
    select mb.id, mb.nome, mb.igreja_id, i.nome as igreja, i.distrito, mb.estado, mb.pai, mb.mae, public.norm_nome(mb.nome) as k
      from public.membros mb join public.igrejas i on i.id = mb.igreja_id
     where p_distrito is null or i.distrito = p_distrito),
  g as (select k from m group by k having count(*) > 1)
  select m.k, m.nome, m.id, m.igreja_id, m.igreja, m.distrito, m.estado, m.pai, m.mae,
         case when m.pai is not null and exists (
                select 1 from m m2 where m2.k = m.k and m2.id <> m.id
                   and public.norm_nome(m2.pai) = public.norm_nome(m.pai)
                   and public.norm_nome(m2.mae) = public.norm_nome(m.mae))
              then 'Provável' else 'Possível' end
    from m join g on g.k = m.k
   order by m.k, m.distrito, m.igreja
   limit 2000;
$$;

create or replace function public.fichas_em_falta(p_distrito text default null)
returns table (igreja_id text, igreja text, distrito text, total bigint, completas bigint,
               sem_batismo bigint, sem_genero bigint, sem_estado_civil bigint, sem_pai bigint, sem_mae bigint, sem_nascimento bigint)
language sql stable security invoker set search_path = '' as $$
  select i.id, i.nome, i.distrito, count(*),
         count(*) filter (where m.data_batismo is not null and m.genero is not null and m.estado_civil is not null
                            and m.pai is not null and m.mae is not null and m.local_nascimento is not null),
         count(*) filter (where m.data_batismo is null), count(*) filter (where m.genero is null),
         count(*) filter (where m.estado_civil is null), count(*) filter (where m.pai is null),
         count(*) filter (where m.mae is null), count(*) filter (where m.local_nascimento is null)
    from public.membros m join public.igrejas i on i.id = m.igreja_id
   where m.estado <> 'Falecido' and (p_distrito is null or i.distrito = p_distrito)
   group by i.id, i.nome, i.distrito, i.ordem
   order by i.distrito, i.ordem, i.nome;
$$;

-- 4) Relatório oficial: membros por estado
create or replace function public.membros_por_estado(p_distrito text default null)
returns table (estado text, total bigint)
language sql stable security invoker set search_path = '' as $$
  select m.estado, count(*) from public.membros m join public.igrejas i on i.id = m.igreja_id
   where p_distrito is null or i.distrito = p_distrito
   group by m.estado order by 2 desc;
$$;

revoke all on function public.redefinir_senha(text, text), public.alteracoes(text, bigint, int),
  public.norm_nome(text), public.repetidos(text), public.fichas_em_falta(text), public.membros_por_estado(text),
  public.registar_alteracao() from public, anon;
grant execute on function public.redefinir_senha(text, text), public.alteracoes(text, bigint, int),
  public.norm_nome(text), public.repetidos(text), public.fichas_em_falta(text), public.membros_por_estado(text) to authenticated;
notify pgrst, 'reload schema';
