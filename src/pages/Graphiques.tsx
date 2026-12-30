import { useMemo, useState } from 'react'
import { useBudget } from '../budget'
import { Camembert } from '../components/Camembert'
import { Choix } from '../components/Choix'
import { Courbes } from '../components/Courbes'
import { aujourdhui } from '../lib/dates'
import { formatEuros } from '../lib/money'
import { resumer, totalAu } from '../lib/operations'
import { decaler, decouper, type Periode } from '../lib/periodes'

const PERIODES: Record<Periode, string> = { semaine: 'Semaine', mois: 'Mois', annee: 'Année' }
const RESUMES: Record<Periode, string> = { semaine: 'Résumé de la semaine', mois: 'Résumé du mois', annee: 'Résumé de l’année' }

export function Graphiques() {
  const { operations } = useBudget()
  const [periode, setPeriode] = useState<Periode>('mois')
  const [ancre, setAncre] = useState(aujourdhui)
  const jour = aujourdhui()

  const vue = useMemo(() => {
    const intervalle = decouper(periode, ancre)
    // Le suivi commence avec la plus ancienne opération : avant, le solde est inconnu.
    const premier = operations.reduce((min, op) => (op.date < min ? op.date : min), jour)
    const sommes = intervalle.tranches.map((t) => (t.debut > jour ? null : resumer(operations, t.debut, t.fin)))
    return {
      ...intervalle,
      resume: resumer(operations, intervalle.debut, intervalle.fin),
      gains: sommes.map((s) => s && s.gains),
      depenses: sommes.map((s) => s && s.depenses),
      soldes: intervalle.tranches.map((t) => (t.debut > jour || t.fin < premier ? null : totalAu(operations, t.fin))),
    }
  }, [operations, periode, ancre, jour])

  return (
    <>
      <h1>Graphiques</h1>
      <Choix nom="Période" options={PERIODES} valeur={periode} onChange={setPeriode} />
      <div className="navigation-periode">
        <button type="button" className="discret" onClick={() => setAncre(decaler(periode, ancre, -1))}>Précédent</button>
        <strong>{vue.titre}</strong>
        <button type="button" className="discret" disabled={vue.fin >= jour} onClick={() => setAncre(decaler(periode, ancre, 1))}>Suivant</button>
      </div>
      <section className="carte">
        <h2>{RESUMES[periode]}</h2>
        <dl className="resume">
          <div><dt>Gagné</dt><dd className="gain">{formatEuros(vue.resume.gains)}</dd></div>
          <div><dt>Dépensé</dt><dd className="depense">{formatEuros(vue.resume.depenses)}</dd></div>
          <div><dt>Différence</dt><dd>{formatEuros(vue.resume.difference)}</dd></div>
        </dl>
      </section>
      <section className="carte">
        <h2>Gains et dépenses</h2>
        <Courbes
          titre="Courbes des gains et des dépenses"
          tranches={vue.tranches}
          series={[
            { nom: 'Gains', couleur: 'var(--gain-courbe)', valeurs: vue.gains },
            { nom: 'Dépenses', couleur: 'var(--depense-courbe)', valeurs: vue.depenses },
          ]}
        />
      </section>
      <section className="carte">
        <h2>Évolution du solde total</h2>
        <Courbes titre="Courbe du solde total" tranches={vue.tranches} series={[{ nom: 'Solde', couleur: 'var(--solde-courbe)', valeurs: vue.soldes }]} />
      </section>
      <section className="carte">
        <h2>Dépenses par catégorie</h2>
        {vue.resume.depenses > 0 ? (
          <Camembert parts={vue.resume.parCategorie} total={vue.resume.depenses} />
        ) : (
          <p className="aide">Aucune dépense sur cette période.</p>
        )}
      </section>
      <p className="aide">Les retraits, les dépôts et les corrections ne comptent ni comme gains ni comme dépenses.</p>
    </>
  )
}
