-- Repara as permissoes dos campos da ficha do membro. Pode ser corrido varias vezes sem problema.
grant insert (igreja_id, nome, estado, data_batismo, voto, pastor_oficiante, pai, mae, estado_civil, genero,
              local_nascimento, telefone, email, endereco) on public.membros to authenticated;
grant update (nome, estado, data_batismo, voto, pastor_oficiante, pai, mae, estado_civil, genero,
              local_nascimento, telefone, email, endereco) on public.membros to authenticated;
notify pgrst, 'reload schema';
