import { useState } from 'react'
import { doc } from 'firebase/firestore'
import { nomComplet, SANCTIONS, type Ecole, type Membre } from '../metier'
import { useEleves, useMembres, useSanctions, type Sanction } from '../donnees'
import { maintenant, nouvelId, operation, Refus } from '../ecriture'
import { aujourdhui, dateCourte, nettoyer } from '../texte'
import { Boite, Champ, Choix, useAction, Vide } from '../ui'

type Type = keyof typeof SANCTIONS
const PREFETS = ['PREFET', 'PREFET_DISCIPLINE']

export default function Discipline({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const voit = ['ADMINISTRATEUR', 'PREFET', 'PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE'].includes(moi.role)
  const { eleves } = useEleves(ecole.code)
  const { liste: sanctions, erreur } = useSanctions(ecole.code)
  const { liste: membres } = useMembres(ecole.code)
  const [cherche, setCherche] = useState(''), [eleveId, setEleveId] = useState(''), [type, setType] = useState<Type>('AVERTISSEMENT')
  const [motif, setMotif] = useState(''), [duree, setDuree] = useState(''), [annul, setAnnul] = useState<Record<string, string>>({})
  const a = useAction()
  if (!voit) return <Boite><Vide>Votre profil ne voit pas la discipline.</Vide></Boite>
  const peut = PREFETS.includes(moi.role)
  const q = cherche.trim().toLowerCase()
  const trouves = q.length < 2 ? [] : (eleves ?? []).filter((e) => e.statut === 'ACTIF' && nomComplet(e).toLowerCase().includes(q)).slice(0, 8)
  const eleve = eleves?.find((e) => e.id === eleveId)
  const nom = (id: string) => { const e = eleves?.find((x) => x.id === id); return e ? `${nomComplet(e)} (${e.classe})` : '' }
  const noter = () => a.lancer(async () => {
    if (!eleve) throw new Refus("Choisissez l'élève.")
    if (!nettoyer(motif)) throw new Refus('Écrivez le motif de la sanction.')
    await operation(ecole.code, moi.adresse, 'SANCTION', `${SANCTIONS[type]} : ${nomComplet(eleve)}`, (t, e) => {
      t.set(doc(e, 'sanctions', nouvelId()), {
        eleveId: eleve.id, type, motif: nettoyer(motif), duree: nettoyer(duree), jour: aujourdhui(), auteurId: moi.adresse, creeLe: Date.now(),
        annuleePar: null, annuleeLe: null, motifAnnulation: null, modifieLe: maintenant(),
      })
    })
    setMotif(''); setDuree('')
  }, 'Sanction notée.')
  const annuler = (s: Sanction) => a.lancer(async () => {
    const raison = nettoyer(annul[s.id] ?? '')
    if (!raison) throw new Refus("Écrivez pourquoi vous annulez cette sanction.")
    await operation(ecole.code, moi.adresse, 'ANNULATION_SANCTION', `${SANCTIONS[s.type as Type] ?? s.type} : ${nom(s.eleveId)}`, async (t, e) => {
      const ref = doc(e, 'sanctions', s.id)
      if ((await t.get(ref)).get('annuleePar') != null) throw new Refus('Cette sanction était déjà annulée.')
      t.update(ref, { annuleePar: moi.adresse, annuleeLe: Date.now(), motifAnnulation: raison, modifieLe: maintenant() })
    })
  }, 'Sanction annulée.')
  return (
    <>
      <h2 style={{ fontSize: 24 }}>Discipline</h2>
      {peut && (
        <Boite titre="Noter une sanction">
          <div className="formulaire"><Champ label="Élève" valeur={cherche} change={setCherche} aide="Nom, au moins 2 lettres" /></div>
          {trouves.map((e) => <button key={e.id} className="bouton petit" style={{ margin: '8px 8px 0 0', borderColor: e.id === eleveId ? 'var(--bordeaux)' : undefined }} onClick={() => setEleveId(e.id)}>{nomComplet(e)} · {e.classe}</button>)}
          {eleve && <div className="formulaire" style={{ marginTop: 12 }}>
            <Choix label="Sanction" valeur={type} change={setType} options={Object.entries(SANCTIONS) as [Type, string][]} />
            <Champ label="Motif" valeur={motif} change={setMotif} />
            <Champ label="Durée" valeur={duree} change={setDuree} aide="Par exemple : 3 jours" />
            <button className="bouton principal" disabled={a.occupe} onClick={noter}>Noter pour {nomComplet(eleve)}</button>
          </div>}
        </Boite>)}
      {a.retour}
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="tableau"><table>
        <thead><tr><th>Date</th><th>Élève</th><th>Sanction</th><th>Motif</th><th>Par</th><th></th></tr></thead>
        <tbody>{[...(sanctions ?? [])].sort((x, y) => y.creeLe - x.creeLe).map((s) => (
          <tr key={s.id}><td>{dateCourte(s.creeLe)}</td><td style={{ fontWeight: 600 }}>{nom(s.eleveId)}</td><td>{SANCTIONS[s.type as Type] ?? s.type}{s.duree && ` (${s.duree})`}</td>
            <td>{s.motif}{s.annuleePar && <><br /><span className="etat REJETE">Annulée : {s.motifAnnulation}</span></>}</td>
            <td>{membres?.find((m) => m.adresse === s.auteurId)?.nom ?? ''}</td>
            <td>{peut && !s.annuleePar && <span style={{ whiteSpace: 'nowrap' }}>
              <input className="note" style={{ width: 150 }} placeholder="Motif d'annulation" value={annul[s.id] ?? ''} onChange={(e) => setAnnul({ ...annul, [s.id]: e.target.value })} aria-label="Motif d'annulation" />{' '}
              <button className="bouton petit" disabled={a.occupe} onClick={() => annuler(s)}>Annuler</button></span>}</td></tr>))}</tbody>
      </table>{sanctions && !sanctions.length && <Vide>Aucune sanction.</Vide>}</div>
    </>
  )
}
