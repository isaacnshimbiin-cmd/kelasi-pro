import { useState } from 'react'
import { doc, runTransaction } from 'firebase/firestore'
import { db } from '../firebase'
import { LIBELLE_ROLE, PREFIXE, ROLES, type Ecole, type Membre, type Role } from '../metier'
import { useClasses, useMembres } from '../donnees'
import { maintenant, nouvelId, operation, Refus } from '../ecriture'
import { cleClasse, nettoyer, nomPropre } from '../texte'
import { Boite, Champ, Choix, useAction, Vide } from '../ui'

export default function Personnel({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const { liste: membres, erreur } = useMembres(ecole.code)
  const [nom, setNom] = useState(''), [adresse, setAdresse] = useState(''), [role, setRole] = useState<Role>('ENSEIGNANT')
  const a = useAction()
  const admin = moi.role === 'ADMINISTRATEUR'
  const possibles = ROLES.filter((r) => ecole.niveau !== 'PRIMAIRE' || !['PERCEPTEUR', 'TRESORIER', 'CAISSIER'].includes(r))
  const creer = () => a.lancer(async () => {
    const propre = adresse.trim().toLowerCase()
    if (!nettoyer(nom)) throw new Refus('Écrivez le nom de la personne.')
    if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(propre)) throw new Refus("Écrivez l'adresse Gmail complète, par exemple nom@gmail.com.")
    if (membres?.some((m) => m.adresse === propre)) throw new Refus('Cette adresse a déjà un compte.')
    try {
      await runTransaction(db, async (t) => {
        const lieu = doc(db, 'ecoles', ecole.code)
        const comptes = ((await t.get(lieu)).get('comptes') ?? {}) as Record<string, number>
        const numero = (comptes[role] ?? 0) + 1
        const code = `${PREFIXE[role]}${numero}`
        t.update(lieu, { comptes: { ...comptes, [role]: numero }, modifieLe: maintenant() })
        t.set(doc(lieu, 'membres', propre), { nom: nomPropre(nom), code, role, actif: true, appareils: 0, modifieLe: maintenant() })
        t.set(doc(db, 'acces', propre), { ecoleId: ecole.code })
        t.set(doc(lieu, 'journal', nouvelId()), { auteurId: moi.adresse, action: 'CREATION_COMPTE', detail: code, quand: Date.now(), recuLe: maintenant() })
      })
    } catch (e) {
      if (e instanceof Refus) throw e
      throw new Refus("Le serveur a refusé le compte : l'adresse appartient peut-être déjà à une autre école.")
    }
    setNom(''); setAdresse('')
  }, 'Compte créé. La personne se connecte avec cette adresse Gmail.')
  const changerAcces = (m: { adresse: string; actif: boolean; nom: string; code: string }) => a.lancer(async () => {
    if (m.adresse === moi.adresse) throw new Refus('Vous ne pouvez pas retirer votre propre accès.')
    await operation(ecole.code, moi.adresse, m.actif ? 'ACCES_RETIRE' : 'ACCES_RENDU', m.code, (t, e) => {
      t.update(doc(e, 'membres', m.adresse), { actif: !m.actif, modifieLe: maintenant() })
    })
  }, 'Accès changé.')
  return (
    <>
      <h2 style={{ fontSize: 24 }}>Personnel et accès</h2>
      {admin && (
        <Boite titre="Ajouter une personne">
          <div className="formulaire">
            <Champ label="Nom" valeur={nom} change={setNom} />
            <Champ label="Adresse Gmail" type="email" valeur={adresse} change={setAdresse} />
            <Choix label="Profil" valeur={role} change={setRole} options={possibles.map((r): [Role, string] => [r, LIBELLE_ROLE[r]])} />
            <button className="bouton principal" disabled={a.occupe} onClick={creer}>Créer le compte</button>
          </div>
        </Boite>)}
      {a.retour}
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="tableau"><table>
        <thead><tr><th>Nom</th><th>Profil</th><th>Code</th><th>Adresse</th><th>Accès</th></tr></thead>
        <tbody>{[...(membres ?? [])].sort((x, y) => x.role.localeCompare(y.role) || x.nom.localeCompare(y.nom)).map((m) => (
          <tr key={m.adresse}><td style={{ fontWeight: 600 }}>{m.nom}</td><td>{LIBELLE_ROLE[m.role] ?? m.role}</td><td>{m.code}</td><td>{m.adresse}</td>
            <td>{admin && m.adresse !== moi.adresse
              ? <button className="bouton petit" disabled={a.occupe} onClick={() => changerAcces(m)}>{m.actif ? 'Retirer l\'accès' : 'Rendre l\'accès'}</button>
              : <span className={`etat ${m.actif ? 'VALIDE' : 'REJETE'}`}>{m.actif ? 'Actif' : 'Retiré'}</span>}</td></tr>))}</tbody>
      </table>{membres && !membres.length && <Vide>Aucun compte.</Vide>}</div>
    </>
  )
}

