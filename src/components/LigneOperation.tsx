import { formatDate } from '../lib/dates'
import { formatEuros } from '../lib/money'
import { NOMS_SOURCE, NOMS_TYPE, type NouvelleOperation } from '../lib/operations'

export function LigneOperation({ op, alerte, onOuvrir }: { op: NouvelleOperation; alerte?: string; onOuvrir: () => void }) {
  const details = [
    formatDate(op.date, { day: 'numeric', month: 'short', year: 'numeric' }),
    op.type === 'retrait' ? 'Compte vers liquide' : op.type === 'depot' ? 'Liquide vers compte' : NOMS_SOURCE[op.source!],
    op.note && op.categorie,
  ]
  const signe = op.type === 'gain' ? '+' : op.type === 'depense' ? '−' : ''
  return (
    <li>
      <button type="button" className="ligne" onClick={onOuvrir}>
        <span className="ligne-texte">
          <span>{op.note || op.categorie || NOMS_TYPE[op.type]}</span>
          <small>{details.filter(Boolean).join(' · ')}</small>
          {alerte && <small className="negatif">{alerte}</small>}
        </span>
        <span className={`montant ${op.type}`}>
          {signe}
          {formatEuros(op.montant)}
        </span>
      </button>
    </li>
  )
}
