import { useState } from 'react'

type Theme = 'auto' | 'clair' | 'sombre'
const CLE = 'cap-budget:theme'

const systeme = matchMedia('(prefers-color-scheme: dark)')
let choisi: Theme = 'auto'

export function themeEnregistre(): Theme {
  try {
    const valeur = localStorage.getItem(CLE)
    if (valeur === 'clair' || valeur === 'sombre') return valeur
  } catch {
    // Stockage bloqué : on suit le téléphone.
  }
  return 'auto'
}

export function appliquerTheme(theme: Theme) {
  choisi = theme
  const { dataset } = document.documentElement
  // claude.ai indique son propre thème avec data-theme.
  const sombre = dataset.theme ? dataset.theme === 'dark' : systeme.matches
  dataset.mode = theme === 'auto' ? (sombre ? 'sombre' : 'clair') : theme
}

const actualiser = () => appliquerTheme(choisi)
systeme.addEventListener('change', actualiser)
new MutationObserver(actualiser).observe(document.documentElement, { attributeFilter: ['data-theme'] })

export function ChoixTheme() {
  const [theme, setTheme] = useState(themeEnregistre)
  return (
    <label className="champ">
      Apparence
      <select
        value={theme}
        onChange={(e) => {
          const choix = e.target.value as Theme
          try {
            localStorage.setItem(CLE, choix)
          } catch {
            // Stockage bloqué : le choix vaut pour cette visite.
          }
          appliquerTheme(choix)
          setTheme(choix)
        }}
      >
        <option value="auto">Comme mon téléphone</option>
        <option value="clair">Clair</option>
        <option value="sombre">Sombre</option>
      </select>
    </label>
  )
}
