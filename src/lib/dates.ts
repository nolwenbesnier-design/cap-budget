// Les dates sont des textes « AAAA-MM-JJ », sans heure ni fuseau horaire.

const deux = (n: number) => String(n).padStart(2, '0')

export const versIso = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`

export const aujourdhui = () => versIso(new Date())

export function versDate(iso: string) {
  const [annee, mois, jour] = iso.split('-').map(Number)
  return new Date(annee, mois - 1, jour)
}

export function formatDate(iso: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return versDate(iso).toLocaleDateString('fr-FR', options)
}
