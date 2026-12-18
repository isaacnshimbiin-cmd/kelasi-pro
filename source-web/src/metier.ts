// Règles métier partagées avec la tablette (voir metier/*.kt et firestore.rules).
export type Role =
  | 'ADMINISTRATEUR' | 'PREFET' | 'PREFET_DISCIPLINE' | 'PROVISEUR' | 'SECRETAIRE'
  | 'ENSEIGNANT' | 'PERCEPTEUR' | 'TRESORIER' | 'CAISSIER'

export const LIBELLE_ROLE: Record<Role, string> = {
  ADMINISTRATEUR: 'Administrateur', PREFET: 'Préfet des études', PREFET_DISCIPLINE: 'Préfet de discipline',
  PROVISEUR: 'Proviseur', SECRETAIRE: 'Secrétaire', ENSEIGNANT: 'Enseignant', PERCEPTEUR: 'Percepteur',
  TRESORIER: 'Trésorier', CAISSIER: 'Caissier',
}

const dans = (r: Role, liste: Role[]) => liste.includes(r)
export const Droits = {
  finances: (r: Role) => dans(r, ['ADMINISTRATEUR', 'PERCEPTEUR', 'TRESORIER', 'PREFET', 'CAISSIER', 'PROVISEUR']),
  pedagogie: (r: Role) => dans(r, ['ADMINISTRATEUR', 'PREFET', 'PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE', 'ENSEIGNANT']),
  bureau: (r: Role) => dans(r, ['ADMINISTRATEUR', 'SECRETAIRE', 'PREFET', 'PROVISEUR']),
  organise: (r: Role) => dans(r, ['ADMINISTRATEUR', 'PREFET', 'PROVISEUR']),
}

export const SUPPORT = {
  adresses: ['isaacnshimbi.in@gmail.com', 'laboussolcenter@gmail.com'],
  email: 'laboussolcenter@gmail.com',
  telephone: '+243 824 816 333',
}

export interface Ecole {
  code: string; nom: string; niveau: string; anneeScolaire: string; adresse: string
  sousDivision: string; responsable: string; telephone: string; monnaies: string[]
}
export interface Membre { adresse: string; nom: string; code: string; role: Role; actif: boolean }
export interface Eleve {
  id: string; matricule: string; prenom: string; nom: string; postnom: string; classe: string
  sexe: string; parentNom: string; parentTelephone: string; statut: string; inscritLe: number
}
// Même ordre que la tablette : prénom, nom, postnom.
export const nomComplet = (e: Pick<Eleve, 'nom' | 'postnom' | 'prenom'>) =>
  [e.prenom, e.nom, e.postnom].filter(Boolean).join(' ')
