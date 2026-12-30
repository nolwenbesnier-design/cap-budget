import { useState } from 'react'
import { ChoixDevise, MentionTaux, useTaux } from '../components/Devises'
import { formatDevise, lireNombre } from '../lib/money'
import { convertir } from '../lib/taux'

export function Convertisseur() {
  const etat = useTaux()
  const [montant, setMontant] = useState('100')
  const [de, setDe] = useState('EUR')
  const [vers, setVers] = useState('USD')
  const nombre = lireNombre(montant)
  const rates = etat.taux?.rates

  return (
    <>
      <h1>Convertisseur</h1>
      <section className="carte">
        <label className="champ">
          Montant
          <input inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
        </label>
        <ChoixDevise nom="De" valeur={de} taux={etat.taux} onChange={setDe} />
        <button
          type="button"
          className="discret"
          onClick={() => {
            setDe(vers)
            setVers(de)
          }}
        >
          Inverser les devises
        </button>
        {rates && <ChoixDevise nom="Vers" valeur={vers} taux={etat.taux} onChange={setVers} />}
        {rates && nombre !== null && (
          <output className="resultat">
            <strong>{formatDevise(convertir(nombre, de, vers, rates), vers)}</strong>
            <small>
              1 {de} = {convertir(1, de, vers, rates).toLocaleString('fr-FR', { maximumSignificantDigits: 6 })} {vers}
            </small>
          </output>
        )}
      </section>
      <MentionTaux {...etat} />
    </>
  )
}
