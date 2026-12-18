import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import type { Eleve } from './metier'

const t = (v: unknown) => (typeof v === 'string' ? v : '')

/** Les élèves de l'école, en direct depuis le serveur. */
export function useEleves(code: string) {
  const [eleves, setEleves] = useState<Eleve[] | null>(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => onSnapshot(collection(db, 'ecoles', code, 'eleves'), (s) => {
    setEleves(s.docs.map((d) => ({
      id: d.id, matricule: t(d.get('matricule')), prenom: t(d.get('prenom')), nom: t(d.get('nom')), postnom: t(d.get('postnom')),
      classe: t(d.get('classe')), sexe: t(d.get('sexe')), parentNom: t(d.get('parentNom')), parentTelephone: t(d.get('parentTelephone')),
      statut: t(d.get('statut')) || 'ACTIF', inscritLe: Number(d.get('inscritLe') ?? 0),
    })))
  }, () => setErreur("Impossible de lire les élèves. Vérifiez Internet ou vos droits.")), [code])
  return { eleves, erreur }
}
