import { useEffect, useState } from 'react'
import { collection, onSnapshot, type DocumentSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import type { Eleve, Epreuve, Role } from './metier'
import type { Monnaie } from './argent'

const t = (v: unknown) => (typeof v === 'string' ? v : '')
const n = (v: unknown) => (typeof v === 'number' ? v : Number(v ?? 0) || 0)
const tn = (v: unknown) => (typeof v === 'string' ? v : null)

/** Une liste de l'école, en direct depuis le serveur. */
function useListe<T>(code: string, nom: string, lire: (d: DocumentSnapshot) => T, actif = true) {
  const [liste, setListe] = useState<T[] | null>(actif ? null : [])
  const [erreur, setErreur] = useState('')
  useEffect(() => {
    if (!actif) return
    return onSnapshot(collection(db, 'ecoles', code, nom),
      (s) => { setErreur(''); setListe(s.docs.map(lire)) },
      () => setErreur('Impossible de lire ces données. Vérifiez Internet ou vos droits.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, nom, actif])
  return { liste, erreur }
}

export const useEleves = (code: string) => {
  const { liste, erreur } = useListe<Eleve>(code, 'eleves', (d) => ({
    id: d.id, matricule: t(d.get('matricule')), auteurId: t(d.get('auteurId')), prenom: t(d.get('prenom')), nom: t(d.get('nom')),
    postnom: t(d.get('postnom')), classe: t(d.get('classe')), sexe: t(d.get('sexe')), parentNom: t(d.get('parentNom')),
    parentTelephone: t(d.get('parentTelephone')), statut: t(d.get('statut')) || 'ACTIF', inscritLe: n(d.get('inscritLe')),
  }))
  return { eleves: liste, erreur }
}

export interface Classe { cle: string; nom: string; titulaireId: string | null }
export const useClasses = (code: string) =>
  useListe<Classe>(code, 'classes', (d) => ({ cle: d.id, nom: t(d.get('nom')), titulaireId: tn(d.get('titulaireId')) }))

export interface Frais { id: string; libelle: string; periode: string; classe: string | null; montant: number; monnaie: Monnaie; annee: string; connexe: boolean }
export const titreFrais = (f: Frais) => (f.periode ? `${f.libelle}, ${f.periode}` : f.libelle)
export const useFrais = (code: string, actif = true) => useListe<Frais>(code, 'frais', (d) => ({
  id: d.id, libelle: t(d.get('libelle')), periode: t(d.get('periode')), classe: tn(d.get('classe')), montant: n(d.get('montant')),
  monnaie: t(d.get('monnaie')) as Monnaie, annee: t(d.get('annee')), connexe: d.get('connexe') === true,
}), actif)

export type StatutPaiement = 'EN_ATTENTE' | 'VALIDE' | 'REJETE'
export interface Paiement {
  id: string; reference: string; eleveId: string; fraisId: string; montant: number; monnaie: Monnaie; mode: string
  statut: StatutPaiement; auteurId: string; creeLe: number; validateurId: string | null; motifRejet: string | null; corrigeId: string | null
}
export const usePaiements = (code: string, actif = true) => useListe<Paiement>(code, 'paiements', (d) => ({
  id: d.id, reference: t(d.get('reference')), eleveId: t(d.get('eleveId')), fraisId: t(d.get('fraisId')), montant: n(d.get('montant')),
  monnaie: t(d.get('monnaie')) as Monnaie, mode: t(d.get('mode')), statut: t(d.get('statut')) as StatutPaiement, auteurId: t(d.get('auteurId')),
  creeLe: n(d.get('creeLe')), validateurId: tn(d.get('validateurId')), motifRejet: tn(d.get('motifRejet')), corrigeId: tn(d.get('corrigeId')),
}), actif)

export interface GraceDoc { id: string; eleveId: string; annee: string; grace: 'MOITIE' | 'EXONERE'; statut: string }
export const useGraces = (code: string, actif = true) => useListe<GraceDoc>(code, 'graces', (d) => ({
  id: d.id, eleveId: t(d.get('eleveId')), annee: t(d.get('annee')), grace: t(d.get('grace')) as GraceDoc['grace'], statut: t(d.get('statut')),
}), actif)

export interface ReinscriptionDoc { id: string; eleveId: string; annee: string; classeAvant: string }
export const useReinscriptions = (code: string) => useListe<ReinscriptionDoc>(code, 'reinscriptions', (d) => ({
  id: d.id, eleveId: t(d.get('eleveId')), annee: t(d.get('annee')), classeAvant: t(d.get('classeAvant')),
}))

export interface Depense {
  id: string; motif: string; montant: number; monnaie: Monnaie; statut: 'DEMANDEE' | 'APPROUVEE' | 'REJETEE'
  auteurId: string; demandeLe: number; approbateurId: string | null; motifRejet: string | null
}
export const useDepenses = (code: string, actif = true) => useListe<Depense>(code, 'depenses', (d) => ({
  id: d.id, motif: t(d.get('motif')), montant: n(d.get('montant')), monnaie: t(d.get('monnaie')) as Monnaie, statut: t(d.get('statut')) as Depense['statut'],
  auteurId: t(d.get('auteurId')), demandeLe: n(d.get('demandeLe')), approbateurId: tn(d.get('approbateurId')), motifRejet: tn(d.get('motifRejet')),
}), actif)

export interface MembreDoc { adresse: string; nom: string; code: string; role: Role; actif: boolean; appareils: number }
export const useMembres = (code: string) => useListe<MembreDoc>(code, 'membres', (d) => ({
  adresse: d.id, nom: t(d.get('nom')), code: t(d.get('code')), role: t(d.get('role')) as Role, actif: d.get('actif') === true, appareils: n(d.get('appareils')),
}))

export interface Appel { id: string; classe: string; jour: string; seance: string; marques: Record<string, string>; version: number; auteurId: string }
export const useAppels = (code: string) => useListe<Appel>(code, 'appels', (d) => ({
  id: d.id, classe: t(d.get('classe')), jour: t(d.get('jour')), seance: t(d.get('seance')),
  marques: (d.get('marques') ?? {}) as Record<string, string>, version: n(d.get('version')), auteurId: t(d.get('auteurId')),
}))

export interface Sanction { id: string; eleveId: string; type: string; motif: string; duree: string; jour: string; auteurId: string; creeLe: number; annuleePar: string | null; motifAnnulation: string | null }
export const useSanctions = (code: string) => useListe<Sanction>(code, 'sanctions', (d) => ({
  id: d.id, eleveId: t(d.get('eleveId')), type: t(d.get('type')), motif: t(d.get('motif')), duree: t(d.get('duree')), jour: t(d.get('jour')),
  auteurId: t(d.get('auteurId')), creeLe: n(d.get('creeLe')), annuleePar: tn(d.get('annuleePar')), motifAnnulation: tn(d.get('motifAnnulation')),
}))

export interface Cours { id: string; annee: string; classe: string; classeCle: string; nom: string; periode: number; examen: number; ordre: number; enseignantId: string | null; actif: boolean }
export const useCours = (code: string) => useListe<Cours>(code, 'cours', (d) => ({
  id: d.id, annee: t(d.get('annee')), classe: t(d.get('classe')), classeCle: t(d.get('classeCle')), nom: t(d.get('nom')),
  periode: n(d.get('periode')), examen: n(d.get('examen')), ordre: n(d.get('ordre')), enseignantId: tn(d.get('enseignantId')), actif: d.get('actif') !== false,
}))

export interface Cote { id: string; coursId: string; epreuve: Epreuve; points: Record<string, number>; version: number }
export const useCotes = (code: string) => useListe<Cote>(code, 'cotes', (d) => ({
  id: d.id, coursId: t(d.get('coursId')), epreuve: t(d.get('epreuve')) as Epreuve, points: (d.get('points') ?? {}) as Record<string, number>, version: n(d.get('version')),
}))

export interface Cloture { id: string; ferme: boolean }
export const useClotures = (code: string) => useListe<Cloture>(code, 'clotures', (d) => ({ id: d.id, ferme: d.get('ferme') === true }))
