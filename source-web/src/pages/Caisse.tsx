import { useState } from 'react'
import { doc } from 'firebase/firestore'
import type { Ecole, Membre } from '../metier'
import { useDepenses, usePaiements, useMembres, type Depense } from '../donnees'
import { caisse } from '../calculs'
import { analyser, formater, type Monnaie } from '../argent'
import { maintenant, nouvelId, operation, Refus } from '../ecriture'
import { dateCourte, nettoyer } from '../texte'
import { Boite, Champ, Choix, useAction, Vide } from '../ui'

const DEMANDEURS = ['ADMINISTRATEUR', 'TRESORIER', 'PROVISEUR', 'PERCEPTEUR', 'CAISSIER', 'PREFET']
const APPROBATEURS = ['TRESORIER', 'PROVISEUR', 'CAISSIER', 'PREFET']

export default function Caisse({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const voit = DEMANDEURS.includes(moi.role)
  const { liste: depenses, erreur } = useDepenses(ecole.code, voit)
  const { liste: paiements } = usePaiements(ecole.code, voit)
  const { liste: membres } = useMembres(ecole.code)
  const [motif, setMotif] = useState(''), [montant, setMontant] = useState(''), [monnaie, setMonnaie] = useState<Monnaie>(ecole.monnaies[0] ?? 'CDF')
  const [rejets, setRejets] = useState<Record<string, string>>({})
  const a = useAction()
  if (ecole.niveau === 'PRIMAIRE') return <Boite><Vide>Une école primaire publique est gratuite : elle n'a pas de caisse.</Vide></Boite>
  if (!voit) return <Boite><Vide>Votre profil ne voit pas la caisse.</Vide></Boite>
  const solde = (m: Monnaie) => caisse(paiements ?? [], depenses ?? [], m)
  const nom = (adresse: string | null) => membres?.find((m) => m.adresse === adresse)?.nom ?? adresse ?? ''
  const demander = () => a.lancer(async () => {
    const m = analyser(montant, monnaie)
    if (!nettoyer(motif)) throw new Refus('Écrivez à quoi sert la dépense.')
    if (!m || m <= 0) throw new Refus('Écrivez un montant correct, sans point de séparation.')
    await operation(ecole.code, moi.adresse, 'DEMANDE_DEPENSE', `${nettoyer(motif)} : ${formater(m, monnaie)}`, (t, e) => {
      t.set(doc(e, 'depenses', nouvelId()), {
        motif: nettoyer(motif), montant: m, monnaie, statut: 'DEMANDEE', auteurId: moi.adresse, demandeLe: Date.now(),
        approbateurId: null, decideLe: null, motifRejet: null, modifieLe: maintenant(),
      })
    })
    setMotif(''); setMontant('')
  }, 'Dépense demandée. Elle attend une approbation.')
  const decider = (d: Depense, approuver: boolean) => a.lancer(async () => {
    const raison = nettoyer(rejets[d.id] ?? '')
    if (d.auteurId === moi.adresse) throw new Refus('Vous ne pouvez pas approuver une dépense que vous avez demandée.')
    if (!approuver && !raison) throw new Refus('Écrivez le motif du rejet.')
    if (approuver && d.montant > solde(d.monnaie)) throw new Refus("La caisse n'a pas assez d'argent dans cette monnaie pour cette dépense.")
    const detail = `${d.motif} : ${formater(d.montant, d.monnaie)}` + (approuver ? '' : `. Motif : ${raison}`)
    await operation(ecole.code, moi.adresse, approuver ? 'DEPENSE_APPROUVEE' : 'DEPENSE_REJETEE', detail, async (t, e) => {
      const ref = doc(e, 'depenses', d.id)
      if ((await t.get(ref)).get('statut') !== 'DEMANDEE') throw new Refus('Cette dépense a déjà été traitée.')
      t.update(ref, { statut: approuver ? 'APPROUVEE' : 'REJETEE', approbateurId: moi.adresse, decideLe: Date.now(), motifRejet: approuver ? null : raison, modifieLe: maintenant() })
    })
  }, approuver ? 'Dépense approuvée.' : 'Dépense rejetée.')
  const liste = [...(depenses ?? [])].sort((x, y) => y.demandeLe - x.demandeLe)
  return (
    <>
      <h2 style={{ fontSize: 24 }}>Caisse et dépenses</h2>
      <div className="grille">{ecole.monnaies.map((m) => <div key={m} className="boite"><p className="discret">En caisse ({m === 'CDF' ? 'FC' : 'USD'})</p><div className="chiffre">{paiements && depenses ? formater(solde(m), m) : '…'}</div></div>)}</div>
      <Boite titre="Demander une dépense">
        <div className="formulaire">
          <Champ label="À quoi sert la dépense" valeur={motif} change={setMotif} />
          <Champ label="Montant" valeur={montant} change={setMontant} />
          <Choix label="Monnaie" valeur={monnaie} change={setMonnaie} options={ecole.monnaies.map((m): [Monnaie, string] => [m, m === 'CDF' ? 'Francs (FC)' : 'Dollars (USD)'])} />
          <button className="bouton principal" disabled={a.occupe} onClick={demander}>Demander</button>
        </div>
      </Boite>
      {a.retour}
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="tableau"><table>
        <thead><tr><th>Date</th><th>Motif</th><th>Montant</th><th>Demandée par</th><th>Statut</th><th></th></tr></thead>
        <tbody>{liste.map((d) => (
          <tr key={d.id}><td>{dateCourte(d.demandeLe)}</td><td>{d.motif}</td><td style={{ fontWeight: 600 }}>{formater(d.montant, d.monnaie)}</td><td>{nom(d.auteurId)}</td>
            <td><span className={`etat ${d.statut}`}>{d.statut === 'DEMANDEE' ? 'À approuver' : d.statut === 'APPROUVEE' ? `Approuvée par ${nom(d.approbateurId)}` : `Rejetée : ${d.motifRejet ?? ''}`}</span></td>
            <td style={{ whiteSpace: 'nowrap' }}>{d.statut === 'DEMANDEE' && APPROBATEURS.includes(moi.role) && d.auteurId !== moi.adresse && (<>
              <input className="note" style={{ width: 140 }} placeholder="Motif si rejet" value={rejets[d.id] ?? ''} onChange={(e) => setRejets({ ...rejets, [d.id]: e.target.value })} aria-label="Motif du rejet" />{' '}
              <button className="bouton petit principal" disabled={a.occupe} onClick={() => decider(d, true)}>Approuver</button>{' '}
              <button className="bouton petit" disabled={a.occupe} onClick={() => decider(d, false)}>Rejeter</button></>)}</td></tr>))}</tbody>
      </table>{depenses && !liste.length && <Vide>Aucune dépense.</Vide>}</div>
    </>
  )
}
