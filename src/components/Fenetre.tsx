import { useEffect, useRef, type ReactNode } from 'react'

/** Fenêtre qui monte du bas de l'écran. La balise dialog gère le focus et la touche Échap. */
export function Fenetre({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={titre}
      onCancel={(e) => {
        e.preventDefault()
        onFermer()
      }}
      onClick={(e) => e.target === e.currentTarget && onFermer()}
    >
      <div className="fenetre">
        <header>
          <h2>{titre}</h2>
          <button type="button" className="discret" onClick={onFermer}>
            Fermer
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
