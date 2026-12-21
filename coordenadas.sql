-- Coordenadas de cada igreja ou grupo. Executar UMA vez no SQL Editor (com a tradução automática do navegador desligada).
alter table public.igrejas
  add column if not exists lat double precision check (lat between -19 and -4),
  add column if not exists lng double precision check (lng between 11 and 25);
grant update (lat, lng) on public.igrejas to authenticated;
notify pgrst, 'reload schema';
