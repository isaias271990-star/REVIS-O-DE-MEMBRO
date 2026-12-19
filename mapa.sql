-- Mapa vivo da Missão: localização de cada distrito. Executar UMA vez no SQL Editor.
alter table public.distritos
  add column lat double precision check (lat between -19 and -4),
  add column lng double precision check (lng between 11 and 25);
grant insert (lat, lng) on public.distritos to authenticated;
grant update (lat, lng) on public.distritos to authenticated;
notify pgrst, 'reload schema';
