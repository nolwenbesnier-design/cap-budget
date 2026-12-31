import { describe, expect, test } from 'vitest'
import { analyserDictee } from '../src/lib/dictee'

const JOUR = '2026-12-31' // un jeudi
/** Résumé court : type, centimes, source, catégorie. */
const lire = (texte: string) =>
  analyserDictee(texte, JOUR).lignes.map(({ op }) => [op.type, op.montant, op.source, op.categorie].filter((v) => v !== null).join(' '))
const montants = (texte: string) => analyserDictee(`j'ai dépensé ${texte}`, JOUR).lignes.map((l) => l.op.montant)

test('une journée dictée sans ponctuation', () => {
  expect(
    lire("aujourd'hui j'ai gagné 50 € en liquide j'ai dépensé 12,50 € au restaurant avec ma carte et 20 € d'essence en liquide puis j'ai retiré 40 €"),
  ).toEqual(['gain 5000 liquide Autres', 'depense 1250 compte Alimentation', 'depense 2000 liquide Transport', 'retrait 4000'])
})

test.each([
  ['12,50 €', 1250], ['12.50 euros', 1250], ['12 € 50', 1250], ['12€50', 1250], ['12 euros 50 au café', 1250],
  ['12 euros et 5 centimes', 1205], ['80 centimes', 80], ['1 200 €', 120000], ['1\u202f200,50 €', 120050], ['1200 euros', 120000],
  ['douze euros cinquante', 1250], ['vingt et un euros', 2100], ['quatre-vingt-dix-sept euros', 9700], ['quatre-vingts euros', 8000],
  ['soixante-dix euros', 7000], ['cent quatre-vingt euros', 18000], ['mille deux cents euros', 120000], ['deux mille trois cent quatre euros', 230400],
  ['un euro', 100], ['20 au marché', 2000],
])('lit le montant « %s »', (texte, centimes) => expect(montants(texte)).toEqual([centimes]))

test('deux montants voisins restent séparés', () => {
  expect(montants('10 euros au marché 5 euros au café')).toEqual([1000, 500])
  expect(montants('10 euros 20 euros')).toEqual([1000, 2000])
  expect(montants('10 euros et 20 euros de bus')).toEqual([1000, 2000])
  expect(lire('un café à 3 euros un ticket de bus à 2 euros')).toEqual(['depense 300 compte Alimentation', 'depense 200 compte Transport'])
})

describe('sens de l’opération', () => {
  test.each([
    ['ma mère m’a donné 20 euros', 'gain 2000 compte Cadeau'],
    ["j'ai donné 20 euros à Paul", 'depense 2000 compte Autres'],
    ['ça m’a coûté 15 euros', 'depense 1500 compte Autres'],
    ['on m’a remboursé 30 euros', 'gain 3000 compte Remboursement'],
    ["j'ai remboursé 30 euros à Léa", 'depense 3000 compte Autres'],
    ["j'ai été payé 100 euros en espèces", 'gain 10000 liquide Salaire'],
    ["j'ai reçu mon salaire de 1500 euros sur mon compte", 'gain 150000 compte Salaire'],
    ["j'ai vendu mon vélo 80 euros en liquide", 'gain 8000 liquide Vente'],
    ["j'ai mis 50 euros sur mon compte", 'depot 5000'],
    ["j'ai mis 50 euros d'essence", 'depense 5000 compte Transport'],
    ["j'ai déposé 60 euros à la banque", 'depot 6000'],
    ["j'ai pris 40 euros au distributeur", 'retrait 4000'],
    ["j'ai retiré 40 euros en liquide", 'retrait 4000'],
    ['retire 20 euros du liquide', 'depense 2000 liquide Autres'],
    ['ajoute 20 euros au liquide', 'gain 2000 liquide Autres'],
    ['ajoute une dépense de 20 euros en liquide', 'depense 2000 liquide Autres'],
    ["j'ai fait les courses pour 45 euros", 'depense 4500 compte Alimentation'],
    ["j'ai acheté du pain et du lait pour 5 euros", 'depense 500 compte Alimentation'],
    ["j'ai dépensé 10 euros de pain et de lait", 'depense 1000 compte Alimentation'],
    ['retire 20 euros du compte', 'depense 2000 compte Autres'],
    ['dans le compte retire 20 euros', 'depense 2000 compte Autres'],
    ["j'ai retiré 20 euros du compte", 'retrait 2000'],
    ["j'ai eu 30 euros de ma grand-mère", 'gain 3000 compte Autres'],
    ["j'ai eu une amende de 30 euros", 'depense 3000 compte Autres'],
    ["je suis allé à Carrefour et j'ai payé 34 euros", 'depense 3400 compte Alimentation'],
    ['Loyer, 450 euros.', 'depense 45000 compte Logement'],
  ])('« %s »', (texte, attendu) => expect(lire(texte)).toEqual([attendu]))

  test('une liste avec le nom avant le prix', () => {
    expect(lire('courses 45 euros essence 60 euros salaire 1500 euros')).toEqual([
      'depense 4500 compte Alimentation', 'depense 6000 compte Transport', 'gain 150000 compte Salaire',
    ])
  })

  test('un verbe vaut pour les montants suivants', () => {
    expect(lire("j'ai gagné 50 euros et 10 euros de pourboire. J'ai dépensé 5 euros et 3 euros")).toEqual([
      'gain 5000 compte Autres', 'gain 1000 compte Salaire', 'depense 500 compte Autres', 'depense 300 compte Autres',
    ])
    expect(lire('dépensé 10 euros au café ma mère m’a donné 20 euros')).toEqual(['depense 1000 compte Alimentation', 'gain 2000 compte Cadeau'])
    expect(lire("j'ai dépensé 10 euros au marché. Essence, 40 euros")).toEqual(['depense 1000 compte Alimentation', 'depense 4000 compte Transport'])
  })
})

