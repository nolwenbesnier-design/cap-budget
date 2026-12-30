import type { NouvelleOperation, Operation } from './operations'
import { stockageLocal, type Stockage } from './stockage'

interface Extrait { docs: { id: string; data(): unknown }[]; metadata: { fromCache: boolean } }
interface Requete {
  where(champ: string, op: string, valeur: unknown): Requete
  orderBy(champ: string): Requete
  limit(n: number): Requete
  get(): Promise<Extrait>
}
interface Collection extends Requete {
  doc(id: string): { set(d: object): Promise<void>; delete(): Promise<void> }
}
interface Claude {
  use(nom: 'db'): Promise<{ collection(chemin: string): Collection } | null>
  use(nom: 'user'): Promise<{ id(): Promise<string | null>; isOwner(): Promise<boolean>; can(nom: string): Promise<boolean | null> } | null>
}
declare global {
  interface Window { claude?: Claude }
}

const PAGE = 1000
const CLE_LOCALE = 'cap-budget:local'
/** Retient que cet appareil lit les données en ligne, pour ne jamais ouvrir un budget vide à la place. */
const CLE_MODE = 'cap-budget:en-ligne'

function delai<T>(promesse: Promise<T>, ms: number): Promise<T> {
  return new Promise((ok, non) => {
    const minuterie = setTimeout(() => non(new Error('Pas de réponse')), ms)
    promesse.then(ok, non).finally(() => clearTimeout(minuterie))
  })
}

function drapeau(ecrire?: boolean) {
  try {
    if (ecrire) localStorage.setItem(CLE_MODE, '1')
    return localStorage.getItem(CLE_MODE) === '1'
  } catch {
    return false
  }
}

/** L'espace privé du visiteur, ou null s'il ne peut rien enregistrer en ligne. */
async function ouvrirEspace(): Promise<Collection | null> {
  const [db, user] = window.claude ? await Promise.all([window.claude.use('db'), window.claude.use('user')]) : [null, null]
  if (user) {
    const [id, proprietaire, peutEcrire] = await Promise.all([user.id(), user.isOwner(), user.can('data.write')])
    if (proprietaire || peutEcrire) {
      if (!db || !id) throw new Error('Données en ligne indisponibles')
      drapeau(true)
      return db.collection(`data/users/${id}`)
    }
  }
  if (drapeau()) throw new Error('Données en ligne indisponibles')
  return null
}

function stockageEnLigne(espace: Collection): Stockage {
  // Moment de création de chaque opération : il fixe leur ordre.
  const creations = new Map<string, number>()
  const ecrire = ({ id, ...champs }: Operation) => espace.doc(id).set({ ...champs, cree: creations.get(id) ?? Date.now() })

  async function lirePage(depuis: number): Promise<Extrait> {
    for (let essai = 0; ; essai++) {
      const page = await espace.where('cree', '>=', depuis).orderBy('cree').limit(PAGE).get()
      if (!page.metadata.fromCache) return page
      if (essai === 3) throw new Error('Données non confirmées')
      await new Promise((r) => setTimeout(r, 1000))
    }
  }

  return {
    async lister() {
      const tout = new Map<string, Operation>()
      let depuis = 0
      for (;;) {
        const { docs } = await lirePage(depuis)
        const avant = tout.size
        for (const doc of docs) {
          const { cree, ...champs } = doc.data() as NouvelleOperation & { cree: number }
          creations.set(doc.id, cree)
          tout.set(doc.id, { ...champs, id: doc.id })
          depuis = cree
        }
        if (docs.length < PAGE || tout.size === avant) return [...tout.values()]
      }
    },
    async ajouter(ops) {
      const debut = Date.now()
      const nouvelles = ops.map((op, i) => {
        const id = crypto.randomUUID()
        creations.set(id, debut + i)
        return { ...op, id }
      })
      const resultats = await Promise.allSettled(nouvelles.map(ecrire))
      const echec = resultats.find((r) => r.status === 'rejected')
      if (echec) {
        // Tout ou rien : un nouvel essai ne doit pas créer de doublon.
        await Promise.allSettled(nouvelles.map((op) => espace.doc(op.id).delete()))
        throw echec.reason
      }
      return nouvelles
    },
    async modifier(op) {
      await ecrire(op)
      return op
    },
    supprimer: (id) => espace.doc(id).delete(),
  }
}

export function stockageClaude(): Stockage {
  let choix: Promise<Stockage> | null = null
  let enLigne = false
  const choisir = () => {
    choix ??= ouvrirEspace().then((espace) => {
      enLigne = !!espace
      return espace ? stockageEnLigne(espace) : stockageLocal(CLE_LOCALE)
    })
    choix.catch(() => (choix = null))
    return delai(choix, 20_000)
  }
  return {
    lister: () => delai(choisir().then((s) => s.lister()), 30_000),
    ajouter: async (ops) => (await choisir()).ajouter(ops),
    modifier: async (op) => (await choisir()).modifier(op),
    supprimer: async (id) => (await choisir()).supprimer(id),
    mention: () =>
      enLigne
        ? 'Tes données sont enregistrées en ligne, dans ton espace privé.'
        : 'Tes données restent dans ce navigateur, sur cet appareil.',
  }
}
