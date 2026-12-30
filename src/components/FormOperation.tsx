import { useState, type FormEvent } from 'react'
import { useBudget } from '../budget'
import { aujourdhui } from '../lib/dates'
import { lireCentimes, versChamp } from '../lib/money'
import {
  CATEGORIES_DEPENSE,
  CATEGORIES_GAIN,
  NOMS_SOURCE,
  NOMS_TYPE,
  type Operation,
  type Source,
  type TypeOperation,
} from '../lib/operations'
import { Choix } from './Choix'
import { Fenetre } from './Fenetre'

const TYPES = { depense: 'Dépense', gain: 'Gain', retrait: 'Retrait', depot: 'Dépôt' }

/** Ajoute une opération, ou modifie celle qui est donnée. */
export function FormOperation({ operation, onFermer }: { operation?: Operation; onFermer: () => void }) {
  const { ajouter, modifier, supprimer } = useBudget()
  const [type, setType] = useState<TypeOperation>(operation?.type ?? 'depense')
  const [montant, setMontant] = useState(operation ? versChamp(operation.montant) : '')
  const [date, setDate] = useState(operation?.date ?? aujourdhui())
  const [source, setSource] = useState<Source>(operation?.source ?? 'compte')
  const [categorie, setCategorie] = useState(operation?.categorie ?? '')
  const [note, setNote] = useState(operation?.note ?? '')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [confirmer, setConfirmer] = useState(false)

  const ajustement = type === 'depart' || type === 'correction'
  const transfert = type === 'retrait' || type === 'depot'
  const categories = type === 'gain' ? CATEGORIES_GAIN : CATEGORIES_DEPENSE

  async function executer(action: () => Promise<void>) {
    setOccupe(true)
    setErreur('')
    try {
      await action()
      onFermer()
    } catch (e) {
      console.error(e)
      setErreur('L’enregistrement a échoué. Vérifie ta connexion et réessaie.')
      setOccupe(false)
    }
  }

  function envoyer(e: FormEvent) {
    e.preventDefault()
    const centimes = lireCentimes(montant)
    if (centimes === null || (!ajustement && centimes <= 0)) {
      setErreur('Écris un montant valide, par exemple 12,50.')
      return
    }
    const champs = {
      type,
      montant: centimes,
      date,
      source: transfert ? null : source,
      categorie: transfert || ajustement ? null : categories.includes(categorie) ? categorie : categories[0],
      note: note.trim(),
    }
    void executer(() => (operation ? modifier({ ...champs, id: operation.id }) : ajouter([champs])))
  }

  return (
    <Fenetre titre={operation ? `Modifier : ${NOMS_TYPE[operation.type].toLowerCase()}` : 'Ajouter'} onFermer={onFermer}>
      <form onSubmit={envoyer}>
        {!ajustement && <Choix nom="Type d’opération" options={TYPES} valeur={type as keyof typeof TYPES} onChange={setType} />}
        {type === 'retrait' && <p className="aide">Du compte vers le liquide. Le total ne change pas.</p>}
        {type === 'depot' && <p className="aide">Du liquide vers le compte. Le total ne change pas.</p>}
        <label className="champ">
          {type === 'correction' ? 'Montant ajouté ou retiré (€)' : 'Montant (€)'}
          <input autoFocus inputMode={ajustement ? 'text' : 'decimal'} value={montant} onChange={(e) => setMontant(e.target.value)} placeholder="0,00" />
        </label>
        {!transfert && !ajustement && (
          <>
            <Choix nom="Source" options={NOMS_SOURCE} valeur={source} onChange={setSource} />
            <label className="champ">
              Catégorie
              <select value={categories.includes(categorie) ? categorie : categories[0]} onChange={(e) => setCategorie(e.target.value)}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <label className="champ">
          Date
          <input type="date" required max={aujourdhui()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="champ">
          Note (facultatif)
          <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {erreur && <p role="alert" className="erreur">{erreur}</p>}
        <button className="principal" disabled={occupe}>
          Enregistrer
        </button>
        {operation && operation.type !== 'depart' && (
          <button
            type="button"
            className="danger"
            disabled={occupe}
            onClick={() => (confirmer ? void executer(() => supprimer(operation.id)) : setConfirmer(true))}
          >
            {confirmer ? 'Confirmer la suppression' : 'Supprimer'}
          </button>
        )}
      </form>
    </Fenetre>
  )
}
