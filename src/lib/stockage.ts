import type { SupabaseClient } from '@supabase/supabase-js'
import type { NouvelleOperation, Operation } from './operations'

export interface Stockage {
  lister(): Promise<Operation[]>
  ajouter(ops: NouvelleOperation[]): Promise<Operation[]>
  modifier(op: Operation): Promise<Operation>
  supprimer(id: string): Promise<void>
  /** Phrase qui dit où sont gardées les données. */
  mention?(): string
}

const COLONNES = 'id, type, source, montant, categorie, note, date'
const PAGE = 1000

export function stockageSupabase(client: SupabaseClient): Stockage {
  return {
    async lister() {
      // Supabase renvoie au plus 1000 lignes à la fois.
      const tout: Operation[] = []
      for (;;) {
        const { data, error } = await client
          .from('operations')
          .select(COLONNES)
          .order('created_at')
          .order('id')
          .range(tout.length, tout.length + PAGE - 1)
        if (error) throw error
        tout.push(...(data as Operation[]))
        if (data.length < PAGE) return tout
      }
    },
    async ajouter(ops) {
      const { data, error } = await client.from('operations').insert(ops).select(COLONNES)
      if (error) throw error
      return data as Operation[]
    },
    async modifier({ id, ...champs }) {
      const { data, error } = await client.from('operations').update(champs).eq('id', id).select(COLONNES).single()
      if (error) throw error
      return data as Operation
    },
    async supprimer(id) {
      const { error } = await client.from('operations').delete().eq('id', id)
      if (error) throw error
    },
  }
}

/** Mode démo : les opérations restent dans le navigateur de l'appareil. */
export function stockageLocal(cle = 'cap-budget:demo'): Stockage {
  const lire = (): Operation[] => JSON.parse(localStorage.getItem(cle) ?? '[]')
  const ecrire = (ops: Operation[]) => localStorage.setItem(cle, JSON.stringify(ops))
  return {
    async lister() {
      return lire()
    },
    async ajouter(ops) {
      const nouvelles = ops.map((op) => ({ ...op, id: crypto.randomUUID() }))
      ecrire([...lire(), ...nouvelles])
      return nouvelles
    },
    async modifier(op) {
      ecrire(lire().map((o) => (o.id === op.id ? op : o)))
      return op
    },
    async supprimer(id) {
      ecrire(lire().filter((o) => o.id !== id))
    },
  }
}