test('les dates', () => {
  const dates = (t: string) => analyserDictee(t, JOUR).lignes.map((l) => l.op.date)
  expect(dates("Hier, j'ai dépensé 10 euros et 5 euros. Aujourd'hui, 20 euros de courses")).toEqual(['2026-12-30', '2026-12-30', JOUR])
  expect(dates("avant-hier j'ai dépensé 10 euros")).toEqual(['2026-12-29'])
  expect(dates("lundi j'ai dépensé 10 euros")).toEqual(['2026-12-28'])
  expect(dates("j'ai dépensé 10 euros le 24 décembre")).toEqual(['2026-12-24'])
  expect(dates("j'ai dépensé 10 euros au marché, hier.")).toEqual(['2026-12-30'])
  expect(analyserDictee("j'ai dépensé 10 euros", '2027-01-01').lignes[0].op.date).toBe('2027-01-01')
  expect(analyserDictee("le 31 j'ai dépensé 10 euros", '2027-01-01').lignes[0].op.date).toBe('2026-12-31')
})

test('les notes gardent l’essentiel', () => {
  const note = (t: string) => analyserDictee(t, JOUR).lignes[0].op.note
  expect(note("j'ai dépensé 12 euros 50 au restaurant avec ma sœur en liquide")).toBe('Restaurant avec ma sœur')
  expect(note("Hier, j'ai payé 20 € d'essence par carte")).toBe('Essence')
  expect(note("j'ai dépensé 20 euros")).toBe('')
  expect(note("🙂 j'ai dépensé 20 euros au Marché")).toBe('Marché')
})

test('ce qui n’est pas une opération est signalé, jamais ajouté', () => {
  for (const texte of ['il me reste 40 euros', "j'ai 50 euros en liquide", "j'ai acheté du pain", "je n'ai pas dépensé 20 euros", "j'ai dépensé 20 dollars"]) {
    const { lignes, incompris } = analyserDictee(texte, JOUR)
    expect(lignes, texte).toEqual([])
    expect(incompris, texte).toHaveLength(1)
  }
  expect(analyserDictee('bonjour', JOUR)).toEqual({ lignes: [], incompris: [] })
  expect(analyserDictee('', JOUR)).toEqual({ lignes: [], incompris: [] })
  expect(lire("je n'ai rien gagné mais j'ai dépensé 5 euros")).toEqual(['depense 500 compte Autres'])
  expect(lire("j'ai mangé avec 3 amis à 20 heures pour 15 euros")).toEqual(['depense 1500 compte Alimentation'])
})

test('signale ce qui a été supposé', () => {
  const [a, b] = analyserDictee("20 euros. J'ai dépensé 5 euros en liquide", JOUR, 'liquide').lignes
  expect(a).toMatchObject({ douteux: true, sourceSupposee: true, op: { source: 'liquide' } })
  expect(b).toMatchObject({ douteux: false, sourceSupposee: false })
})
