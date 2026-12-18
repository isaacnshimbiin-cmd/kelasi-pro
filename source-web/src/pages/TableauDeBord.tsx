import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import { financesOuvertes, type Ecole, type Membre } from '../metier'
import { useDepenses, useEleves, usePaiements } from '../donnees'
import Icone from '../Icone'

const JOUR = 86_400_000
const peutPayer = ['ADMINISTRATEUR', 'PERCEPTEUR', 'TRESORIER', 'PREFET', 'CAISSIER', 'PROVISEUR']
const voitCaisse = ['ADMINISTRATEUR', 'TRESORIER', 'PROVISEUR', 'PERCEPTEUR', 'CAISSIER', 'PREFET']

/** Licence de l'école, en lecture seule : le bandeau de l'accueil, comme sur la tablette. */
function useLicence(code: string) {
  const [l, setL] = useState<{ formule: string; fin: number } | null | undefined>(undefined)
  useEffect(() => onSnapshot(doc(db, 'licences', code), (d) => setL(d.exists() ? { formule: String(d.get('formule')), fin: Number(d.get('fin')) } : null), () => setL(null)), [code])
  return l
}

export default function TableauDeBord({ ecole, moi, ouvrir }: { ecole: Ecole; moi: Membre; ouvrir: (p: string) => void }) {
  const { eleves, erreur } = useEleves(ecole.code)
  const fin = financesOuvertes(ecole.niveau)
  const { liste: paiements } = usePaiements(ecole.code, fin && peutPayer.includes(moi.role))
  const { liste: depenses } = useDepenses(ecole.code, fin && voitCaisse.includes(moi.role))
  const licence = useLicence(ecole.code)
  const actifs = (eleves ?? []).filter((e) => e.statut === 'ACTIF')
  const parClasse = Object.entries(actifs.reduce<Record<string, number>>((m, e) => ({ ...m, [e.classe]: (m[e.classe] ?? 0) + 1 }), {})).sort()
  const filles = actifs.filter((e) => e.sexe === 'F').length
  const aValider = (paiements ?? []).filter((p) => p.statut === 'EN_ATTENTE').length
  const depensesAttente = (depenses ?? []).filter((d) => d.statut === 'DEMANDEE' && d.auteurId !== moi.adresse).length
  const r = moi.role
  const actions: { id: string; titre: string; detail: string; icone: string; couleur: string; urgent?: boolean }[] = []
  if (['ADMINISTRATEUR', 'SECRETAIRE', 'PREFET', 'PROVISEUR', 'ENSEIGNANT'].includes(r)) actions.push({ id: 'eleves', titre: 'Inscrire un élève', detail: `${actifs.length} inscrits`, icone: 'eleves', couleur: '#1F5FBF' })
  if (fin && r === 'PERCEPTEUR') actions.push({ id: 'frais', titre: 'Encaisser', detail: 'Saisir un paiement', icone: 'frais', couleur: '#1E7A4C' })
  if (fin && r === 'TRESORIER') actions.push({ id: 'frais', titre: 'Paiements à valider', detail: aValider ? `${aValider} en attente` : 'Rien en attente', icone: 'valider', couleur: '#1E7A4C', urgent: aValider > 0 })
  if (fin && ['TRESORIER', 'PROVISEUR', 'CAISSIER', 'PREFET'].includes(r)) actions.push({ id: 'caisse', titre: 'Dépenses', detail: depensesAttente ? `${depensesAttente} à approuver` : 'Caisse et demandes', icone: 'frais', couleur: '#B5651D', urgent: depensesAttente > 0 })
  if (['PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE', 'ENSEIGNANT'].includes(r)) actions.push({ id: 'presences', titre: "Faire l'appel", detail: 'Avant ou après la récréation', icone: 'presences', couleur: '#6A3FB5' })
  if (fin && r === 'ADMINISTRATEUR') actions.push({ id: 'frais', titre: 'Frais', detail: 'Créer et suivre les frais', icone: 'frais', couleur: '#1E7A4C' })
  if (['PREFET', 'PROVISEUR', 'ENSEIGNANT'].includes(r)) actions.push({ id: 'points', titre: 'Points', detail: 'Saisie et clôtures', icone: 'points', couleur: '#7A1F2B' })
  if (fin && ['ADMINISTRATEUR', 'PREFET', 'PROVISEUR', 'TRESORIER', 'CAISSIER'].includes(r)) actions.push({ id: 'centralisation', titre: 'Centralisation', detail: 'Qui a payé, qui doit', icone: 'rapport', couleur: '#0F6E7A' })
  const now = Date.now()
  const bandeau = licence === undefined || licence === null ? null
    : licence.formule === 'ESSENTIELLE' ? { texte: 'Formule Essentielle : finances et messages aux parents en lecture seule.', alerte: true }
    : licence.fin <= now ? { texte: `${licence.formule === 'ESSAI' ? 'Essai gratuit' : 'Formule Complète'} terminé(e). Contactez le support KELASI Pro.`, alerte: true }
    : (() => { const j = Math.ceil((licence.fin - now) / JOUR); return { texte: `${licence.formule === 'ESSAI' ? 'Essai gratuit' : 'Formule Complète'} : ${j} jour${j > 1 ? 's' : ''} restant${j > 1 ? 's' : ''} (jusqu'au ${new Date(licence.fin).toLocaleDateString('fr-FR')}).`, alerte: j <= 15 } })()
  if (r === 'ADMINISTRATEUR') actions.push({ id: 'personnel', titre: 'Personnel', detail: 'Comptes et accès', icone: 'comptes', couleur: '#6A3FB5' })
  return (
    <>
      {erreur && <div className="alerte">{erreur}</div>}
      {bandeau && r === 'ADMINISTRATEUR' && <div className={bandeau.alerte ? 'alerte' : 'info'}>{bandeau.texte}</div>}
      <div className="chiffres">
        <div className="chiffre-carte" style={{ borderTopColor: '#1F5FBF' }}><span>Élèves inscrits</span><strong>{eleves ? actifs.length : '…'}</strong></div>
        <div className="chiffre-carte" style={{ borderTopColor: '#0F6E7A' }}><span>Classes</span><strong>{eleves ? parClasse.length : '…'}</strong></div>
        <div className="chiffre-carte" style={{ borderTopColor: '#B5397A' }}><span>Filles</span><strong>{eleves ? filles : '…'}</strong></div>
        <div className="chiffre-carte" style={{ borderTopColor: '#B5651D' }}><span>Garçons</span><strong>{eleves ? actifs.length - filles : '…'}</strong></div>
      </div>
      {actions.length > 0 && (
        <section>
          <h2 style={{ fontSize: 18, marginBottom: 10 }}>Actions rapides</h2>
          <div className="actions">{actions.map((a) => (
            <button key={a.titre} className="action" onClick={() => ouvrir(a.id)}>
              <span className="pastille-icone" style={{ background: a.couleur }}><Icone nom={a.icone} /></span>
              <span className="action-texte"><strong>{a.titre}</strong><span style={{ color: a.urgent ? 'var(--bordeaux)' : undefined, fontWeight: a.urgent ? 700 : 400 }}>{a.detail}</span></span>
            </button>))}</div>
        </section>)}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>Effectif par classe</h2>
        <div className="tableau"><table className="compact">
          <thead><tr><th>Classe</th><th>Élèves</th></tr></thead>
          <tbody>{parClasse.map(([c, n]) => <tr key={c}><td>{c}</td><td>{n}</td></tr>)}</tbody></table>{eleves && !parClasse.length && <p className="discret" style={{ padding: 14 }}>Aucun élève inscrit pour l'instant.</p>}</div>
      </section>
    </>
  )
}
