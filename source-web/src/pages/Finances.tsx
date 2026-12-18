import { useMemo, useState } from 'react'
import { doc, runTransaction, type Transaction } from 'firebase/firestore'
import { db } from '../firebase'
import { MODES, nomComplet, type Ecole, type Membre, type Role } from '../metier'
import { useEleves, useFrais, useGraces, usePaiements, useReinscriptions, useClasses, titreFrais, type Paiement, type Frais } from '../donnees'
import { lignesEleve, totaux } from '../calculs'
import { analyser, formater, type Monnaie } from '../argent'
import { maintenant, nouvelId, operation, Refus } from '../ecriture'
import { dateCourte, lettres, nettoyer } from '../texte'
import { Boite, Champ, Choix, Onglets, useAction, Vide } from '../ui'

type Onglet = 'frais' | 'encaisser' | 'valider' | 'paiements'

export default function Finances({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const onglets: [Onglet, string][] = [['frais', 'Frais'], ['paiements', 'Paiements']]
  if (moi.role === 'PERCEPTEUR') onglets.splice(1, 0, ['encaisser', 'Encaisser'])
  if (moi.role === 'TRESORIER') onglets.splice(1, 0, ['valider', 'À valider'])
  const [onglet, setOnglet] = useState<Onglet>(onglets[moi.role === 'PERCEPTEUR' || moi.role === 'TRESORIER' ? 1 : 0][0])
  if (ecole.niveau === 'PRIMAIRE') return <Boite><Vide>Une école primaire publique est gratuite : elle n'a pas d'espace finances.</Vide></Boite>
  return (
    <>
      <h2 style={{ fontSize: 24 }}>Frais et encaissement</h2>
      <Onglets valeur={onglet} change={setOnglet} onglets={onglets} />
      {onglet === 'frais' && <ListeFrais ecole={ecole} moi={moi} />}
      {onglet === 'encaisser' && <Encaisser ecole={ecole} moi={moi} />}
      {onglet === 'valider' && <Valider ecole={ecole} moi={moi} />}
      {onglet === 'paiements' && <Historique ecole={ecole} />}
    </>
  )
}

function ListeFrais({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const { liste: frais, erreur } = useFrais(ecole.code)
  const { liste: classes } = useClasses(ecole.code)
  const [libelle, setLibelle] = useState(''), [periode, setPeriode] = useState(''), [classe, setClasse] = useState('')
  const [montant, setMontant] = useState(''), [monnaie, setMonnaie] = useState<Monnaie>(ecole.monnaies[0] ?? 'CDF'), [connexe, setConnexe] = useState(false)
  const a = useAction()
  const deLAnnee = (frais ?? []).filter((f) => f.annee.trim() === ecole.anneeScolaire.trim() || (!f.annee && !ecole.anneeDebut))
  const creer = () => a.lancer(async () => {
    if (!nettoyer(libelle)) throw new Refus('Écrivez le nom du frais.')
    const m = analyser(montant, monnaie)
    if (!m || m <= 0) throw new Refus('Écrivez un montant correct, sans point de séparation.')
    const f = { libelle: nettoyer(libelle), periode: nettoyer(periode), classe: classe || null, montant: m, monnaie, annee: ecole.anneeScolaire.trim(), connexe }
    const detail = `${f.periode ? `${f.libelle}, ${f.periode}` : f.libelle} ${m} ${monnaie}`
    await operation(ecole.code, moi.adresse, 'CREATION_FRAIS', detail, (t, e) => {
      t.set(doc(e, 'frais', nouvelId()), { ...f, auteurId: moi.adresse, modifieLe: maintenant() })
    })
    setLibelle(''); setPeriode(''); setMontant('')
  }, 'Frais créé.')
  return (
    <>
      {moi.role === 'ADMINISTRATEUR' && (
        <Boite titre="Nouveau frais">
          <div className="formulaire">
            <Champ label="Nom du frais" valeur={libelle} change={setLibelle} aide="Par exemple : Minerval" />
            <Champ label="Période" valeur={periode} change={setPeriode} aide="Par exemple : 1er trimestre" />
            <Choix label="Classe" valeur={classe} change={setClasse} options={[['', 'Toutes les classes'], ...(classes ?? []).map((c): [string, string] => [c.nom, c.nom])]} />
            <Champ label="Montant" valeur={montant} change={setMontant} />
            <Choix label="Monnaie" valeur={monnaie} change={setMonnaie} options={ecole.monnaies.map((m): [Monnaie, string] => [m, m === 'CDF' ? 'Francs (FC)' : 'Dollars (USD)'])} />
            <label className="champ" style={{ flexDirection: 'row', alignItems: 'center', flex: '0 0 auto' }}>
              <input type="checkbox" style={{ height: 20, width: 20 }} checked={connexe} onChange={(e) => setConnexe(e.target.checked)} /> Frais connexe (pas de grâce)
            </label>
            <button className="bouton principal" disabled={a.occupe} onClick={creer}>Créer le frais</button>
          </div>
          {a.retour}
        </Boite>
      )}
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="tableau"><table>
        <thead><tr><th>Frais</th><th>Classe</th><th>Montant</th><th>Type</th></tr></thead>
        <tbody>{deLAnnee.map((f) => <tr key={f.id}><td style={{ fontWeight: 600 }}>{titreFrais(f)}</td><td>{f.classe ?? 'Toutes'}</td>
          <td>{formater(f.montant, f.monnaie)}</td><td>{f.connexe ? 'Connexe' : 'Scolaire'}</td></tr>)}</tbody>
      </table>{frais && !deLAnnee.length && <Vide>Aucun frais pour l'année {ecole.anneeScolaire}.</Vide>}</div>
    </>
  )
}

/** Numéro d'appareil de ce compte sur le Web : pris une fois sur le serveur, comme une nouvelle tablette. */
async function appareilWeb(code: string, moi: Membre): Promise<number> {
  const cle = `kelasi-appareil-${code}-${moi.adresse}`
  const garde = Number(localStorage.getItem(cle) ?? 0)
  if (garde > 0) return garde
  const ref = doc(db, 'ecoles', code, 'membres', moi.adresse)
  const numero = await runTransaction(db, async (t: Transaction) => {
    const m = await t.get(ref)
    const n = Number(m.get('appareils') ?? 0) + 1
    t.update(ref, { appareils: n, modifieLe: maintenant() })
    return n
  })
  localStorage.setItem(cle, String(numero))
  return numero
}

function Encaisser({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const { eleves } = useEleves(ecole.code)
  const { liste: frais } = useFrais(ecole.code)
  const { liste: paiements } = usePaiements(ecole.code)
  const { liste: graces } = useGraces(ecole.code)
  const { liste: reins } = useReinscriptions(ecole.code)
  const [cherche, setCherche] = useState(''), [eleveId, setEleveId] = useState('')
  const [fraisId, setFraisId] = useState(''), [montant, setMontant] = useState(''), [mode, setMode] = useState<keyof typeof MODES>('ESPECES')
  const [recu, setRecu] = useState<Paiement | null>(null)
  const a = useAction()
  const pret = eleves && frais && paiements && graces && reins
  const q = cherche.trim().toLowerCase()
  const trouves = q.length < 2 ? [] : (eleves ?? []).filter((e) => e.statut === 'ACTIF' && (nomComplet(e).toLowerCase().includes(q) || e.matricule.toLowerCase().includes(q))).slice(0, 8)
  const eleve = eleves?.find((e) => e.id === eleveId)
  const lignes = eleve && pret ? lignesEleve(eleve, ecole, frais!, paiements!, graces!, reins!) : []
  const ligne = lignes.find((l) => l.frais.id === fraisId)
  const encaisser = () => a.lancer(async () => {
    if (!eleve || !ligne) throw new Refus("Choisissez l'élève et le frais.")
    const m = analyser(montant, ligne.frais.monnaie)
    if (!m || m <= 0) throw new Refus('Écrivez un montant correct, sans point de séparation.')
    if (ligne.disponible <= 0) throw new Refus('Ce frais est déjà couvert par des paiements validés ou en attente.')
    if (m > ligne.disponible) throw new Refus('Le montant dépasse ce qui reste à payer pour ce frais.')
    const appareil = await appareilWeb(ecole.code, moi)
    const prefixe = `${moi.code}${lettres(appareil)}-`
    const deja = (paiements ?? []).filter((p) => p.reference.startsWith(prefixe)).map((p) => Number(p.reference.slice(prefixe.length)) || 0)
    const reference = prefixe + String(Math.max(0, ...deja) + 1).padStart(4, '0')
    const p: Paiement = {
      id: nouvelId(), reference, eleveId: eleve.id, fraisId: ligne.frais.id, montant: m, monnaie: ligne.frais.monnaie, mode,
      statut: 'EN_ATTENTE', auteurId: moi.adresse, creeLe: Date.now(), validateurId: null, motifRejet: null, corrigeId: null,
    }
    await operation(ecole.code, moi.adresse, 'SAISIE_PAIEMENT', reference, (t, e) => {
      t.set(doc(e, 'paiements', p.id), {
        reference, eleveId: p.eleveId, fraisId: p.fraisId, montant: m, monnaie: p.monnaie, mode, statut: 'EN_ATTENTE', auteurId: moi.adresse,
        creeLe: p.creeLe, validateurId: null, decideLe: null, motifRejet: null, corrigeId: null, motifCorrection: null,
        recuLe: maintenant(), modifieLe: maintenant(),
      })
    })
    setRecu(p); setMontant('')
  }, 'Paiement enregistré. Il attend la validation du trésorier.')
  if (recu && eleve) return <Recu ecole={ecole} p={recu} eleve={nomComplet(eleve)} classe={eleve.classe} matricule={eleve.matricule}
    frais={frais?.find((f) => f.id === recu.fraisId)} percepteur={moi.nom} retour={() => setRecu(null)} />
  return (
    <>
      <Boite titre="1. L'élève">
        <div className="formulaire"><Champ label="Rechercher" valeur={cherche} change={setCherche} aide="Nom ou matricule, au moins 2 lettres" /></div>
        {trouves.map((e) => <button key={e.id} className="bouton petit" style={{ margin: '8px 8px 0 0', borderColor: e.id === eleveId ? 'var(--bordeaux)' : undefined }}
          onClick={() => { setEleveId(e.id); setFraisId('') }}>{nomComplet(e)} · {e.classe}</button>)}
      </Boite>
      {eleve && (
        <Boite titre={`2. Le frais de ${nomComplet(eleve)}`}>
          {!pret ? <Vide>Chargement…</Vide> : !lignes.length ? <Vide>Aucun frais ne concerne cet élève.</Vide> : (
            <div className="tableau"><table>
              <thead><tr><th></th><th>Frais</th><th>Dû</th><th>Payé</th><th>En attente</th><th>Reste</th></tr></thead>
              <tbody>{lignes.map((l) => (
                <tr key={l.frais.id}>
                  <td><input type="radio" name="frais" disabled={l.disponible <= 0} checked={fraisId === l.frais.id} onChange={() => setFraisId(l.frais.id)} aria-label={titreFrais(l.frais)} /></td>
                  <td>{titreFrais(l.frais)}{l.type === 'ARRIERE' && ' (arriéré)'}</td><td>{formater(l.exigible, l.frais.monnaie)}</td>
                  <td>{formater(l.paye, l.frais.monnaie)}</td><td>{formater(l.enAttente, l.frais.monnaie)}</td><td style={{ fontWeight: 600 }}>{formater(l.reste, l.frais.monnaie)}</td>
                </tr>))}</tbody></table></div>)}
          {ligne && (
            <div className="formulaire" style={{ marginTop: 14 }}>
              <Champ label={`Montant reçu (${ligne.frais.monnaie === 'CDF' ? 'FC' : 'USD'})`} valeur={montant} change={setMontant} aide={`Au plus ${formater(ligne.disponible, ligne.frais.monnaie)}`} />
              <Choix label="Mode" valeur={mode} change={setMode} options={Object.entries(MODES) as [keyof typeof MODES, string][]} />
              <button className="bouton principal" disabled={a.occupe} onClick={encaisser}>Encaisser</button>
            </div>)}
          {a.retour}
        </Boite>
      )}
    </>
  )
}

function Recu({ ecole, p, eleve, classe, matricule, frais, percepteur, retour }: {
  ecole: Ecole; p: Paiement; eleve: string; classe: string; matricule: string; frais?: Frais; percepteur: string; retour: () => void
}) {
  const lignes: [string, string][] = [['Référence', p.reference], ['Élève', eleve], ['Matricule', matricule], ['Classe', classe],
    ['Frais', frais ? titreFrais(frais) : ''], ['Montant', formater(p.montant, p.monnaie)], ['Mode', MODES[p.mode as keyof typeof MODES] ?? p.mode],
    ['Date', new Date(p.creeLe).toLocaleString('fr-FR')], ['Perçu par', `${percepteur}, percepteur`], ['Validé par', '…………………, trésorier']]
  return (
    <div className="boite" style={{ maxWidth: 620 }}>
      <h2 style={{ fontSize: 22 }}>{ecole.nom}</h2>
      <p className="discret">{[ecole.adresse, ecole.sousDivision && `Sous-division ${ecole.sousDivision}`, ecole.telephone].filter(Boolean).join(' · ')}</p>
      <h3 style={{ margin: '16px 0 8px' }}>Reçu de paiement</h3>
      <table style={{ minWidth: 0 }}><tbody>{lignes.map(([l, v]) => <tr key={l}><th style={{ background: '#EEF4FB', width: 160 }}>{l}</th><td>{v}</td></tr>)}</tbody></table>
      <p className="discret" style={{ marginTop: 10 }}>En attente de validation par le trésorier.</p>
      <div className="formulaire pas-imprime" style={{ marginTop: 14 }}>
        <button className="bouton principal" onClick={() => window.print()}>Imprimer le reçu</button>
        <button className="bouton" onClick={retour}>Nouveau paiement</button>
      </div>
    </div>
  )
}

function Valider({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const { liste: paiements } = usePaiements(ecole.code)
  const { liste: frais } = useFrais(ecole.code)
  const { eleves } = useEleves(ecole.code)
  const { liste: graces } = useGraces(ecole.code)
  const [motifs, setMotifs] = useState<Record<string, string>>({})
  const a = useAction()
  const attente = (paiements ?? []).filter((p) => p.statut === 'EN_ATTENTE').sort((x, y) => x.creeLe - y.creeLe)
  const decider = (p: Paiement, valider: boolean) => a.lancer(async () => {
    if (p.auteurId === moi.adresse) throw new Refus('Vous ne pouvez pas décider d\'un paiement que vous avez saisi.')
    const motif = nettoyer(motifs[p.id] ?? '')
    if (!valider && !motif) throw new Refus('Écrivez le motif du rejet.')
    if (valider && p.corrigeId == null) {
      const f = frais?.find((x) => x.id === p.fraisId), e = eleves?.find((x) => x.id === p.eleveId)
      if (f && e) {
        const g = graces?.find((x) => x.id === `${f.annee.trim() || ecole.anneeScolaire}_${e.id}`)
        const valide = (paiements ?? []).filter((x) => x.eleveId === e.id && x.fraisId === f.id && x.statut === 'VALIDE').reduce((s, x) => s + x.montant, 0)
        const exigible = f.connexe || !g || g.statut !== 'APPROUVEE' ? f.montant : Math.floor(f.montant * (g.grace === 'MOITIE' ? 50 : 0) / 100)
        if (p.montant > exigible - valide) throw new Refus('Ce montant dépasse ce qui reste dû pour ce frais. Un autre paiement a déjà été validé : vérifiez, puis rejetez avec un motif.')
      }
    }
    await operation(ecole.code, moi.adresse, valider ? 'PAIEMENT_VALIDE' : 'PAIEMENT_REJETE', p.reference, async (t, e) => {
      const ref = doc(e, 'paiements', p.id)
      const actuel = await t.get(ref)
      if (actuel.get('statut') !== 'EN_ATTENTE') throw new Refus('Ce paiement avait déjà été traité.')
      const annulation = valider && p.corrigeId ? doc(e, 'annulations', p.corrigeId) : null
      if (annulation && (await t.get(annulation)).exists()) throw new Refus("Le paiement d'origine est déjà annulé.")
      t.update(ref, { statut: valider ? 'VALIDE' : 'REJETE', validateurId: moi.adresse, decideLe: Date.now(), motifRejet: valider ? null : motif, modifieLe: maintenant() })
      if (annulation) t.set(annulation, { correctionId: p.id })
    })
  }, valider ? 'Paiement validé.' : 'Paiement rejeté.')
  const nom = (id: string) => { const e = eleves?.find((x) => x.id === id); return e ? `${nomComplet(e)} (${e.classe})` : '' }
  return (
    <>
      {a.retour}
      <div className="tableau"><table>
        <thead><tr><th>Référence</th><th>Élève</th><th>Frais</th><th>Montant</th><th>Date</th><th>Motif si rejet</th><th></th></tr></thead>
        <tbody>{attente.map((p) => (
          <tr key={p.id}><td>{p.reference}{p.corrigeId && ' (correction)'}</td><td>{nom(p.eleveId)}</td>
            <td>{(() => { const f = frais?.find((x) => x.id === p.fraisId); return f ? titreFrais(f) : '' })()}</td>
            <td style={{ fontWeight: 600 }}>{formater(p.montant, p.monnaie)}</td><td>{dateCourte(p.creeLe)}</td>
            <td><input className="note" style={{ width: 160 }} value={motifs[p.id] ?? ''} onChange={(e) => setMotifs({ ...motifs, [p.id]: e.target.value })} aria-label="Motif du rejet" /></td>
            <td style={{ whiteSpace: 'nowrap' }}>
              <button className="bouton petit principal" disabled={a.occupe || p.auteurId === moi.adresse} onClick={() => decider(p, true)}>Valider</button>{' '}
              <button className="bouton petit" disabled={a.occupe || p.auteurId === moi.adresse} onClick={() => decider(p, false)}>Rejeter</button>
            </td></tr>))}</tbody>
      </table>{paiements && !attente.length && <Vide>Aucun paiement en attente.</Vide>}</div>
    </>
  )
}

function Historique({ ecole }: { ecole: Ecole }) {
  const { liste: paiements, erreur } = usePaiements(ecole.code)
  const { liste: frais } = useFrais(ecole.code)
  const { eleves } = useEleves(ecole.code)
  const [statut, setStatut] = useState('')
  const liste = useMemo(() => (paiements ?? []).filter((p) => !statut || p.statut === statut).sort((a, b) => b.creeLe - a.creeLe), [paiements, statut])
  return (
    <>
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="formulaire pas-imprime">
        <Choix label="Statut" valeur={statut} change={setStatut} options={[['', 'Tous'], ['EN_ATTENTE', 'En attente'], ['VALIDE', 'Validés'], ['REJETE', 'Rejetés']]} />
        <button className="bouton" onClick={() => window.print()}>Imprimer</button>
      </div>
      <div className="tableau"><table>
        <thead><tr><th>Référence</th><th>Élève</th><th>Frais</th><th>Montant</th><th>Date</th><th>Statut</th></tr></thead>
        <tbody>{liste.map((p) => { const e = eleves?.find((x) => x.id === p.eleveId), f = frais?.find((x) => x.id === p.fraisId)
          return <tr key={p.id}><td>{p.reference}</td><td>{e ? nomComplet(e) : ''}</td><td>{f ? titreFrais(f) : ''}</td>
            <td>{formater(p.montant, p.monnaie)}</td><td>{dateCourte(p.creeLe)}</td>
            <td><span className={`etat ${p.statut}`}>{p.statut === 'EN_ATTENTE' ? 'En attente' : p.statut === 'VALIDE' ? 'Validé' : 'Rejeté'}</span>{p.motifRejet && ` ${p.motifRejet}`}</td></tr> })}</tbody>
      </table>{paiements && !liste.length && <Vide>Aucun paiement.</Vide>}</div>
    </>
  )
}

export function Centralisation({ ecole }: { ecole: Ecole; moi: Membre }) {
  const { eleves } = useEleves(ecole.code)
  const { liste: frais } = useFrais(ecole.code)
  const { liste: paiements } = usePaiements(ecole.code)
  const { liste: graces } = useGraces(ecole.code)
  const { liste: reins } = useReinscriptions(ecole.code)
  const [classe, setClasse] = useState('')
  if (!eleves || !frais || !paiements || !graces || !reins) return <Vide>Chargement…</Vide>
  const actifs = eleves.filter((e) => e.statut === 'ACTIF')
  const classes = [...new Set(actifs.map((e) => e.classe))].sort()
  const lignes = actifs.filter((e) => !classe || e.classe === classe).sort((a, b) => a.classe.localeCompare(b.classe) || nomComplet(a).localeCompare(nomComplet(b)))
    .map((e) => ({ e, t: totaux(lignesEleve(e, ecole, frais, paiements, graces, reins)) }))
  const general = lignes.reduce((g, { t }) => { for (const [m, v] of Object.entries(t)) { const x = (g[m as Monnaie] ??= { exigible: 0, paye: 0, reste: 0 }); x.exigible += v!.exigible; x.paye += v!.paye; x.reste += v!.reste } return g },
    {} as Partial<Record<Monnaie, { exigible: number; paye: number; reste: number }>>)
  const montrer = (t: Partial<Record<Monnaie, { exigible: number; paye: number; reste: number }>>, k: 'exigible' | 'paye' | 'reste') =>
    (Object.keys(t) as Monnaie[]).map((m) => formater(t[m]![k], m)).join(' · ') || '—'
  return (
    <>
      <div className="entete"><h2 style={{ fontSize: 24 }}>Centralisation</h2><button className="bouton pas-imprime" onClick={() => window.print()}>Imprimer</button></div>
      <div className="grille">
        <div className="boite"><p className="discret">Total dû</p><div style={{ fontWeight: 700 }}>{montrer(general, 'exigible')}</div></div>
        <div className="boite"><p className="discret">Payé (validé)</p><div style={{ fontWeight: 700 }}>{montrer(general, 'paye')}</div></div>
        <div className="boite"><p className="discret">Reste à payer</p><div style={{ fontWeight: 700, color: 'var(--bordeaux)' }}>{montrer(general, 'reste')}</div></div>
      </div>
      <div className="formulaire pas-imprime"><Choix label="Classe" valeur={classe} change={setClasse} options={[['', 'Toutes'], ...classes.map((c): [string, string] => [c, c])]} /></div>
      <div className="tableau"><table>
        <thead><tr><th>Élève</th><th>Classe</th><th>Dû</th><th>Payé</th><th>Reste</th></tr></thead>
        <tbody>{lignes.map(({ e, t }) => <tr key={e.id}><td style={{ fontWeight: 600 }}>{nomComplet(e)}</td><td>{e.classe}</td>
          <td>{montrer(t, 'exigible')}</td><td>{montrer(t, 'paye')}</td><td>{montrer(t, 'reste')}</td></tr>)}</tbody>
      </table></div>
    </>
  )
}

export const peutVoirFinances = (r: Role) => ['ADMINISTRATEUR', 'PERCEPTEUR', 'TRESORIER', 'PREFET', 'CAISSIER', 'PROVISEUR'].includes(r)
