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
  sousDivision: string; responsable: string; telephone: string; monnaies: ('CDF' | 'USD')[]
  anneeDebut: number; sousDivisionId: string
}
export interface Membre { adresse: string; nom: string; code: string; role: Role; actif: boolean }
export interface Eleve {
  id: string; matricule: string; auteurId: string; prenom: string; nom: string; postnom: string; classe: string
  sexe: string; parentNom: string; parentTelephone: string; statut: string; inscritLe: number
}
// Même ordre que la tablette : prénom, nom, postnom.
export const nomComplet = (e: Pick<Eleve, 'nom' | 'postnom' | 'prenom'>) =>
  [e.prenom, e.nom, e.postnom].filter(Boolean).join(' ')

export const ROLES: Role[] = ['ADMINISTRATEUR', 'PERCEPTEUR', 'TRESORIER', 'CAISSIER', 'PREFET', 'PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE', 'ENSEIGNANT']
export const PREFIXE: Record<Role, string> = { ADMINISTRATEUR: 'A', PERCEPTEUR: 'P', TRESORIER: 'T', PREFET: 'F', PREFET_DISCIPLINE: 'D', PROVISEUR: 'V', SECRETAIRE: 'S', ENSEIGNANT: 'E', CAISSIER: 'C' }
export const financesOuvertes = (niveau: string) => niveau !== 'PRIMAIRE'
export const MODES = { ESPECES: 'Espèces', MOBILE_MONEY: 'Mobile money', BANQUE: 'Banque' } as const
export const STATUTS_ELEVE = { ACTIF: 'Actif', SUSPENDU: 'Suspendu', TRANSFERE: 'Transféré', SORTI: 'Sorti', DIPLOME: 'Diplômé' } as const
export const MARQUES = { P: 'Présent', A: 'Absent', R: 'En retard', J: 'Absence justifiée' } as const
export const SANCTIONS = { AVERTISSEMENT: 'Avertissement', CONVOCATION: 'Convocation des parents', RETENUE: 'Retenue', EXCLUSION: 'Exclusion temporaire', AUTRE: 'Autre mesure' } as const
export const EPREUVES = { P1: '1re période', P2: '2e période', E1: 'Examen du 1er semestre', P3: '3e période', P4: '4e période', E2: 'Examen du 2e semestre', REP: 'Repêchage (sur 100)' } as const
export type Epreuve = keyof typeof EPREUVES
