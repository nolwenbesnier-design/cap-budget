// Taux de change gratuits et sans clé : https://www.exchangerate-api.com/docs/free
import inclus from './taux-inclus.json'

const URL_TAUX = 'https://open.er-api.com/v6/latest/EUR'
const CLE = 'cap-budget:taux'
const UN_JOUR = 24 * 60 * 60 * 1000

export interface Taux {
  /** Valeur d'un euro dans chaque devise. */
  rates: Record<string, number>
  /** Date des taux chez le fournisseur, en millisecondes. */
  misAJour: number
  /** Moment du téléchargement, en millisecondes. */
  recu: number
  /** Vrai pour les taux livrés avec l'application. */
  inclus?: boolean
}

/** Dernier recours quand le service de taux est injoignable. Source : https://github.com/fawazahmed0/exchange-api */
const TAUX_INCLUS: Taux = { rates: inclus.rates, misAJour: new Date(`${inclus.date}T12:00:00`).getTime(), recu: 0, inclus: true }

export const DEVISES_PRINCIPALES = ['EUR', 'USD', 'MXN', 'COP', 'DOP', 'ARS', 'BRL', 'SRD']

function lireCache(): Taux | null {
  try {
    const taux = JSON.parse(localStorage.getItem(CLE) ?? 'null')
    return taux?.rates?.EUR ? taux : null
  } catch {
    return null
  }
}

/** Renvoie les taux du jour, sinon les derniers connus (ancien = true), sinon une erreur. */
export async function chargerTaux(maintenant = Date.now()): Promise<{ taux: Taux; ancien: boolean }> {
  const cache = lireCache()
  if (cache && maintenant - cache.recu < UN_JOUR) return { taux: cache, ancien: false }
  try {
    const reponse = await fetch(URL_TAUX, { signal: AbortSignal.timeout(10_000) })
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
    const json = await reponse.json()
    if (json.result !== 'success') throw new Error(json['error-type'] ?? 'réponse invalide')
    const taux: Taux = { rates: json.rates, misAJour: json.time_last_update_unix * 1000, recu: maintenant }
    try {
      localStorage.setItem(CLE, JSON.stringify(taux))
    } catch {
      // Stockage plein ou bloqué : les taux restent utilisables pour cette visite.
    }
    return { taux, ancien: false }
  } catch (erreur) {
    console.warn(erreur)
    return { taux: cache && cache.misAJour > TAUX_INCLUS.misAJour ? cache : TAUX_INCLUS, ancien: true }
  }
}

export const convertir = (montant: number, de: string, vers: string, rates: Record<string, number>) =>
  (montant / rates[de]) * rates[vers]

const noms = new Intl.DisplayNames('fr', { type: 'currency' })

export function nomDevise(code: string) {
  try {
    return noms.of(code) ?? code
  } catch {
    return code
  }
}

export function listeDevises(rates: Record<string, number>) {
  const autres = Object.keys(rates)
    .filter((code) => !DEVISES_PRINCIPALES.includes(code))
    .sort((a, b) => nomDevise(a).localeCompare(nomDevise(b), 'fr'))
  return [...DEVISES_PRINCIPALES.filter((code) => rates[code]), ...autres]
}
