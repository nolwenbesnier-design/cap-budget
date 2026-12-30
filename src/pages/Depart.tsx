import { useState, type FormEvent } from 'react'
import { useBudget } from '../budget'
import { aujourdhui } from '../lib/dates'
import { lireCentimes } from '../lib/money'
import type { Source } from '../lib/operations'

export function Depart() {
  const { ajouter } = useBudget()
  const [liquide, setLiquide] = useState('')
  const [compte, setCompte] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    const montants: Record<Source, number | null> = {
      liquide: lireCentimes(liquide || '0'),
      compte: lireCentimes(compte || '0'),
    }
    if (montants.liquide === null || montants.liquide < 0 || montants.compte === null) {
      setErreur('Écris des montants valides, par exemple 250 ou 12,50.')
      return
    }
    const depart = (source: Source, montant: number) =>
      ({ type: 'depart', source, montant, categorie: null, note: '', date: aujourdhui() }) as const
    setOccupe(true)
    try {
      await ajouter([depart('liquide', montants.liquide), depart('compte', montants.compte)])
    } catch (e) {
      console.error(e)
      setErreur('L’enregistrement a échoué. Vérifie ta connexion et réessaie.')
      setOccupe(false)
    }
  }

  return (
    <>
      <h1>Bienvenue</h1>
      <p>Combien as-tu aujourd’hui ? Regarde ton porte-monnaie et le solde affiché par ta banque.</p>
      <form className="carte" onSubmit={envoyer}>
        <label className="champ">
          En liquide (€)
          <input inputMode="decimal" placeholder="0,00" value={liquide} onChange={(e) => setLiquide(e.target.value)} />
        </label>
        <label className="champ">
          Sur ton compte (€)
          <input placeholder="0,00" value={compte} onChange={(e) => setCompte(e.target.value)} />
        </label>
        {erreur && <p role="alert" className="erreur">{erreur}</p>}
        <button className="principal" disabled={occupe}>Commencer</button>
      </form>
      <p className="aide">Cap Budget ne se connecte jamais à ta banque et ne te demandera ni IBAN, ni numéro de carte, ni code.</p>
    </>
  )
}
