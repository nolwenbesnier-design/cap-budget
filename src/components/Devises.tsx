import { useEffect, useState } from 'react'
import { chargerTaux, listeDevises, nomDevise, type Taux } from '../lib/taux'

export function useTaux() {
  const [etat, setEtat] = useState<{ taux: Taux | null; ancien: boolean; erreur: boolean }>({ taux: null, ancien: false, erreur: false })
  useEffect(() => {
    let actif = true
    chargerTaux().then(
      ({ taux, ancien }) => actif && setEtat({ taux, ancien, erreur: false }),
      () => actif && setEtat({ taux: null, ancien: false, erreur: true }),
    )
    return () => {
      actif = false
    }
  }, [])
  return etat
}

export function ChoixDevise(props: { nom: string; valeur: string; taux: Taux | null; onChange: (code: string) => void }) {
  return (
    <label className="champ">
      {props.nom}
      <select value={props.valeur} onChange={(e) => props.onChange(e.target.value)}>
        {listeDevises(props.taux?.rates ?? { EUR: 1 }).map((code) => (
          <option key={code} value={code}>
            {code} – {nomDevise(code)}
          </option>
        ))}
      </select>
    </label>
  )
}

export function MentionTaux({ taux, ancien, erreur }: ReturnType<typeof useTaux>) {
  return (
    <div className="aide">
      {erreur && <p role="alert" className="erreur">Les taux de change sont indisponibles. Vérifie ta connexion et reviens plus tard.</p>}
      {taux && (
        <p>
          {ancien && 'Taux du jour indisponibles, voici les derniers connus. '}
          Taux du {new Date(taux.misAJour).toLocaleDateString('fr-FR', { dateStyle: 'long' })}, à titre indicatif : ta banque ou un
          bureau de change peut appliquer un autre montant.
        </p>
      )}
      {taux?.inclus ? (
        <a href="https://github.com/fawazahmed0/exchange-api" target="_blank" rel="noreferrer">Source des taux : exchange-api</a>
      ) : (
        <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates By Exchange Rate API</a>
      )}
    </div>
  )
}
