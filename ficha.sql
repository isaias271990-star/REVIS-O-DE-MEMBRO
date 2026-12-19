-- Ficha completa do membro. Executar UMA vez no SQL Editor (depois de membros.sql).
alter table public.membros
  add column data_batismo date check (data_batismo <= current_date),
  add column voto text check (length(voto) <= 200),
  add column pastor_oficiante text check (length(pastor_oficiante) <= 120),
  add column pai text check (length(pai) <= 120),
  add column mae text check (length(mae) <= 120),
  add column estado_civil text check (estado_civil in ('Solteiro(a)','Casado(a)','União de facto','Viúvo(a)','Divorciado(a)')),
  add column genero text check (genero in ('Masculino','Feminino')),
  add column local_nascimento text check (length(local_nascimento) <= 120),
  add column telefone text check (length(telefone) <= 30),
  add column email text check (length(email) <= 120),
  add column endereco text check (length(endereco) <= 250);

grant insert (data_batismo, voto, pastor_oficiante, pai, mae, estado_civil, genero,
              local_nascimento, telefone, email, endereco) on public.membros to authenticated;
grant update (data_batismo, voto, pastor_oficiante, pai, mae, estado_civil, genero,
              local_nascimento, telefone, email, endereco) on public.membros to authenticated;
