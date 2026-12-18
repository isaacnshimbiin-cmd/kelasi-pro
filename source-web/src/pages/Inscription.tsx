import { useState } from 'react'
import { doc } from 'firebase/firestore'
import type { Ecole, Membre } from '../metier'
import { useClasses } from '../donnees'
import { maintenant, nouvelId, operation, Refus } from '../ecriture'
import { cleClasse, identifiantKel, matricule, nettoyer, nomPropre, normaliser } from '../texte'
import { Boite, Champ, Choix, useAction } from '../ui'

const BUREAU = ['ADMINISTRATEUR', 'SECRETAIRE', 'PREFET', 'PROVISEUR']

/** Inscription d'un élève : même fiche et même numéro d'ordre que sur la tablette. */
export default function Inscription({ ecole, moi, fini }: { ecole: Ecole; moi: Membre; fini: () => void }) {
  const { liste: classes } = useClasses(ecole.code)
  const bureau = BUREAU.includes(moi.role)
  const possibles = (classes ?? []).filter((c) => bureau || c.titulaireId === moi.adresse).sort((a, b) => a.nom.localeCompare(b.nom))
  const [f, setF] = useState({ prenom: '', nom: '', postnom: '', sexe: '', naissance: '', lieuNaissance: '', adresse: '', classe: '', parentNom: '', parentTelephone: '', numeroSernie: '' })
  const champ = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v })
  const a = useAction()
  const inscrire = () => a.lancer(async () => {
    if (!normaliser(f.prenom) || !normaliser(f.nom)) throw new Refus('Écrivez au moins le prénom et le nom.')
    if (!f.classe) throw new Refus('Choisissez la classe.')
    const fiche = {
      prenom: nomPropre(f.prenom), nom: nomPropre(f.nom), postnom: nomPropre(f.postnom), sexe: f.sexe, naissance: f.naissance,
      lieuNaissance: nomPropre(f.lieuNaissance), adresse: nettoyer(f.adresse), classe: f.classe, parentNom: nomPropre(f.parentNom),
      parentTelephone: nettoyer(f.parentTelephone), numeroSernie: nettoyer(f.numeroSernie), statut: 'ACTIF',
    }
    const id = nouvelId()
    const nomComplet = [fiche.prenom, fiche.nom, fiche.postnom].filter(Boolean).join(' ')
    let donne = ''
    await operation(ecole.code, moi.adresse, 'INSCRIPTION', nomComplet, async (t, e) => {
      const numero = Number((await t.get(e)).get('prochainNumero'))
      if (!numero) throw new Refus("Le numéro d'ordre de l'école est introuvable.")
      donne = matricule(ecole.code, fiche.prenom, fiche.nom, fiche.postnom, numero)
      t.set(doc(e, 'eleves', id), {
        ...fiche, matricule: donne, numero, identifiantKel: identifiantKel(), inscritLe: Math.max(Date.now(), ecole.anneeDebut + 1),
        auteurId: moi.adresse, classeCleInscription: cleClasse(f.classe), modifieLe: maintenant(),
      })
      t.update(e, { prochainNumero: numero + 1, dernierEleve: id, modifieLe: maintenant() })
    })
    setF({ ...f, prenom: '', nom: '', postnom: '', naissance: '', lieuNaissance: '', parentNom: '', parentTelephone: '', numeroSernie: '' })
    a.setErreur('')
    return donne
  }, 'Élève inscrit.')
  return (
    <Boite titre="Inscrire un élève">
      {!possibles.length && classes && <p className="discret">Vous ne pouvez inscrire que dans la classe dont vous êtes titulaire.</p>}
      <div className="formulaire">
        <Champ label="Prénom" valeur={f.prenom} change={champ('prenom')} />
        <Champ label="Nom" valeur={f.nom} change={champ('nom')} />
        <Champ label="Postnom" valeur={f.postnom} change={champ('postnom')} />
        <Choix label="Sexe" valeur={f.sexe} change={champ('sexe')} options={[['', '—'], ['F', 'Féminin'], ['M', 'Masculin']]} />
        <Champ label="Date de naissance" type="date" valeur={f.naissance} change={champ('naissance')} />
        <Champ label="Lieu de naissance" valeur={f.lieuNaissance} change={champ('lieuNaissance')} />
        <Champ label="Adresse" valeur={f.adresse} change={champ('adresse')} />
        <Choix label="Classe" valeur={f.classe} change={champ('classe')} options={[['', 'Choisissez…'], ...possibles.map((c): [string, string] => [c.nom, c.nom])]} />
        <Champ label="Nom du parent" valeur={f.parentNom} change={champ('parentNom')} />
        <Champ label="Téléphone du parent" type="tel" valeur={f.parentTelephone} change={champ('parentTelephone')} />
        <Champ label="Numéro SERNIE" valeur={f.numeroSernie} change={champ('numeroSernie')} />
      </div>
      <div className="formulaire" style={{ marginTop: 12 }}>
        <button className="bouton principal" disabled={a.occupe} onClick={inscrire}>Inscrire</button>
        <button className="bouton" onClick={fini}>Fermer</button>
      </div>
      {a.retour}
      <p className="discret" style={{ marginTop: 8 }}>La photo de l'élève se prend sur la tablette.</p>
    </Boite>
  )
}
