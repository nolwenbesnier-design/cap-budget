import { createContext, useContext } from 'react'
import type { NouvelleOperation, Operation, Soldes } from './lib/operations'

export interface Budget {
  operations: Operation[]
  /** Saisie par dictée : acceptée, refusée, ou null tant que la personne n'a pas choisi. */
  dictee: boolean | null
  choisirDictee(active: boolean): void
  soldes: Soldes
  ajouter(ops: NouvelleOperation[]): Promise<void>
  modifier(op: Operation): Promise<void>
  supprimer(id: string): Promise<void>
}

export const BudgetContext = createContext<Budget | null>(null)

export function useBudget() {
  const budget = useContext(BudgetContext)
  if (!budget) throw new Error('useBudget doit être utilisé dans BudgetContext')
  return budget
}
