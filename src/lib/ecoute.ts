import { useEffect, useRef, useState } from 'react'

// L'API de reconnaissance vocale n'est pas dans les types de TypeScript.
interface Resultats extends ArrayLike<ArrayLike<{ transcript: string }>> {}
interface Reconnaissance {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: Resultats }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type Fabrique = new () => Reconnaissance

const fenetre = window as unknown as { SpeechRecognition?: Fabrique; webkitSpeechRecognition?: Fabrique }
const Moteur = fenetre.SpeechRecognition ?? fenetre.webkitSpeechRecognition

export const ecoutePossible = !!Moteur

const CLAVIER = 'Touche le texte et utilise le micro de ton clavier, ou écris.'
const ERREURS: Record<string, string> = {
  'not-allowed': `Le micro est bloqué. Autorise-le dans les réglages de ton navigateur. Sinon : ${CLAVIER.toLowerCase()}`,
  'service-not-allowed': `La dictée n’est pas disponible ici. ${CLAVIER}`,
  'language-not-supported': `La dictée en français n’est pas disponible ici. ${CLAVIER}`,
  'audio-capture': `Aucun micro trouvé. ${CLAVIER}`,
  network: `La dictée a besoin d’Internet. Vérifie ta connexion, ou ${CLAVIER.toLowerCase()}`,
}

/**
 * Écoute par courtes sessions relancées à la suite : le mode continu répète des mots sur certains téléphones.
 * onTexte reçoit tout le texte de la session en cours, onFin est appelé quand elle se termine.
 */
export function useEcoute(onTexte: (session: string) => void, onFin: () => void) {
  const [actif, setActif] = useState(false)
  const [erreur, setErreur] = useState('')
  const moteur = useRef<Reconnaissance | null>(null)
  const voulu = useRef(false)
  const suites = useRef({ onTexte, onFin })
  suites.current = { onTexte, onFin }

  function lancer() {
    const r = new Moteur!()
    let entendu = false
    r.lang = 'fr-FR'
    r.interimResults = true
    r.onresult = (e) => {
      entendu = true
      suites.current.onTexte(Array.from(e.results, (x) => x[0].transcript.trim()).join(' '))
    }
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      voulu.current = false
      setErreur(ERREURS[e.error] ?? `La dictée s’est arrêtée. ${CLAVIER}`)
    }
    r.onend = () => {
      if (moteur.current !== r) return
      suites.current.onFin()
      // Une session sans parole met fin à l'écoute, pour ne pas laisser le micro ouvert.
      if (voulu.current && entendu) lancer()
      else {
        moteur.current = null
        voulu.current = false
        setActif(false)
      }
    }
    moteur.current = r
    try {
      r.start()
    } catch (e) {
      console.error(e)
      moteur.current = null
      voulu.current = false
      setActif(false)
      setErreur(`La dictée s’est arrêtée. ${CLAVIER}`)
    }
  }

  // Coupe le micro quand on quitte l'écran ou l'application.
  useEffect(() => {
    const couper = () => {
      voulu.current = false
      moteur.current?.abort()
    }
    const cache = () => document.visibilityState === 'hidden' && couper()
    document.addEventListener('visibilitychange', cache)
    return () => {
      document.removeEventListener('visibilitychange', cache)
      const r = moteur.current
      moteur.current = null
      r?.abort()
    }
  }, [])

  return {
    actif,
    erreur,
    demarrer() {
      setErreur('')
      setActif(true)
      voulu.current = true
      lancer()
    },
    /** Termine la phrase en cours, puis s'arrête. */
    arreter() {
      voulu.current = false
      moteur.current?.stop()
    },
  }
}
