import { useRef, useState } from 'react'
import { useBudget } from '../budget'
import { aujourdhui } from '../lib/dates'
import { analyserDictee, type Brouillon } from '../lib/dictee'
import { ecoutePossible, useEcoute } from '../lib/ecoute'
import { formatEuros } from '../lib/money'
import { calculerSoldes, NOMS_SOURCE, type Source } from '../lib/operations'
import { Choix } from './Choix'
import { Fenetre } from './Fenetre'
import { FormOperation } from './FormOperation'
import { LigneOperation } from './LigneOperation'

type Ligne = Brouillon & { cle: number }

/** Une pause dans la dictée vaut une nouvelle phrase, sauf si elle coupe un montant (« vingt… euros »). */
function assembler(avant: string, suite: string) {
  if (!avant.trim() || !suite) return avant + suite
  return avant.trimEnd() + (/^(?:euros?|€|centimes?)/i.test(suite) ? ' ' : '\n') + suite
}

/** Raconter sa journée, vérifier ce qui a été compris, puis tout enregistrer. */
export function Dictee({ onFermer }: { onFermer: () => void }) {
  const { soldes, ajouter } = useBudget()
  // « base » est acquis ; « session » est la phrase en train d'être dictée.
  const [base, setBase] = useState('')
  const [session, setSession] = useState('')
  const enCours = useRef('')
  const [lignes, setLignes] = useState<Ligne[] | null>(null)
  const [incompris, setIncompris] = useState<string[]>([])
  const [source, setSource] = useState<Source>('compte')
  const [edition, setEdition] = useState<Ligne | null>(null)
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  const ecoute = useEcoute(
    (texte) => {
      enCours.current = texte
      setSession(texte)
    },
    () => {
      const dit = enCours.current
      enCours.current = ''
      setBase((avant) => assembler(avant, dit))
      setSession('')
    },
  )
  const texte = assembler(base, session)

  function verifier() {
    const analyse = analyserDictee(texte, aujourdhui(), source)
    setLignes(analyse.lignes.map((l, cle) => ({ ...l, cle })))
    setIncompris(analyse.incompris)
    setErreur('')
  }

  function changerSource(choisie: Source) {
    setSource(choisie)
    setLignes((avant) => avant!.map((l) => (l.sourceSupposee ? { ...l, op: { ...l.op, source: choisie } } : l)))
  }

  async function enregistrer() {
    setOccupe(true)
    setErreur('')
    try {
      await ajouter(lignes!.map((l) => l.op))
      onFermer()
    } catch (e) {
      console.error(e)
      setErreur('L’enregistrement a échoué. Vérifie ta connexion et réessaie.')
      setOccupe(false)
    }
  }

  if (!lignes)
    return (
      <Fenetre titre="Dicter ma journée" onFermer={onFermer}>
        <p className="aide">Par exemple : « J’ai gagné 50 euros en liquide. J’ai dépensé 12 euros au restaurant par carte. »</p>
        {ecoutePossible && (
          <>
            <button
              type="button"
              className="micro"
              aria-pressed={ecoute.actif}
              aria-label={ecoute.actif ? 'Arrêter le micro' : 'Parler'}
              onClick={ecoute.actif ? ecoute.arreter : ecoute.demarrer}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3" />
              </svg>
            </button>
            <p className="etat" role="status">
              {ecoute.actif ? 'Je t’écoute… Touche pour arrêter.' : texte ? 'Touche pour continuer.' : 'Touche et parle.'}
            </p>
          </>
        )}
        {ecoute.erreur && <p role="alert" className="erreur">{ecoute.erreur}</p>}
        <label className="champ">
          {ecoutePossible ? 'Ce que j’ai entendu' : 'Touche ici, puis le micro de ton clavier'}
          <textarea rows={5} maxLength={5000} readOnly={ecoute.actif} value={texte} onChange={(e) => setBase(e.target.value)} />
        </label>
        <button type="button" className="principal" disabled={ecoute.actif || !texte.trim()} onClick={verifier}>
          Vérifier
        </button>
        {ecoutePossible && (
          <p className="aide">Ta voix est transcrite par ton navigateur (Google pour Chrome, Apple pour Safari). Cap Budget ne garde pas le son.</p>
        )}
      </Fenetre>
    )

  const apres = calculerSoldes(lignes.map((l) => l.op))
  return (
    <Fenetre titre="Vérifier" onFermer={onFermer}>
      {lignes.length ? (
        <>
          <p className="aide">Touche une ligne pour la corriger. Rien n’est encore enregistré.</p>
          <ul className="liste">
            {lignes.map((l) => (
              <LigneOperation key={l.cle} op={l.op} alerte={l.douteux ? 'À vérifier' : undefined} onOuvrir={() => setEdition(l)} />
            ))}
          </ul>
        </>
      ) : (
        <p>Aucun gain ni dépense trouvé. Dis un montant en euros, par exemple « j’ai dépensé 12 euros au café ».</p>
      )}
      {incompris.length > 0 && (
        <div className="alerte" role="alert">
          <p>Non ajouté, car pas compris :</p>
          <ul>
            {incompris.map((phrase, i) => (
              <li key={i}>« {phrase} »</li>
            ))}
          </ul>
        </div>
      )}
      {lignes.some((l) => l.sourceSupposee) && (
        <>
          <p className="aide">Quand je n’ai rien précisé, c’était avec :</p>
          <Choix nom="Source quand rien n’est précisé" options={NOMS_SOURCE} valeur={source} onChange={changerSource} />
        </>
      )}
      {lignes.length > 0 && (
        <p>
          Après :{' '}
          {(Object.keys(NOMS_SOURCE) as Source[]).map((s, i) => {
            const solde = soldes[s] + apres[s]
            return (
              <span key={s}>
                {i > 0 && ' · '}
                {NOMS_SOURCE[s]} <strong className={solde < 0 ? 'negatif' : undefined}>{formatEuros(solde)}</strong>
              </span>
            )
          })}
        </p>
      )}
      {erreur && <p role="alert" className="erreur">{erreur}</p>}
      {lignes.length > 0 && (
        <button type="button" className="principal" disabled={occupe} onClick={enregistrer}>
          {lignes.length > 1 ? `Enregistrer les ${lignes.length} opérations` : 'Enregistrer'}
        </button>
      )}
      <button type="button" disabled={occupe} onClick={() => setLignes(null)}>
        Revenir à la dictée
      </button>
      {edition && (
        <FormOperation
          brouillon={{
            op: edition.op,
            onValider: (op) =>
              setLignes((avant) => avant!.map((l) => (l.cle === edition.cle ? { ...l, op, sourceSupposee: false, douteux: false } : l))),
            onRetirer: () => setLignes((avant) => avant!.filter((l) => l.cle !== edition.cle)),
          }}
          onFermer={() => setEdition(null)}
        />
      )}
    </Fenetre>
  )
}
