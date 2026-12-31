import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BudgetContext, type Budget } from './budget'
import { Fenetre } from './components/Fenetre'
import { ChoixTheme } from './components/Theme'
import { dicteeEnregistree, enregistrerDictee } from './lib/choixDictee'
import { calculerSoldes, type Operation } from './lib/operations'
import { stockageClaude } from './lib/stockageClaude'
import { stockageLocal, stockageSupabase, type Stockage } from './lib/stockage'
import { supabase } from './lib/supabase'
import logo from './logo.svg?inline'
import { Accueil } from './pages/Accueil'
import { Connexion, NouveauMotDePasse } from './pages/Connexion'
import { Convertisseur } from './pages/Convertisseur'
import { Depart } from './pages/Depart'
import { Graphiques } from './pages/Graphiques'
import { Historique } from './pages/Historique'
import { Simulateur } from './pages/Simulateur'

export function App() {
  if (import.meta.env.MODE === 'claude') return <AvecClaude />
  return supabase ? <AvecCompte client={supabase} /> : <ModeDemo />
}

function ModeDemo() {
  const stockage = useMemo(() => stockageLocal(), [])
  return <Application stockage={stockage} />
}

/** Version publiée sur claude.ai : données en ligne si le visiteur y a droit, sinon sur son appareil. */
function AvecClaude() {
  const stockage = useMemo(() => stockageClaude(), [])
  return <Application stockage={stockage} />
}

function AvecCompte({ client }: { client: NonNullable<typeof supabase> }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [recuperation, setRecuperation] = useState(false)
  const stockage = useMemo(() => stockageSupabase(client), [client])

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((evenement, nouvelle) => {
      if (evenement === 'PASSWORD_RECOVERY') setRecuperation(true)
      setSession(nouvelle)
    })
    return () => data.subscription.unsubscribe()
  }, [client])

  if (session === undefined) return <p className="attente">Chargement…</p>
  if (!session) return <Connexion client={client} />
  if (recuperation) return <NouveauMotDePasse client={client} onFini={() => setRecuperation(false)} />
  // La clé vide l'écran quand on change de compte.
  return (
    <Application
      key={session.user.id}
      personne={session.user.id}
      stockage={stockage}
      email={session.user.email}
      onDeconnexion={() => void client.auth.signOut({ scope: 'local' })}
    />
  )
}

const PAGES = {
  accueil: { nom: 'Accueil', icone: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z', Page: Accueil },
  historique: { nom: 'Historique', icone: 'M4 6h16M4 12h16M4 18h10', Page: Historique },
  simulateur: { nom: 'Simulateur', icone: 'M4 5h2l2 10h10l2-7H7M9 19h.01M17 19h.01', Page: Simulateur },
  convertisseur: { nom: 'Convertisseur', icone: 'M4 8h15l-4-4M20 16H5l4 4', Page: Convertisseur },
  graphiques: { nom: 'Graphiques', icone: 'M4 4v16h16M7 15l4-5 3 3 5-7', Page: Graphiques },
}

function Application(props: { stockage: Stockage; personne?: string; email?: string; onDeconnexion?: () => void }) {
  const { stockage, personne = 'appareil' } = props
  const [operations, setOperations] = useState<Operation[] | null>(null)
  const [erreur, setErreur] = useState(false)
  const [page, setPage] = useState<keyof typeof PAGES>('accueil')
  const [reglages, setReglages] = useState(false)
  const [dictee, setDictee] = useState(() => dicteeEnregistree(personne))

  const charger = useCallback(() => {
    setErreur(false)
    stockage.lister().then(setOperations, (e) => {
      console.error(e)
      setErreur(true)
    })
  }, [stockage])
  useEffect(charger, [charger])

  // Au retour sur l'application, reprend ce qui a été saisi sur un autre appareil.
  const ecritures = useRef(0)
  useEffect(() => {
    const relire = () => {
      if (document.visibilityState !== 'visible') return
      const debut = ecritures.current
      stockage.lister().then((ops) => {
        if (ecritures.current === debut) setOperations(ops)
      }, console.error)
    }
    document.addEventListener('visibilitychange', relire)
    return () => document.removeEventListener('visibilitychange', relire)
  }, [stockage])

  const budget = useMemo<Budget>(() => {
    const liste = operations ?? []
    return {
      operations: liste,
      soldes: calculerSoldes(liste),
      dictee,
      choisirDictee(active) {
        enregistrerDictee(personne, active)
        setDictee(active)
      },
      async ajouter(ops) {
        ecritures.current++
        const nouvelles = await stockage.ajouter(ops)
        setOperations((avant) => [...(avant ?? []), ...nouvelles])
      },
      async modifier(op) {
        ecritures.current++
        const modifiee = await stockage.modifier(op)
        setOperations((avant) => (avant ?? []).map((o) => (o.id === op.id ? modifiee : o)))
      },
      async supprimer(id) {
        ecritures.current++
        await stockage.supprimer(id)
        setOperations((avant) => (avant ?? []).filter((o) => o.id !== id))
      },
    }
  }, [operations, stockage, dictee, personne])

  if (erreur)
    return (
      <div className="attente">
        <p role="alert">Impossible de charger tes données. Vérifie ta connexion.</p>
        <button className="principal" onClick={charger}>Réessayer</button>
      </div>
    )
  if (!operations) return <p className="attente">Chargement…</p>

  const { Page } = PAGES[page]
  const pret = operations.some((op) => op.type === 'depart')
  return (
    <BudgetContext value={budget}>
      <header className="entete">
        <img src={logo} alt="" width="36" height="36" />
        <strong>Cap Budget</strong>
        <button type="button" className="discret" onClick={() => setReglages(true)}>
          Réglages
        </button>
      </header>
      {!supabase && <p className="demo">{stockage.mention?.() ?? 'Mode démo : tes données restent sur cet appareil.'}</p>}
      <main>{pret ? <Page /> : <Depart />}</main>
      {pret && (
        <nav aria-label="Navigation principale">
          {(Object.keys(PAGES) as (keyof typeof PAGES)[]).map((cle) => (
            <button key={cle} type="button" aria-current={cle === page ? 'page' : undefined} onClick={() => setPage(cle)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={PAGES[cle].icone} />
              </svg>
              {PAGES[cle].nom}
            </button>
          ))}
        </nav>
      )}
      {reglages && (
        <Fenetre titre="Réglages" onFermer={() => setReglages(false)}>
          <ChoixTheme />
          <label className="champ">
            Saisie par dictée
            <select value={dictee ? 'oui' : 'non'} onChange={(e) => budget.choisirDictee(e.target.value === 'oui')}>
              <option value="non">Désactivée</option>
              <option value="oui">Activée</option>
            </select>
          </label>
          {props.onDeconnexion && (
            <>
              <p className="aide">Connexion : {props.email}</p>
              <button type="button" className="danger" onClick={props.onDeconnexion}>
                Se déconnecter
              </button>
            </>
          )}
        </Fenetre>
      )}
    </BudgetContext>
  )
}
