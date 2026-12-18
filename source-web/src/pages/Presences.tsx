import { useEffect, useState } from 'react'
import { doc } from 'firebase/firestore'
import { MARQUES, nomComplet, type Ecole, type Membre } from '../metier'
import { useAppels, useEleves } from '../donnees'
import { maintenant, operation, Refus } from '../ecriture'
import { aujourdhui, cleClasse, nettoyer } from '../texte'
import { Boite, Champ, Choix, useAction, Vide } from '../ui'

type Code = keyof typeof MARQUES
const APPELANTS = ['PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE', 'ENSEIGNANT']

export default function Presences({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const { eleves } = useEleves(ecole.code)
  const { liste: appels, erreur } = useAppels(ecole.code)
  const classes = [...new Set((eleves ?? []).filter((e) => e.statut === 'ACTIF').map((e) => e.classe))].sort()
  const [classe, setClasse] = useState(''), [jour, setJour] = useState(aujourdhui()), [seance, setSeance] = useState<'MATIN' | 'APRES_MIDI'>('MATIN')
  const [marques, setMarques] = useState<Record<string, Code>>({}), [motif, setMotif] = useState('')
  const a = useAction()
  const id = classe ? `${cleClasse(classe)}_${jour}_${seance}` : ''
  const existant = appels?.find((x) => x.id === id)
  const liste = (eleves ?? []).filter((e) => e.statut === 'ACTIF' && e.classe === classe).sort((x, y) => nomComplet(x).localeCompare(nomComplet(y)))
  useEffect(() => {
    setMarques(existant ? (existant.marques as Record<string, Code>) : Object.fromEntries(liste.map((e) => [e.id, 'P' as Code])))
    setMotif('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, existant?.version, liste.length])
  const peut = APPELANTS.includes(moi.role)
  const enregistrer = () => a.lancer(async () => {
    if (!classe) throw new Refus('Choisissez la classe.')
    if (jour > aujourdhui()) throw new Refus("On ne fait pas l'appel d'un jour qui n'est pas encore arrivé.")
    if (!liste.length) throw new Refus("Cette classe n'a aucun élève.")
    if (existant && !nettoyer(motif)) throw new Refus("Cet appel est déjà fait. Écrivez le motif de la correction.")
    const absents = liste.filter((e) => marques[e.id] === 'A').length
    const detail = `${classe}, ${jour}, ${seance === 'MATIN' ? 'avant' : 'après'} la récréation : ${absents} absent(s)`
    await operation(ecole.code, moi.adresse, existant ? 'CORRECTION_APPEL' : 'APPEL', detail, async (t, e) => {
      const ref = doc(e, 'appels', id)
      const actuel = await t.get(ref)
      const propres = Object.fromEntries(liste.map((x) => [x.id, marques[x.id] ?? 'P']))
      if (!existant) {
        if (actuel.exists()) throw new Refus("Quelqu'un d'autre avait déjà fait cet appel. Le sien est gardé ; corrigez-le s'il le faut.")
        t.set(ref, { classe, jour, seance, marques: propres, auteurId: moi.adresse, quand: Date.now(), version: 1, motifCorrection: null, modifieLe: maintenant() })
      } else {
        if (Number(actuel.get('version')) !== existant.version) throw new Refus("Quelqu'un d'autre a corrigé cet appel entre-temps. Vérifiez, puis recommencez.")
        t.update(ref, { marques: propres, auteurId: moi.adresse, quand: Date.now(), version: existant.version + 1, motifCorrection: nettoyer(motif), modifieLe: maintenant() })
      }
    })
  }, 'Appel enregistré.')
  return (
    <>
      <h2 style={{ fontSize: 24 }}>Présences</h2>
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="formulaire pas-imprime">
        <Choix label="Classe" valeur={classe} change={setClasse} options={[['', 'Choisissez…'], ...classes.map((c): [string, string] => [c, c])]} />
        <Champ label="Jour" type="date" valeur={jour} change={setJour} />
        <Choix label="Séance" valeur={seance} change={setSeance} options={[['MATIN', 'Avant la récréation'], ['APRES_MIDI', 'Après la récréation']]} />
      </div>
      {classe && (
        <Boite titre={existant ? `Appel déjà fait (version ${existant.version})` : 'Nouvel appel'}>
          {!liste.length ? <Vide>Aucun élève dans cette classe.</Vide> : (
            <div className="tableau"><table>
              <thead><tr><th>Élève</th><th>Présence</th></tr></thead>
              <tbody>{liste.map((e) => <tr key={e.id}><td style={{ fontWeight: 600 }}>{nomComplet(e)}</td><td><div className="marques">
                {(Object.keys(MARQUES) as Code[]).map((c) => <button key={c} title={MARQUES[c]} aria-label={`${nomComplet(e)} : ${MARQUES[c]}`} aria-pressed={marques[e.id] === c}
                  className={marques[e.id] === c ? 'on' : ''} disabled={!peut} onClick={() => setMarques({ ...marques, [e.id]: c })}>{c}</button>)}</div></td></tr>)}</tbody>
            </table></div>)}
          <p className="discret" style={{ marginTop: 8 }}>P : présent · A : absent · R : en retard · J : absence justifiée</p>
          {peut ? (
            <div className="formulaire" style={{ marginTop: 12 }}>
              {existant && <Champ label="Motif de la correction" valeur={motif} change={setMotif} />}
              <button className="bouton principal" disabled={a.occupe} onClick={enregistrer}>{existant ? 'Corriger l\'appel' : 'Enregistrer l\'appel'}</button>
            </div>) : <p className="discret">L'appel est fait par le préfet de discipline, le proviseur, le secrétaire ou les enseignants.</p>}
          {a.retour}
        </Boite>)}
    </>
  )
}
