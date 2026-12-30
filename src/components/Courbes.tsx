import { useState } from 'react'
import { formatEuros } from '../lib/money'
import type { Tranche } from '../lib/periodes'

export interface Serie {
  nom: string
  couleur: string
  /** Une valeur par tranche ; null quand la date n'est pas encore arrivée. */
  valeurs: (number | null)[]
}

const L = 360
const H = 200
const MARGE = { haut: 12, droite: 12, bas: 24, gauche: 52 }

/** Choisit des repères ronds qui couvrent toutes les valeurs, zéro compris. */
function graduer(min: number, max: number) {
  const brut = Math.max(max - min, 100) / 4
  const base = 10 ** Math.floor(Math.log10(brut))
  const pas = [1, 2, 5, 10].map((m) => m * base).find((p) => p >= brut)!
  const debut = Math.floor(min / pas)
  const fin = Math.ceil(Math.max(max, min + 100) / pas)
  return Array.from({ length: fin - debut + 1 }, (_, i) => (debut + i) * pas)
}

const court = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })

export function Courbes({ titre, tranches, series }: { titre: string; tranches: Tranche[]; series: Serie[] }) {
  const [survol, setSurvol] = useState<number | null>(null)
  const connues = series.flatMap((s) => s.valeurs.filter((v) => v !== null))
  const reperes = graduer(Math.min(0, ...connues), Math.max(0, ...connues))
  const min = reperes[0]
  const max = reperes[reperes.length - 1]
  const x = (i: number) => MARGE.gauche + (i * (L - MARGE.gauche - MARGE.droite)) / (tranches.length - 1)
  const y = (v: number) => MARGE.haut + ((max - v) * (H - MARGE.haut - MARGE.bas)) / (max - min)
  const saut = tranches.length > 12 ? 5 : 1
  const actif = survol !== null && survol < tranches.length ? survol : null

  function suivre(clientX: number, svg: SVGSVGElement) {
    const cadre = svg.getBoundingClientRect()
    const position = ((clientX - cadre.left) / cadre.width) * L
    const i = Math.round(((position - MARGE.gauche) / (L - MARGE.gauche - MARGE.droite)) * (tranches.length - 1))
    setSurvol(Math.min(tranches.length - 1, Math.max(0, i)))
  }

  return (
    <figure className="graphique">
      {series.length > 1 && (
        <ul className="legende">
          {series.map((s) => (
            <li key={s.nom}><i style={{ background: s.couleur }} />{s.nom}</li>
          ))}
        </ul>
      )}
      <p className="detail" aria-live="polite">
        {actif === null
          ? 'Touche la courbe pour voir le détail.'
          : `${tranches[actif].long} : ${series
              .map((s) => {
                const v = s.valeurs[actif]
                return v === null ? 'pas encore de données' : `${series.length > 1 ? `${s.nom.toLowerCase()} ` : ''}${formatEuros(v)}`
              })
              .filter((texte, i, tous) => tous.indexOf(texte) === i)
              .join(', ')}`}
      </p>
      <svg
        viewBox={`0 0 ${L} ${H}`}
        role="img"
        aria-label={titre}
        onPointerDown={(e) => suivre(e.clientX, e.currentTarget)}
        onPointerMove={(e) => suivre(e.clientX, e.currentTarget)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setSurvol(null)}
      >
        {reperes.map((v) => (
          <g key={v}>
            <line className={v === 0 ? 'axe' : 'grille'} x1={MARGE.gauche} x2={L - MARGE.droite} y1={y(v)} y2={y(v)} />
            <text x={MARGE.gauche - 6} y={y(v) + 3.5} textAnchor="end">{court.format(v / 100)} €</text>
          </g>
        ))}
        {tranches.map((t, i) =>
          i === 0 || (i + 1) % saut === 0 ? (
            <text key={t.debut} x={x(i)} y={H - 6} textAnchor="middle">{t.court}</text>
          ) : null,
        )}
        {actif !== null && <line className="axe" x1={x(actif)} x2={x(actif)} y1={MARGE.haut} y2={H - MARGE.bas} />}
        {series.map((s) => {
          const points = s.valeurs.flatMap((v, i) => (v === null ? [] : [[x(i), y(v)]]))
          const dernier = points[points.length - 1]
          return (
            <g key={s.nom} style={{ stroke: s.couleur, fill: s.couleur }}>
              <polyline className="courbe" points={points.map((p) => p.join(',')).join(' ')} />
              {points.length === 1 && <circle className="point" cx={dernier[0]} cy={dernier[1]} r="4" />}
              {actif !== null && s.valeurs[actif] !== null && <circle className="point" cx={x(actif)} cy={y(s.valeurs[actif]!)} r="4.5" />}
            </g>
          )
        })}
      </svg>
      <details>
        <summary>Voir les chiffres</summary>
        <table>
          <thead>
            <tr><th>Date</th>{series.map((s) => <th key={s.nom}>{s.nom}</th>)}</tr>
          </thead>
          <tbody>
            {tranches.map((t, i) =>
              series.every((s) => !s.valeurs[i]) ? null : (
                <tr key={t.debut}>
                  <td>{t.long}</td>
                  {series.map((s) => <td key={s.nom}>{formatEuros(s.valeurs[i] ?? 0)}</td>)}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
