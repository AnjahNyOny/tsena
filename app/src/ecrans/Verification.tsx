import { useEffect, useMemo, useState } from 'react'
import { EditeurQuantite, Quantite } from '../composants/Quantite'
import { MESURE_PAR_DEFAUT, sousTitre } from '../inventaire/mesure'
import { etatDeduit, useInventaire, type Element, type Etat } from '../inventaire/useInventaire'
import { messageErreur } from '../lib/erreurs'
import { supabase } from '../lib/supabase'

const RISQUE: Record<Etat, number> = { out: 0, low: 1, full: 2 }

function depuis(date: string): string {
  const jours = Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000)
  if (jours === 0) return 'aujourd’hui'
  if (jours === 1) return 'hier'
  return `il y a ${jours} jours`
}

type Session = {
  checkId: string
  /** État et quantité de chaque produit au début de la vérification. */
  depart: Map<string, { etat: Etat; quantite: number | null }>
  /** Produits de chaque étape, dans un ordre figé au départ (pour qu'ils ne bougent pas pendant qu'on touche). */
  etapes: { nom: string; ids: string[] }[]
}

/** Mode Vérification : le tour de la maison emplacement par emplacement, en 2 à 3 minutes. */
export function Verification({ householdId, onVoirListe }: { householdId: string; onVoirListe: () => void }) {
  const inv = useInventaire(householdId)
  const { elements, emplacements, produits, charge } = inv
  const [session, setSession] = useState<Session | null>(null)
  const [etape, setEtape] = useState(0)
  const [bilan, setBilan] = useState<{ ajoutes: string[] } | null>(null)
  const [derniere, setDerniere] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [ouvert, setOuvert] = useState<string | null>(null)

  const produitParId = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits])
  const nomParProduit = useMemo(() => new Map(produits.map((p) => [p.id, p.name])), [produits])
  const elementParId = useMemo(() => new Map(elements.map((e) => [e.id, e])), [elements])
  const nom = (e: Element) => nomParProduit.get(e.generic_product_id) ?? 'Produit'

  useEffect(() => {
    let annule = false
    supabase
      .from('inventory_checks')
      .select('completed_at')
      .eq('household_id', householdId)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!annule) setDerniere(data?.[0]?.completed_at ?? null)
      })
    return () => {
      annule = true
    }
  }, [householdId, bilan])

  async function demarrer() {
    setEnCours(true)
    setErreur(null)
    const { data, error } = await supabase
      .from('inventory_checks')
      .insert({ household_id: householdId })
      .select('id')
      .single()
    setEnCours(false)
    if (error) {
      setErreur(messageErreur(error))
      return
    }

    // Une étape par emplacement ; dans chaque étape, les produits qui risquent de manquer d'abord.
    const parEmplacement = new Map<string, Element[]>()
    for (const e of elements) {
      const id = e.location_id ?? 'aucun'
      parEmplacement.set(id, [...(parEmplacement.get(id) ?? []), e])
    }
    const etapes = [...emplacements, { id: 'aucun', name: 'Sans emplacement' }]
      .filter((l) => parEmplacement.has(l.id))
      .map((l) => ({
        nom: l.name,
        ids: parEmplacement
          .get(l.id)!
          .sort((a, b) => RISQUE[a.stock_state] - RISQUE[b.stock_state] || nom(a).localeCompare(nom(b), 'fr'))
          .map((e) => e.id),
      }))

    setSession({
      checkId: data.id,
      depart: new Map(elements.map((e) => [e.id, { etat: e.stock_state, quantite: e.quantity }])),
      etapes,
    })
    setEtape(0)
    setBilan(null)
  }

  async function enregistrer(element: Element, quantite: number) {
    if (!session) return
    const ok = await inv.changerQuantite(element, quantite)
    if (!ok) return

    const nouvelEtat = etatDeduit({ ...element, quantity: Math.max(0, quantite) })
    const depart = session.depart.get(element.id)

    const { error } = await supabase.from('inventory_check_results').upsert(
      {
        check_id: session.checkId,
        inventory_item_id: element.id,
        household_id: householdId,
        previous_state: depart?.etat ?? element.stock_state,
        new_state: nouvelEtat,
        previous_quantity: depart ? depart.quantite : element.quantity,
        new_quantity: Math.max(0, quantite),
      },
      { onConflict: 'check_id,inventory_item_id' },
    )
    if (error) setErreur(messageErreur(error))
  }

  async function terminer() {
    if (!session) return
    setEnCours(true)
    await supabase.from('inventory_checks').update({ completed_at: new Date().toISOString() }).eq('id', session.checkId)
    setEnCours(false)

    // Produits passés à « bas » ou « fini » pendant la vérification : la base les a mis dans la liste.
    const ajoutes = elements
      .filter((e) => e.stock_state !== 'full' && session.depart.get(e.id)?.etat !== e.stock_state)
      .map(nom)
    setBilan({ ajoutes })
    setSession(null)
  }

  // ------------------------------------------------------------ Bilan
  if (bilan) {
    return (
      <section className="page">
        <h1>Vérification terminée</h1>
        <div className="carte">
          {bilan.ajoutes.length === 0 ? (
            <p>Rien de nouveau à acheter.</p>
          ) : (
            <>
              <p>
                {bilan.ajoutes.length} produit{bilan.ajoutes.length > 1 ? 's ont été ajoutés' : ' a été ajouté'} à la
                liste de courses :
              </p>
              <ul>
                {bilan.ajoutes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <button type="button" className="bouton-principal" onClick={onVoirListe}>
          Voir la liste de courses
        </button>
        <button type="button" className="bouton-lien" onClick={() => setBilan(null)}>
          Fermer
        </button>
      </section>
    )
  }

  // ------------------------------------------------------------ Accueil
  if (!session) {
    return (
      <section className="page">
        <h1>Vérification</h1>
        <div className="carte">
          <p>
            Le tour rapide du frigo, du congélateur et du garde-manger. Idéalement la veille des courses : pour chaque
            produit, ajuste ce qui reste. Ce qui passe sous son seuil entre tout seul dans la liste.
          </p>
          <p className="discret">
            {derniere ? `Dernière vérification : ${depuis(derniere)}.` : 'Aucune vérification pour l’instant.'}
          </p>
        </div>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {charge && elements.length === 0 ? (
          <p className="discret">Ajoute d’abord des produits dans l’onglet Inventaire.</p>
        ) : (
          <button type="button" className="bouton-principal" onClick={demarrer} disabled={enCours || !charge}>
            {enCours ? 'Un instant…' : 'Commencer la vérification'}
          </button>
        )}
      </section>
    )
  }

  // ------------------------------------------------------------ Étapes
  const courante = session.etapes[etape]
  const derniereEtape = etape === session.etapes.length - 1

  return (
    <section className="page">
      <p className="discret etape-numero">
        Étape {etape + 1} sur {session.etapes.length}
      </p>
      <div className="progression" aria-hidden="true">
        <div style={{ width: `${((etape + 1) / session.etapes.length) * 100}%` }} />
      </div>
      <h1>{courante.nom}</h1>

      <ul className="articles">
        {courante.ids
          .map((id) => elementParId.get(id))
          .filter((e): e is Element => Boolean(e))
          .map((e) => {
            const mesure = produitParId.get(e.generic_product_id) ?? MESURE_PAR_DEFAUT
            const sous = sousTitre(e.quantity, mesure)
            return (
              <li key={e.id} className="ligne-inventaire">
                <div className="ligne-haut">
                  <button
                    type="button"
                    className="ligne-nom"
                    onClick={() => setOuvert(ouvert === e.id ? null : e.id)}
                    aria-expanded={ouvert === e.id}
                  >
                    <span className="ligne-titre">
                      <span className="nom">{nom(e)}</span>
                      {e.stock_state !== 'full' && (
                        <span className={`etat etat-${e.stock_state}`}>{e.stock_state === 'low' ? 'bas' : 'fini'}</span>
                      )}
                    </span>
                    {sous && <span className="sous-titre">{sous}</span>}
                  </button>
                  <Quantite
                    quantite={e.quantity}
                    mesure={mesure}
                    nom={nom(e)}
                    onChange={(q) => enregistrer(e, q)}
                    onOuvrir={() => setOuvert(e.id)}
                  />
                </div>
                {ouvert === e.id && (
                  <div className="details">
                    <EditeurQuantite
                      quantite={e.quantity}
                      mesure={mesure}
                      seuil={e.min_quantity}
                      onChange={(q) => enregistrer(e, q)}
                      onSeuil={(seuil) => inv.modifier(e, { min_quantity: seuil })}
                    />
                  </div>
                )}
              </li>
            )
          })}
      </ul>

      {erreur && <p className="erreur" role="alert">{erreur}</p>}

      <div className="navigation-etapes">
        <button type="button" className="bouton-secondaire" onClick={() => setEtape(etape - 1)} disabled={etape === 0}>
          Précédent
        </button>
        {derniereEtape ? (
          <button type="button" className="bouton-principal" onClick={terminer} disabled={enCours}>
            Terminer
          </button>
        ) : (
          <button type="button" className="bouton-principal" onClick={() => setEtape(etape + 1)}>
            Suivant
          </button>
        )}
      </div>
    </section>
  )
}
