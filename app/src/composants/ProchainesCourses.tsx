import { useState } from 'react'
import { ajouterJours, aujourdhui, jourCourses, jourRappel, prochainsJours } from '../rappel/dates'
import { useNotifications } from '../rappel/useNotifications'
import { useRappel } from '../rappel/useRappel'
import { Icone } from './Icone'

/**
 * Haut de la liste : la date des prochaines courses, saisie à chaque fois et commune au foyer.
 * Sans date à venir, on la demande ; sinon un bandeau la rappelle, avec l'heure du rappel.
 */
export function ProchainesCourses({ householdId }: { householdId: string }) {
  const { rappel, erreur, modifier } = useRappel(householdId)
  const { etat } = useNotifications(householdId)
  const [changer, setChanger] = useState(false)
  const [autreDate, setAutreDate] = useState(false)
  const [enCours, setEnCours] = useState(false)

  if (!rappel) return null
  const date = rappel.next_shopping_date
  const aVenir = date !== null && date >= aujourdhui()

  async function choisir(nouvelle: string | null) {
    setEnCours(true)
    const ok = await modifier({ next_shopping_date: nouvelle })
    setEnCours(false)
    if (ok) {
      setChanger(false)
      setAutreDate(false)
    }
  }

  if (aVenir && !changer) {
    const rappelAVenir = rappel.sent_for !== date
    const aActiver = etat === 'inactif' || etat === 'installer'
    return (
      <section className="bandeau-courses" aria-label="Prochaines courses">
        <Icone nom="calendrier" />
        <span className="bandeau-courses-texte">
          <span className="bandeau-courses-titre">Courses {jourCourses(date)}</span>
          {rappelAVenir && (
            <span className="petit">
              Rappel {jourRappel(date)} à {rappel.reminder_hour} h{aActiver ? ', à activer dans Foyer' : ''}
            </span>
          )}
        </span>
        <button type="button" className="bouton-lien" onClick={() => setChanger(true)}>
          Changer
        </button>
      </section>
    )
  }

  const demain = ajouterJours(aujourdhui(), 1)
  return (
    <section className="carte carte-courses" aria-labelledby="titre-courses">
      <div className="titre-icone">
        <Icone nom="calendrier" />
        <h2 id="titre-courses">Prochaines courses ?</h2>
      </div>
      <p className="discret petit">
        Choisis le jour : on te rappelle la veille au soir de vérifier ce qui manque.
      </p>
      <div className="jours" role="group" aria-label="Jour des courses">
        {prochainsJours(7).map((j) => (
          <button
            key={j.date}
            type="button"
            className="jour"
            aria-pressed={j.date === date}
            disabled={enCours}
            onClick={() => choisir(j.date)}
          >
            <span className="jour-nom">{j.nom}</span>
            <span className="jour-numero">{j.numero}</span>
          </button>
        ))}
      </div>
      {autreDate ? (
        <label className="autre-date">
          <span>Autre date</span>
          <input
            type="date"
            min={demain}
            defaultValue={date && date >= demain ? date : ''}
            onChange={(e) => e.target.value && choisir(e.target.value)}
          />
        </label>
      ) : (
        <div className="actions-courses">
          <button type="button" className="bouton-lien" onClick={() => setAutreDate(true)}>
            Autre date
          </button>
          {changer && (
            <>
              {aVenir && (
                <button type="button" className="bouton-lien" onClick={() => choisir(null)} disabled={enCours}>
                  Pas de date
                </button>
              )}
              <button type="button" className="bouton-lien" onClick={() => setChanger(false)}>
                Annuler
              </button>
            </>
          )}
        </div>
      )}
      {erreur && (
        <p className="erreur petit" role="alert">
          {erreur}
        </p>
      )}
    </section>
  )
}
