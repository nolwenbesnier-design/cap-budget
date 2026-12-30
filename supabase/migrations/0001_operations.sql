-- Toutes les données de Cap Budget tiennent dans une table. Les soldes ne sont
-- pas stockés : ils se calculent en additionnant les opérations.

create table public.operations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('depart', 'gain', 'depense', 'retrait', 'depot', 'correction')),
  -- Vide pour un retrait ou un dépôt, qui touche les deux soldes.
  source text check (source in ('liquide', 'compte')),
  -- En centimes d'euro, pour éviter les erreurs d'arrondi.
  montant bigint not null check (abs(montant) <= 100000000000),
  categorie text check (char_length(categorie) <= 40),
  note text not null default '' check (char_length(note) <= 200),
  date date not null,
  created_at timestamptz not null default now(),

  check ((type in ('retrait', 'depot')) = (source is null)),
  check (type in ('depart', 'correction') or montant > 0)
);

create index operations_user_date on public.operations (user_id, date desc);

-- Un seul solde de départ par source et par personne.
create unique index operations_un_seul_depart on public.operations (user_id, source) where type = 'depart';

-- Chaque personne ne voit et ne modifie que ses propres lignes.
alter table public.operations enable row level security;

revoke all on public.operations from anon;
grant select, insert, update, delete on public.operations to authenticated;

create policy "Lire ses opérations" on public.operations
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Ajouter ses opérations" on public.operations
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Modifier ses opérations" on public.operations
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Supprimer ses opérations" on public.operations
  for delete to authenticated using ((select auth.uid()) = user_id);
