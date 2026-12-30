// Applique la vraie migration dans une base Postgres locale et vérifie que
// deux comptes sont bien séparés.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, test } from 'vitest'

const ALICE = '00000000-0000-0000-0000-00000000000a'
const BOB = '00000000-0000-0000-0000-00000000000b'
const db = new PGlite()

/** Exécute une requête comme le ferait Supabase pour la personne connectée. */
const enTantQue = (role: 'authenticated' | 'anon', id: string, sql: string) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [id])
    await tx.exec(`set local role ${role}`)
    return tx.query<Record<string, unknown>>(sql)
  })

const ajouter = (champs: string) =>
  `insert into public.operations (type, source, montant, date) values (${champs}) returning id`

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    insert into auth.users values ('${ALICE}'), ('${BOB}');
  `)
  await db.exec(readFileSync(new URL('../supabase/migrations/0001_operations.sql', import.meta.url), 'utf8'))
  await enTantQue('authenticated', ALICE, ajouter(`'depart', 'compte', 10000, '2026-12-01'`))
})

test('un deuxième compte ne voit, ne modifie et ne supprime rien du premier', async () => {
  expect((await enTantQue('authenticated', ALICE, 'select * from public.operations')).rows).toHaveLength(1)
  expect((await enTantQue('authenticated', BOB, 'select * from public.operations')).rows).toHaveLength(0)
  expect((await enTantQue('authenticated', BOB, 'update public.operations set montant = 1 returning id')).rows).toHaveLength(0)
  expect((await enTantQue('authenticated', BOB, 'delete from public.operations returning id')).rows).toHaveLength(0)
})

test('personne ne peut écrire au nom de quelqu’un d’autre', async () => {
  await expect(
    enTantQue('authenticated', BOB, `insert into public.operations (user_id, type, source, montant, date) values ('${ALICE}', 'gain', 'compte', 1, '2026-12-01')`),
  ).rejects.toThrow(/row-level security/)
})

test('sans connexion, la table est fermée', async () => {
  await expect(enTantQue('anon', '', 'select * from public.operations')).rejects.toThrow(/permission denied/)
})

test('la base refuse les opérations incohérentes', async () => {
  const refuse = (champs: string) => expect(enTantQue('authenticated', ALICE, ajouter(champs))).rejects.toThrow(/constraint/)
  await refuse(`'depense', 'compte', -5, '2026-12-01'`)
  await refuse(`'retrait', 'compte', 5, '2026-12-01'`)
  await refuse(`'gain', null, 5, '2026-12-01'`)
  await refuse(`'depart', 'compte', 5, '2026-12-01'`)
})