export function Classes({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const { liste: classes, erreur } = useClasses(ecole.code)
  const { liste: membres } = useMembres(ecole.code)
  const [nom, setNom] = useState('')
  const a = useAction()
  const admin = moi.role === 'ADMINISTRATEUR'
  const organise = ['ADMINISTRATEUR', 'PREFET', 'PROVISEUR'].includes(moi.role)
  const creer = () => a.lancer(async () => {
    const propre = nettoyer(nom)
    if (!cleClasse(propre)) throw new Refus('Écrivez le nom de la classe.')
    if (classes?.some((c) => c.cle === cleClasse(propre))) throw new Refus('Cette classe existe déjà.')
    await operation(ecole.code, moi.adresse, 'CREATION_CLASSE', propre, async (t, e) => {
      const ref = doc(e, 'classes', cleClasse(propre))
      if (!(await t.get(ref)).exists()) t.set(ref, { nom: propre, auteurId: moi.adresse, modifieLe: maintenant() })
    })
    setNom('')
  }, 'Classe créée.')
  const titulaire = (cle: string, nomClasse: string, id: string) => a.lancer(async () => {
    const personne = membres?.find((m) => m.adresse === id)
    await operation(ecole.code, moi.adresse, 'TITULAIRE', `${nomClasse} : ${personne?.nom ?? 'aucun'}`, (t, e) => {
      t.update(doc(e, 'classes', cle), { titulaireId: id || null, modifieLe: maintenant() })
    })
  }, 'Titulaire changé.')
  const enseignants = (membres ?? []).filter((m) => m.actif)
  return (
    <>
      <h2 style={{ fontSize: 24 }}>Classes et options</h2>
      {admin && <Boite titre="Nouvelle classe"><div className="formulaire">
        <Champ label="Nom de la classe" valeur={nom} change={setNom} aide="Par exemple : 3e Vétérinaire" />
        <button className="bouton principal" disabled={a.occupe} onClick={creer}>Créer</button></div></Boite>}
      {a.retour}
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="tableau"><table>
        <thead><tr><th>Classe</th><th>Titulaire</th></tr></thead>
        <tbody>{[...(classes ?? [])].sort((x, y) => x.nom.localeCompare(y.nom)).map((c) => (
          <tr key={c.cle}><td style={{ fontWeight: 600 }}>{c.nom}</td>
            <td>{organise
              ? <select className="note" style={{ width: 260 }} value={c.titulaireId ?? ''} aria-label={`Titulaire de ${c.nom}`} disabled={a.occupe} onChange={(e) => titulaire(c.cle, c.nom, e.target.value)}>
                  <option value="">Aucun</option>{enseignants.map((m) => <option key={m.adresse} value={m.adresse}>{m.nom} ({LIBELLE_ROLE[m.role]})</option>)}</select>
              : membres?.find((m) => m.adresse === c.titulaireId)?.nom ?? '—'}</td></tr>))}</tbody>
      </table></div>
    </>
  )
}
