import { useState } from 'react'
import { useBudget } from '../budget'
import { Choix } from '../components/Choix'
import { ChoixDevise, MentionTaux, useTaux } from '../components/Devises'
import { aujourdhui } from '../lib/dates'
import { formatDevise, formatEuros, lireNombre } from '../lib/money'
import { CATEGORIES_DEPENSE, NOMS_SOURCE, type Source } from '../lib/operations'
import { convertir } from '../lib/taux'

export function Simulateur() {
  const { soldes, ajouter } = useBudget()
  const etat = useTaux()
  const [article, setArticle] = useState('')
  const [prix, setPrix] = useState('')
  const [devise, setDevise] = useState('EUR')
  const [source, setSource] = useState<Source>('compte')
  const [categorie, setCategorie] = useState('Shopping')
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  const nombre = lireNombre(prix)
  const enEuros =
    nombre === null || nombre <= 0 ? null : devise === 'EUR' ? nombre : etat.taux && convertir(nombre, devise, 'EUR', etat.taux.rates)
  const cout = enEuros === null || enEuros > 1e9 ? null : Math.round(enEuros * 100)
  const reste = cout === null ? null : { source: soldes[source] - cout, total: soldes.total - cout }

  async function acheter() {
    if (cout === null) return
    const nom = article.trim() || 'Achat'
    setOccupe(true)
    setErreur('')
    try {
      await ajouter([
        {
          type: 'depense',
          source,
          montant: cout,
          categorie,
          note: devise === 'EUR' ? nom : `${nom} (${formatDevise(nombre!, devise)})`,
          date: aujourdhui(),
        },
      ])
      setMessage(`${nom} : ${formatEuros(cout)} ajouté à tes dépenses.`)
      setArticle('')
      setPrix('')
    } catch (e) {
      console.error(e)
      setErreur('L’enregistrement a échoué. Vérifie ta connexion et réessaie.')
    }
    setOccupe(false)
  }

  return (
    <>
      <h1>Et si j’achète ?</h1>
      <section className="carte">
        <label className="champ">
          Article
          <input maxLength={120} value={article} onChange={(e) => setArticle(e.target.value)} placeholder="Des baskets" />
        </label>
        <label className="champ">
          Prix
          <input
            inputMode="decimal"
            value={prix}
            placeholder="0,00"
            onChange={(e) => {
              setPrix(e.target.value)
              setMessage('')
            }}
          />
        </label>
        <ChoixDevise nom="Monnaie" valeur={devise} taux={etat.taux} onChange={setDevise} />
        <Choix nom="Payer avec" options={NOMS_SOURCE} valeur={source} onChange={setSource} />
        <label className="champ">
          Catégorie
          <select value={categorie} onChange={(e) => setCategorie(e.target.value)}>
            {CATEGORIES_DEPENSE.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </section>
      {message && <p role="status" className="carte">{message}</p>}
      {reste && cout !== null && (
        <section className="carte" aria-live="polite">
          <h2>Il te resterait</h2>
          {devise !== 'EUR' && <p className="aide">Prix en euros : environ {formatEuros(cout)}</p>}
          <div className="deux">
            <div>
              <small>{NOMS_SOURCE[source]}</small>
              <p className={reste.source < 0 ? 'solde negatif' : 'solde'}>{formatEuros(reste.source)}</p>
            </div>
            <div>
              <small>Total</small>
              <p className={reste.total < 0 ? 'solde negatif' : 'solde'}>{formatEuros(reste.total)}</p>
            </div>
          </div>
          {(reste.source < 0 || reste.total < 0) && (
            <p role="alert" className="alerte">
              Attention : {reste.source < 0 ? `il te manque ${formatEuros(-reste.source)} (${NOMS_SOURCE[source].toLowerCase()})` : 'ton total passerait sous zéro'}.
            </p>
          )}
          {erreur && <p role="alert" className="erreur">{erreur}</p>}
          <button type="button" className="principal" disabled={occupe} onClick={() => void acheter()}>
            Je l’ai acheté
          </button>
          <p className="aide">Rien n’est enregistré tant que tu n’appuies pas sur ce bouton.</p>
        </section>
      )}
      <MentionTaux {...etat} />
    </>
  )
}
