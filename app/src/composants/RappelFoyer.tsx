import { useNotifications } from '../rappel/useNotifications'
import { useRappel } from '../rappel/useRappel'
import { Icone } from './Icone'

const HEURES = Array.from({ length: 17 }, (_, i) => i + 6) // de 6 h à 22 h

/** Carte « Rappel des courses » de la page Foyer : activer le rappel sur ce téléphone, choisir l'heure. */
export function RappelFoyer({ householdId }: { householdId: string }) {
  const { rappel, erreur: erreurRappel, modifier } = useRappel(householdId)
  const notif = useNotifications(householdId, { compter: true })
  const heure = rappel?.reminder_hour ?? 18

  return (
    <div className="carte carte-rappel">
      <div className="titre-icone">
        <Icone nom="cloche" />
        <h2>Rappel des courses</h2>
      </div>

      {notif.etat === 'actif' ? (
        <>
          <p className="message">Activé sur ce téléphone</p>
          <label className="champ-heure">
            <span>Heure du rappel, la veille</span>
            <select value={heure} onChange={(e) => modifier({ reminder_hour: Number(e.target.value) })}>
              {HEURES.map((h) => (
                <option key={h} value={h}>
                  {h} h
                </option>
              ))}
            </select>
          </label>
          <p className="discret petit">
            La même pour toute la famille.
            {notif.telephones !== null &&
              ` Activé sur ${notif.telephones} téléphone${notif.telephones > 1 ? 's' : ''} du foyer.`}
          </p>
          <button type="button" className="bouton-lien bouton-lien-gauche" onClick={notif.desactiver} disabled={notif.enCours}>
            Désactiver sur ce téléphone
          </button>
        </>
      ) : (
        <>
          <p>La veille des courses, à {heure} h, une notification rappelle de vérifier ce qui manque.</p>
          {notif.etat === 'inactif' && (
            <button type="button" className="bouton-principal" onClick={notif.activer} disabled={notif.enCours}>
              {notif.enCours ? 'Un instant…' : 'Activer sur ce téléphone'}
            </button>
          )}
          {notif.etat === 'installer' && (
            <p className="discret petit">
              Sur iPhone, les notifications ne marchent pas dans Safari : ajoute Tsena à l’écran d’accueil (bouton
              Partager, puis « Sur l’écran d’accueil »), ouvre l’app depuis son icône et reviens ici.
            </p>
          )}
          {notif.etat === 'refuse' && (
            <p className="discret petit">
              Les notifications de Tsena sont bloquées sur ce téléphone. Autorise-les dans les réglages du téléphone
              (Notifications, puis Tsena), puis reviens ici.
            </p>
          )}
          {notif.etat === 'non-pris-en-charge' && (
            <p className="discret petit">Ce navigateur ne peut pas recevoir de notifications.</p>
          )}
          {notif.telephones !== null && notif.telephones > 0 && (
            <p className="discret petit">
              Déjà activé sur {notif.telephones} téléphone{notif.telephones > 1 ? 's' : ''} du foyer.
            </p>
          )}
        </>
      )}

      {(notif.erreur || erreurRappel) && (
        <p className="erreur petit" role="alert">
          {notif.erreur ?? erreurRappel}
        </p>
      )}
    </div>
  )
}
