import { useEffect, useState } from 'react'
import { doc } from 'firebase/firestore'
import { EPREUVES, nomComplet, type Ecole, type Epreuve, type Membre } from '../metier'
import { useClasses, useClotures, useCotes, useCours, useEleves } from '../donnees'
import { maintenant, operation, Refus } from '../ecriture'
import { cleClasse, nettoyer } from '../texte'
import { Boite, Champ, Choix, useAction, Vide } from '../ui'

/** Points.analyser / formater : les points sont gardés en dixièmes, « 12,5 » vaut 125. */
const lire = (t: string) => { const v = t.trim(); if (!/^\d{1,3}([.,]\d)?$/.test(v)) return null; const [a, b] = v.split(/[.,]/); return Number(a) * 10 + Number(b ?? 0) }
const ecrire = (d: number) => `${Math.floor(d / 10)}${d % 10 ? ',' + (d % 10) : ''}`

export default function Points({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const { eleves } = useEleves(ecole.code)
  const { liste: cours } = useCours(ecole.code)
  const { liste: cotes } = useCotes(ecole.code)
  const { liste: clotures } = useClotures(ecole.code)
  const { liste: classes } = useClasses(ecole.code)
  const [classe, setClasse] = useState(''), [coursId, setCoursId] = useState(''), [epreuve, setEpreuve] = useState<Epreuve>('P1')
  const [saisie, setSaisie] = useState<Record<string, string>>({}), [motif, setMotif] = useState('')
  const a = useAction()
  const deLAnnee = (cours ?? []).filter((c) => c.annee === ecole.anneeScolaire && c.actif)
  const nomsClasses = [...new Set(deLAnnee.map((c) => c.classe))].sort()
  const coursClasse = deLAnnee.filter((c) => c.classe === classe).sort((x, y) => x.ordre - y.ordre || x.nom.localeCompare(y.nom))
  const leCours = coursClasse.find((c) => c.id === coursId)
  const cote = cotes?.find((c) => c.id === `${coursId}_${epreuve}`)
  const fermee = !!leCours && clotures?.find((c) => c.id === `${leCours.annee}_${leCours.classeCle}_${epreuve}`)?.ferme === true
  const maximum = !leCours ? 0 : epreuve === 'REP' ? 100 : epreuve.startsWith('E') ? leCours.examen : leCours.periode
  const titulaire = classes?.find((c) => c.nom === classe)?.titulaireId
  const charge = !!leCours && (leCours.enseignantId === moi.adresse || titulaire === moi.adresse)
  const liste = (eleves ?? []).filter((e) => e.statut === 'ACTIF' && e.classe === classe).sort((x, y) => nomComplet(x).localeCompare(nomComplet(y)))
  useEffect(() => {
    setSaisie(Object.fromEntries(Object.entries(cote?.points ?? {}).map(([k, v]) => [k, ecrire(Number(v))])))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coursId, epreuve, cote?.version])
  const enregistrer = () => a.lancer(async () => {
    if (!leCours) throw new Refus('Choisissez le cours.')
    if (!charge) throw new Refus("Seuls l'enseignant de ce cours et le titulaire de la classe saisissent ces points.")
    if (fermee) throw new Refus('Cette épreuve est clôturée. Demandez au préfet des études ou au proviseur de la rouvrir.')
    if (maximum === 0) throw new Refus("Ce cours n'a pas d'examen.")
    const points: Record<string, number> = {}
    for (const e of liste) {
      const v = (saisie[e.id] ?? '').trim()
      if (!v) continue
      const d = lire(v)
      if (d == null || d > maximum * 10) throw new Refus(`Point incorrect pour ${nomComplet(e)} : au plus ${maximum}.`)
      points[e.id] = d
    }
    const presents = new Set(liste.map((e) => e.id))
    const anciens = Object.fromEntries(Object.entries(cote?.points ?? {}).map(([k, v]) => [k, Number(v)]))
    const nouveaux = { ...Object.fromEntries(Object.entries(anciens).filter(([k]) => !presents.has(k))), ...points }
    if (JSON.stringify(Object.entries(nouveaux).sort()) === JSON.stringify(Object.entries(anciens).sort())) throw new Refus("Rien n'a changé.")
    const version = cote?.version ?? 0
    const changes = liste.filter((e) => anciens[e.id] !== nouveaux[e.id]).map((e) => `${nomComplet(e)} ${anciens[e.id] != null ? ecrire(anciens[e.id]) + ' → ' : ''}${nouveaux[e.id] != null ? ecrire(nouveaux[e.id]) : 'vide'}`)
    await operation(ecole.code, moi.adresse, 'POINTS', `${leCours.classe}, ${leCours.nom}, ${EPREUVES[epreuve].toLowerCase()} : ${changes.join(' ; ')}`, async (t, e) => {
      const ref = doc(e, 'cotes', `${coursId}_${epreuve}`)
      const actuel = await t.get(ref)
      if (Number(actuel.get('version') ?? 0) !== version) throw new Refus("Quelqu'un d'autre a changé ces points entre-temps.")
      if (!actuel.exists()) t.set(ref, { coursId, epreuve, points: nouveaux, auteurId: moi.adresse, quand: Date.now(), version: 1, modifieLe: maintenant() })
      else t.update(ref, { points: nouveaux, auteurId: moi.adresse, quand: Date.now(), version: version + 1, modifieLe: maintenant() })
    })
  }, 'Points enregistrés.')
  const cloturer = (ferme: boolean) => a.lancer(async () => {
    if (!classe) throw new Refus('Choisissez la classe.')
    if (!ferme && !nettoyer(motif)) throw new Refus('Écrivez pourquoi vous rouvrez cette épreuve.')
    const id = `${ecole.anneeScolaire}_${cleClasse(classe)}_${epreuve}`
    await operation(ecole.code, moi.adresse, ferme ? 'CLOTURE' : 'REOUVERTURE', `${classe}, ${EPREUVES[epreuve].toLowerCase()}${ferme ? '' : ` rouverte : ${nettoyer(motif)}`}`, (t, e) => {
      t.set(doc(e, 'clotures', id), { annee: ecole.anneeScolaire, classe, classeCle: cleClasse(classe), epreuve, ferme, auteurId: moi.adresse, quand: Date.now(), motif: ferme ? '' : nettoyer(motif), modifieLe: maintenant() })
    })
  }, ferme ? 'Épreuve clôturée.' : 'Épreuve rouverte.')
  return (
    <>
      <h2 style={{ fontSize: 24 }}>Points</h2>
      <div className="formulaire pas-imprime">
        <Choix label="Classe" valeur={classe} change={(v) => { setClasse(v); setCoursId('') }} options={[['', 'Choisissez…'], ...nomsClasses.map((c): [string, string] => [c, c])]} />
        <Choix label="Cours" valeur={coursId} change={setCoursId} options={[['', 'Choisissez…'], ...coursClasse.map((c): [string, string] => [c.id, c.nom])]} />
        <Choix label="Épreuve" valeur={epreuve} change={setEpreuve} options={Object.entries(EPREUVES) as [Epreuve, string][]} />
        <button className="bouton" onClick={() => window.print()}>Imprimer</button>
      </div>
      {cours && !nomsClasses.length && <Boite><Vide>Aucun cours pour {ecole.anneeScolaire}. Les cours se créent sur la tablette, dans Classes et cours.</Vide></Boite>}
      {leCours && (
        <Boite titre={`${leCours.nom} — ${EPREUVES[epreuve]} (sur ${maximum})${fermee ? ' — clôturée' : ''}`}>
          <div className="tableau"><table>
            <thead><tr><th>Élève</th><th>Points</th></tr></thead>
            <tbody>{liste.map((e) => <tr key={e.id}><td style={{ fontWeight: 600 }}>{nomComplet(e)}</td>
              <td><input className="note" inputMode="decimal" disabled={!charge || fermee} value={saisie[e.id] ?? ''} aria-label={`Points de ${nomComplet(e)}`}
                onChange={(x) => setSaisie({ ...saisie, [e.id]: x.target.value })} /> / {maximum}</td></tr>)}</tbody>
          </table></div>
          {charge && !fermee && <div className="formulaire pas-imprime" style={{ marginTop: 12 }}><button className="bouton principal" disabled={a.occupe} onClick={enregistrer}>Enregistrer les points</button></div>}
          {!charge && <p className="discret">Seuls l'enseignant de ce cours et le titulaire de la classe saisissent ces points.</p>}
        </Boite>)}
      {classe && ['PREFET', 'PROVISEUR'].includes(moi.role) && (
        <Boite titre={`Clôture de l'épreuve pour ${classe}`}>
          <div className="formulaire">
            <button className="bouton" disabled={a.occupe} onClick={() => cloturer(true)}>Clôturer {EPREUVES[epreuve].toLowerCase()}</button>
            <Champ label="Motif pour rouvrir" valeur={motif} change={setMotif} />
            <button className="bouton" disabled={a.occupe} onClick={() => cloturer(false)}>Rouvrir</button>
          </div>
        </Boite>)}
      {a.retour}
    </>
  )
}
