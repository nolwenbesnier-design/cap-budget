import type { AuthError, SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent, type ReactNode } from 'react'
import logo from '../logo.svg?inline'

type Mode = 'connexion' | 'inscription' | 'oubli'

const TEXTES: Record<Mode, { titre: string; bouton: string }> = {
  connexion: { titre: 'Connexion', bouton: 'Se connecter' },
  inscription: { titre: 'Créer un compte', bouton: 'Créer mon compte' },
  oubli: { titre: 'Mot de passe oublié', bouton: 'Recevoir un lien' },
}

function traduire(erreur: AuthError) {
  switch (erreur.code) {
    case 'invalid_credentials':
      return 'E-mail ou mot de passe incorrect.'
    case 'email_not_confirmed':
      return 'Confirme d’abord ton adresse avec le lien reçu par e-mail.'
    case 'user_already_exists':
    case 'email_exists':
      return 'Un compte existe déjà avec cette adresse.'
    case 'weak_password':
      return 'Ce mot de passe est trop facile à deviner.'
    case 'same_password':
      return 'Choisis un mot de passe différent de l’ancien.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Trop d’essais. Attends quelques minutes.'
    default:
      return 'La demande a échoué. Vérifie ta connexion et réessaie.'
  }
}

function Cadre({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <main className="connexion">
      <img src={logo} alt="" width="88" height="88" />
      <h1>Cap Budget</h1>
      <p className="aide">Garde le cap sur ton argent</p>
      <section className="carte">
        <h2>{titre}</h2>
        {children}
      </section>
    </main>
  )
}

export function Connexion({ client }: { client: SupabaseClient }) {
  const [mode, setMode] = useState<Mode>('connexion')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  function changer(nouveau: Mode) {
    setMode(nouveau)
    setErreur('')
    setMessage('')
  }

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    setOccupe(true)
    setErreur('')
    setMessage('')
    const retour = window.location.origin + window.location.pathname
    if (mode === 'connexion') {
      const { error } = await client.auth.signInWithPassword({ email, password: motDePasse })
      if (error) setErreur(traduire(error))
    } else if (mode === 'inscription') {
      const { data, error } = await client.auth.signUp({ email, password: motDePasse, options: { emailRedirectTo: retour } })
      if (error) setErreur(traduire(error))
      else if (!data.session) setMessage('Regarde tes e-mails et ouvre le lien pour confirmer ton adresse.')
    } else {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: retour })
      if (error) setErreur(traduire(error))
      else setMessage('Si un compte existe avec cette adresse, un lien vient d’être envoyé.')
    }
    setOccupe(false)
  }

  return (
    <Cadre titre={TEXTES[mode].titre}>
      <form onSubmit={envoyer}>
        <label className="champ">
          E-mail
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode !== 'oubli' && (
          <label className="champ">
            Mot de passe{mode === 'inscription' && ' (8 caractères minimum)'}
            <input
              type="password"
              autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'}
              minLength={mode === 'inscription' ? 8 : undefined}
              required
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
            />
          </label>
        )}
        {erreur && <p role="alert" className="erreur">{erreur}</p>}
        {message && <p role="status">{message}</p>}
        <button className="principal" disabled={occupe}>
          {TEXTES[mode].bouton}
        </button>
      </form>
      {mode === 'connexion' ? (
        <>
          <button type="button" className="discret" onClick={() => changer('inscription')}>Créer un compte</button>
          <button type="button" className="discret" onClick={() => changer('oubli')}>Mot de passe oublié ?</button>
        </>
      ) : (
        <button type="button" className="discret" onClick={() => changer('connexion')}>Retour à la connexion</button>
      )}
    </Cadre>
  )
}

export function NouveauMotDePasse({ client, onFini }: { client: SupabaseClient; onFini: () => void }) {
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState('')

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    const { error } = await client.auth.updateUser({ password: motDePasse })
    if (error) setErreur(traduire(error))
    else onFini()
  }

  return (
    <Cadre titre="Nouveau mot de passe">
      <form onSubmit={envoyer}>
        <label className="champ">
          Mot de passe (8 caractères minimum)
          <input type="password" autoComplete="new-password" minLength={8} required value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
        </label>
        {erreur && <p role="alert" className="erreur">{erreur}</p>}
        <button className="principal">Enregistrer</button>
      </form>
    </Cadre>
  )
}
