// Le choix vaut pour une personne sur un appareil : le micro s'autorise appareil par appareil.
const cle = (personne: string) => `cap-budget:dictee:${personne}`

/** true ou false selon le choix fait, null s'il reste à faire. */
export function dicteeEnregistree(personne: string): boolean | null {
  try {
    const valeur = localStorage.getItem(cle(personne))
    return valeur === null ? null : valeur === 'oui'
  } catch {
    return null
  }
}

export function enregistrerDictee(personne: string, active: boolean) {
  try {
    localStorage.setItem(cle(personne), active ? 'oui' : 'non')
  } catch {
    // Stockage bloqué : le choix vaut pour cette visite.
  }
}
