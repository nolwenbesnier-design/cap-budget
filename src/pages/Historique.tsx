import { useState } from 'react'
import { useBudget } from '../budget'
import { FormOperation } from '../components/FormOperation'
import { LigneOperation } from '../components/LigneOperation'
import { versChamp } from '../lib/money'
import { NOMS_SOURCE, NOMS_TYPE, type Operation, type Source, type TypeOperation } from '../lib/operations'

/** Les plus récentes d'abord ; le même jour, la dernière ajoutée d'abord. */
export function trierRecentes(ops: Operation[]) {
  return [...ops].reverse().sort((a, b) => b.date.localeCompare(a.date))
}

const simplifier = (texte: string) => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function Historique() {
  const { operations } = useBudget()
  const [recherche, setRecherche] = useState('')
  const [type, setType] = useState<TypeOperation | ''>('')
  const [source, setSource] = useState<Source | ''>('')
  const [mois, setMois] = useState('')
  const [edition, setEdition] = useState<Operation | null>(null)

  const mots = simplifier(recherche.trim())
  const visibles = trierRecentes(operations).filter((op) => {
    if (type && op.type !== type) return false
    // Un retrait ou un dépôt touche les deux soldes : il reste visible.
    if (source && op.source && op.source !== source) return false
    if (mois && !op.date.startsWith(mois)) return false
    return !mots || simplifier(`${op.note} ${op.categorie ?? ''} ${NOMS_TYPE[op.type]} ${versChamp(op.montant)}`).includes(mots)
  })

  return (
    <>
      <h1>Historique</h1>
      <input type="search" aria-label="Rechercher" placeholder="Rechercher" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      <div className="filtres">
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as TypeOperation | '')}>
          <option value="">Tous les types</option>
          {Object.entries(NOMS_TYPE).map(([cle, nom]) => (
            <option key={cle} value={cle}>{nom}</option>
          ))}
        </select>
        <select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value as Source | '')}>
          <option value="">Toute source</option>
          {Object.entries(NOMS_SOURCE).map(([cle, nom]) => (
            <option key={cle} value={cle}>{nom}</option>
          ))}
        </select>
        <input type="month" aria-label="Mois" value={mois} onChange={(e) => setMois(e.target.value)} />
      </div>
      <section className="carte">
        {visibles.length ? (
          <ul className="liste">
            {visibles.map((op) => (
              <LigneOperation key={op.id} op={op} onOuvrir={() => setEdition(op)} />
            ))}
          </ul>
        ) : (
          <p className="aide">Aucune opération ne correspond.</p>
        )}
      </section>
      {edition && <FormOperation operation={edition} onFermer={() => setEdition(null)} />}
    </>
  )
}
