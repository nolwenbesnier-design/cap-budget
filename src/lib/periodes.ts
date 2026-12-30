import { formatDate, versDate, versIso } from './dates'

export type Periode = 'semaine' | 'mois' | 'annee'

export interface Tranche {
  debut: string
  fin: string
  /** Texte court sous l'axe. */
  court: string
  /** Texte complet pour le détail et le tableau. */
  long: string
}

export interface Intervalle {
  debut: string
  fin: string
  titre: string
  tranches: Tranche[]
}

/** Découpe la semaine, le mois ou l'année qui contient la date donnée. */
export function decouper(periode: Periode, ancre: string): Intervalle {
  const d = versDate(ancre)
  const annee = d.getFullYear()
  const mois = d.getMonth()

  if (periode === 'annee') {
    const tranches = Array.from({ length: 12 }, (_, m) => {
      const debut = versIso(new Date(annee, m, 1))
      return {
        debut,
        fin: versIso(new Date(annee, m + 1, 0)),
        court: formatDate(debut, { month: 'narrow' }),
        long: formatDate(debut, { month: 'long', year: 'numeric' }),
      }
    })
    return { debut: `${annee}-01-01`, fin: `${annee}-12-31`, titre: String(annee), tranches }
  }

  const premier = periode === 'mois' ? new Date(annee, mois, 1) : new Date(annee, mois, d.getDate() - ((d.getDay() + 6) % 7))
  const nombre = periode === 'mois' ? new Date(annee, mois + 1, 0).getDate() : 7
  const tranches = Array.from({ length: nombre }, (_, i) => {
    const iso = versIso(new Date(premier.getFullYear(), premier.getMonth(), premier.getDate() + i))
    return {
      debut: iso,
      fin: iso,
      court: periode === 'mois' ? String(i + 1) : formatDate(iso, { weekday: 'short' }),
      long: formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }),
    }
  })
  const debut = tranches[0].debut
  const fin = tranches[nombre - 1].fin
  const titre =
    periode === 'mois'
      ? formatDate(debut, { month: 'long', year: 'numeric' })
      : `${formatDate(debut, { day: 'numeric', month: 'short' })} – ${formatDate(fin, { day: 'numeric', month: 'short' })}`
  return { debut, fin, titre, tranches }
}

export function decaler(periode: Periode, ancre: string, sens: 1 | -1) {
  const d = versDate(ancre)
  if (periode === 'semaine') return versIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * sens))
  if (periode === 'mois') return versIso(new Date(d.getFullYear(), d.getMonth() + sens, 1))
  return versIso(new Date(d.getFullYear() + sens, 0, 1))
}
