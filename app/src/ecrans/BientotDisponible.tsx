/** Écran provisoire pour les fonctions de l'étape 1 pas encore construites. */
export function BientotDisponible({ titre, description }: { titre: string; description: string }) {
  return (
    <section className="page">
      <h1>{titre}</h1>
      <div className="carte">
        <p>{description}</p>
        <p className="discret">Bientôt disponible.</p>
      </div>
    </section>
  )
}
