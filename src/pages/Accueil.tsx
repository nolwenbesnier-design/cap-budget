import { useState, type FormEvent } from 'react'
import { useBudget } from '../budget'
import { Dictee } from '../components/Dictee'
import { Fenetre } from '../components/Fenetre'
import { FormOperation } from '../components/FormOperation'
import { LigneOperation } from '../components/LigneOperation'
import { aujourdhui } from '../lib/dates'
import { formatEuros, lireCentimes, versChamp } from '../lib/money'
import { NOMS_SOURCE, type Operation, type Source } from '../lib/operations'
import { trierRecentes } from './Historique'

export function Accueil() {
  const { operations, soldes, dictee, choisirDictee } = useBudget()
  const [dicter, setDicter] = useState(false)
  const [ajout, setAjout] = useState(false)
  const [edition, setEdition] = useState<Operation | null>(null)
  const [correction, setCorrection] = useState<Source | null>(null)
  const recentes = trierRecentes(operations.filter((op) => op.type !== 'depart')).slice(0, 5)

  return (
    <>
      <section className="total">
        <h1>Mon total</h1>
        <p className={soldes.total < 0 ? 'chiffre negatif' : 'chiffre'}>{formatEuros(soldes.total)}</p>
      </section>
      <div className="deux">
        {(Object.keys(NOMS_SOURCE) as Source[]).map((source) => (
          <section className="carte" key={source}>
            <h2>{NOMS_SOURCE[source]}</h2>
            <p className={soldes[source] < 0 ? 'solde negatif' : 'solde'}>{formatEuros(soldes[source])}</p>
            <button type="button" className="discret" onClick={() => setCorrection(source)} aria-label={`Corriger le solde : ${NOMS_SOURCE[source]}`}>
              Corriger
            </button>
          </section>
        ))}
      </div>
      <button type="button" className="principal grand" onClick={() => setAjout(true)}>
        Ajouter
      </button>
      {dictee && (
        <button type="button" className="secondaire grand" onClick={() => setDicter(true)}>
          Dicter ma journée
        </button>
      )}
      {dictee === null && (
        <section className="carte">
          <h2>Dicter au lieu d’écrire ?</h2>
          <p className="aide">Raconte tes gains et tes dépenses à voix haute, l’application les note pour toi. Tu peux changer d’avis dans Réglages.</p>
          <div className="deux">
            <button type="button" onClick={() => choisirDictee(false)}>Non merci</button>
            <button type="button" className="secondaire" onClick={() => choisirDictee(true)}>Activer</button>
          </div>
        </section>
      )}
      <section className="carte">
        <h2>Dernières opérations</h2>
        {recentes.length ? (
          <ul className="liste">
            {recentes.map((op) => (
              <LigneOperation key={op.id} op={op} onOuvrir={() => setEdition(op)} />
            ))}
          </ul>
        ) : (
          <p className="aide">Ajoute ton premier gain ou ta première dépense.</p>
        )}
      </section>
      {ajout && <FormOperation onFermer={() => setAjout(false)} />}
      {dicter && <Dictee onFermer={() => setDicter(false)} />}
      {edition && <FormOperation operation={edition} onFermer={() => setEdition(null)} />}
      {correction && <Correction source={correction} onFermer={() => setCorrection(null)} />}
    </>
  )
}

function Correction({ source, onFermer }: { source: Source; onFermer: () => void }) {
  const { soldes, ajouter } = useBudget()
  const [montant, setMontant] = useState(versChamp(soldes[source]))
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    const vrai = lireCentimes(montant)
    if (vrai === null) {
      setErreur('Écris un montant valide, par exemple 12,50.')
      return
    }
    const ecart = vrai - soldes[source]
    if (ecart === 0) return onFermer()
    setOccupe(true)
    try {
      await ajouter([{ type: 'correction', source, montant: ecart, categorie: null, note: '', date: aujourdhui() }])
      onFermer()
    } catch (e) {
      console.error(e)
      setErreur('L’enregistrement a échoué. Vérifie ta connexion et réessaie.')
      setOccupe(false)
    }
  }

  return (
    <Fenetre titre={`Corriger : ${NOMS_SOURCE[source].toLowerCase()}`} onFermer={onFermer}>
      <form onSubmit={envoyer}>
        <label className="champ">
          Vrai solde aujourd’hui (€)
          <input autoFocus value={montant} onChange={(e) => setMontant(e.target.value)} />
        </label>
        <p className="aide">La correction ne compte ni comme un gain ni comme une dépense.</p>
        {erreur && <p role="alert" className="erreur">{erreur}</p>}
        <button className="principal" disabled={occupe}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}
