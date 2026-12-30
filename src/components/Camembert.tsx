import { formatEuros } from '../lib/money'
import { CATEGORIES_DEPENSE } from '../lib/operations'

const RAYON = 80

const point = (part: number, rayon: number) => {
  const angle = part * 2 * Math.PI
  return `${(rayon * Math.sin(angle)).toFixed(2)} ${(-rayon * Math.cos(angle)).toFixed(2)}`
}

export function Camembert({ parts, total }: { parts: Map<string, number>; total: number }) {
  // L'ordre et la couleur ne dépendent que de la catégorie, jamais du montant.
  const presentes = CATEGORIES_DEPENSE.map((nom, i) => ({ nom, montant: parts.get(nom) ?? 0, couleur: `var(--cat-${i + 1})` })).filter((c) => c.montant > 0)
  let cumul = 0
  const pourcent = (m: number) => (m / total).toLocaleString('fr-FR', { style: 'percent', maximumFractionDigits: 1 })
  return (
    <div className="camembert">
      <svg viewBox="-84 -84 168 168" role="img" aria-label="Répartition des dépenses par catégorie">
        {presentes.length === 1 ? (
          <circle r={RAYON} style={{ fill: presentes[0].couleur }} />
        ) : (
          presentes.map(({ nom, montant, couleur }) => {
            const debut = cumul / total
            cumul += montant
            const fin = cumul / total
            return (
              <path
                key={nom}
                className="part"
                style={{ fill: couleur }}
                d={`M0 0 L${point(debut, RAYON)} A${RAYON} ${RAYON} 0 ${fin - debut > 0.5 ? 1 : 0} 1 ${point(fin, RAYON)} Z`}
              >
                <title>{`${nom} : ${formatEuros(montant)} (${pourcent(montant)})`}</title>
              </path>
            )
          })
        )}
      </svg>
      <ul className="legende colonne">
        {presentes.map(({ nom, montant, couleur }) => (
          <li key={nom}>
            <i style={{ background: couleur }} />
            <span>{nom}</span>
            <span>{formatEuros(montant)} · {pourcent(montant)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
