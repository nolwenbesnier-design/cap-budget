export type Source = 'liquide' | 'compte'
export type TypeOperation = 'depart' | 'gain' | 'depense' | 'retrait' | 'depot' | 'correction'

export interface NouvelleOperation {
  type: TypeOperation
  /** null pour un retrait ou un dépôt, qui touche les deux soldes. */
  source: Source | null
  /** En centimes. Positif, sauf pour un solde de départ ou une correction. */
  montant: number
  categorie: string | null
  note: string
  /** AAAA-MM-JJ */
  date: string
}

export interface Operation extends NouvelleOperation {
  id: string
}

export interface Soldes {
  liquide: number
  compte: number
  total: number
}

export const NOMS_TYPE: Record<TypeOperation, string> = {
  depart: 'Solde de départ',
  gain: 'Gain',
  depense: 'Dépense',
  retrait: 'Retrait',
  depot: 'Dépôt',
  correction: 'Correction',
}

export const NOMS_SOURCE: Record<Source, string> = { liquide: 'Liquide', compte: 'Compte' }

/** L'ordre fixe la couleur de chaque catégorie dans le camembert. */
export const CATEGORIES_DEPENSE = ['Alimentation', 'Logement', 'Transport', 'Loisirs', 'Santé', 'Shopping', 'Voyage', 'Autres']
export const CATEGORIES_GAIN = ['Salaire', 'Aides', 'Remboursement', 'Vente', 'Cadeau', 'Autres']

/** Ce qu'une opération change sur chaque solde. */
export function effet(op: NouvelleOperation): { liquide: number; compte: number } {
  switch (op.type) {
    case 'retrait':
      return { liquide: op.montant, compte: -op.montant }
    case 'depot':
      return { liquide: -op.montant, compte: op.montant }
    default: {
      const signe = op.type === 'depense' ? -op.montant : op.montant
      return op.source === 'liquide' ? { liquide: signe, compte: 0 } : { liquide: 0, compte: signe }
    }
  }
}

export function calculerSoldes(ops: NouvelleOperation[]): Soldes {
  let liquide = 0
  let compte = 0
  for (const op of ops) {
    const e = effet(op)
    liquide += e.liquide
    compte += e.compte
  }
  return { liquide, compte, total: liquide + compte }
}

/** Seuls les gains et les dépenses comptent : ni retrait, ni dépôt, ni correction. */
export function resumer(ops: NouvelleOperation[], debut: string, fin: string) {
  let gains = 0
  let depenses = 0
  const parCategorie = new Map<string, number>()
  for (const op of ops) {
    if (op.date < debut || op.date > fin) continue
    if (op.type === 'gain') gains += op.montant
    if (op.type === 'depense') {
      depenses += op.montant
      const nom = op.categorie && CATEGORIES_DEPENSE.includes(op.categorie) ? op.categorie : 'Autres'
      parCategorie.set(nom, (parCategorie.get(nom) ?? 0) + op.montant)
    }
  }
  return { gains, depenses, difference: gains - depenses, parCategorie }
}

/** Solde total à la fin d'une journée. Le solde de départ compte quelle que soit la date. */
export function totalAu(ops: NouvelleOperation[], date: string) {
  return calculerSoldes(ops.filter((op) => op.type === 'depart' || op.date <= date)).total
}
