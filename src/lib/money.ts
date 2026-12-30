// Les montants en euros sont toujours des nombres entiers de centimes.

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export const formatEuros = (centimes: number) => euros.format(centimes / 100)

export function formatDevise(montant: number, devise: string) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise, currencyDisplay: 'code' }).format(montant)
}

/** Lit un nombre tapé à la française (« 1 234,56 ») ou avec un point. Renvoie null si ce n'est pas un nombre. */
export function lireNombre(texte: string): number | null {
  const propre = texte.replace(/[\s€]/g, '').replace(',', '.')
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(propre)) return null
  return Number(propre)
}

/** Lit un montant en euros et le renvoie en centimes. */
export function lireCentimes(texte: string): number | null {
  const nombre = lireNombre(texte)
  if (nombre === null || Math.abs(nombre) > 1e9) return null
  return Math.round(nombre * 100)
}

export const versChamp = (centimes: number) => (centimes / 100).toFixed(2).replace('.', ',')
