import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { lireCentimes } from '../src/lib/money'
import { calculerSoldes, resumer, totalAu, type NouvelleOperation } from '../src/lib/operations'
import { decaler, decouper } from '../src/lib/periodes'
import { chargerTaux, convertir } from '../src/lib/taux'

const op = (o: Partial<NouvelleOperation>): NouvelleOperation => ({
  type: 'gain', source: 'compte', montant: 0, categorie: null, note: '', date: '2026-12-10', ...o,
})
const depart = op({ type: 'depart', montant: 10000 })

test('100 € moins un achat à 30 € laisse 70 €', () => {
  expect(calculerSoldes([depart, op({ type: 'depense', montant: 3000 })])).toEqual({ liquide: 0, compte: 7000, total: 7000 })
})

test('un retrait et un dépôt déplacent l’argent sans changer le total', () => {
  const retrait = op({ type: 'retrait', source: null, montant: 2000 })
  const depot = op({ type: 'depot', source: null, montant: 500 })
  expect(calculerSoldes([depart, retrait])).toEqual({ liquide: 2000, compte: 8000, total: 10000 })
  expect(calculerSoldes([depart, retrait, depot])).toEqual({ liquide: 1500, compte: 8500, total: 10000 })
})

test('le résumé ignore départ, retraits, dépôts et corrections', () => {
  const r = resumer(
    [
      depart,
      op({ type: 'gain', montant: 5000 }),
      op({ type: 'depense', montant: 1200, categorie: 'Transport' }),
      op({ type: 'depense', montant: 300, categorie: 'Inconnue' }),
      op({ type: 'depense', montant: 999, date: '2026-11-30' }),
      op({ type: 'retrait', source: null, montant: 2000 }),
      op({ type: 'correction', montant: -700 }),
    ],
    '2026-12-01', '2026-12-31',
  )
  expect([r.gains, r.depenses, r.difference]).toEqual([5000, 1500, 3500])
  expect([...r.parCategorie]).toEqual([['Transport', 1200], ['Autres', 300]])
})

test('le solde à une date ne compte pas les opérations suivantes', () => {
  const ops = [depart, op({ type: 'depense', montant: 1000, date: '2026-12-12' })]
  expect(totalAu(ops, '2026-12-11')).toBe(10000)
  expect(totalAu(ops, '2026-12-12')).toBe(9000)
})

test('lecture des montants', () => {
  expect(['12,50', '1 234,56', '0.1', '-5', '19,99 €'].map(lireCentimes)).toEqual([1250, 123456, 10, -500, 1999])
  expect(['', 'abc', '1,2,3', '1.234,56', '-'].map(lireCentimes)).toEqual([null, null, null, null, null])
})

test('découpage des périodes', () => {
  const semaine = decouper('semaine', '2027-01-01')
  expect([semaine.debut, semaine.fin]).toEqual(['2026-12-28', '2027-01-03'])
  expect(decouper('mois', '2028-02-10').tranches).toHaveLength(29)
  expect(decouper('annee', '2026-05-05').tranches[11].fin).toBe('2026-12-31')
  expect(decaler('mois', '2026-01-31', 1)).toBe('2026-02-01')
  expect(decaler('mois', '2026-01-31', -1)).toBe('2025-12-01')
})

test('conversion entre deux devises', () => {
  const rates = { EUR: 1, USD: 1.25, MXN: 20 }
  expect(convertir(25, 'USD', 'EUR', rates)).toBe(20)
  expect(convertir(25, 'USD', 'MXN', rates)).toBe(400)
})

const JOUR = 24 * 60 * 60 * 1000
beforeEach(() => {
  const memoire = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => memoire.get(k) ?? null,
    setItem: (k: string, v: string) => void memoire.set(k, v),
  })
})
afterEach(() => vi.unstubAllGlobals())

test('les taux sont gardés 24 h, puis les derniers connus servent de secours', async () => {
  const fetch = vi.fn(async () => Response.json({ result: 'success', time_last_update_unix: 4_000_000_000, rates: { EUR: 1, USD: 1.25 } }))
  vi.stubGlobal('fetch', fetch)
  expect((await chargerTaux(JOUR)).ancien).toBe(false)
  await chargerTaux(JOUR + JOUR - 1)
  expect(fetch).toHaveBeenCalledTimes(1)
  fetch.mockRejectedValue(new Error('hors ligne'))
  const secours = await chargerTaux(3 * JOUR)
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(secours.ancien).toBe(true)
  expect(secours.taux.rates.USD).toBe(1.25)
})

test('sans taux connus, les taux livrés avec l’application servent de secours', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('hors ligne')))
  const { taux, ancien } = await chargerTaux(JOUR)
  expect(ancien).toBe(true)
  expect(taux.inclus).toBe(true)
  expect(taux.rates.USD).toBeGreaterThan(0)
})
