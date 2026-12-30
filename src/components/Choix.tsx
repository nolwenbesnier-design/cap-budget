/** Rangée de boutons où une seule option est active. */
export function Choix<T extends string>(props: {
  nom: string
  options: Record<T, string>
  valeur: T
  onChange: (valeur: T) => void
}) {
  return (
    <div className="choix" role="group" aria-label={props.nom}>
      {(Object.keys(props.options) as T[]).map((cle) => (
        <button key={cle} type="button" aria-pressed={cle === props.valeur} onClick={() => props.onChange(cle)}>
          {props.options[cle]}
        </button>
      ))}
    </div>
  )
}
