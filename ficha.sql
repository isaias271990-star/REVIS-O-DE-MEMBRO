-- Ficha completa do membro. Pode ser corrido varias vezes: cria so os campos que faltam.
alter table public.membros
  add column if not exists data_nascimento date check (data_nascimento between date '1900-01-01' and current_date),
  add column if not exists data_batismo date check (data_batismo <= current_date),
  add column if not exists voto text check (length(voto) <= 200),
  add column if not exists pastor_oficiante text check (length(pastor_oficiante) <= 120),
  add column if not exists pai text check (length(pai) <= 120),
  add column if not exists mae text check (length(mae) <= 120),
  add column if not exists estado_civil text check (estado_civil in ('Solteiro(a)','Casado(a)','União de facto','Viúvo(a)','Divorciado(a)')),
  add column if not exists genero text check (genero in ('Masculino','Feminino')),
  add column if not exists local_nascimento text check (length(local_nascimento) <= 120),
  add column if not exists telefone text check (length(telefone) <= 30),
  add column if not exists email text check (length(email) <= 120),
  add column if not exists endereco text check (length(endereco) <= 250);

grant insert (igreja_id, nome, estado, data_nascimento, data_batismo, voto, pastor_oficiante, pai, mae, estado_civil, genero,
              local_nascimento, telefone, email, endereco) on public.membros to authenticated;
grant update (nome, estado, data_nascimento, data_batismo, voto, pastor_oficiante, pai, mae, estado_civil, genero,
              local_nascimento, telefone, email, endereco) on public.membros to authenticated;
notify pgrst, 'reload schema';
