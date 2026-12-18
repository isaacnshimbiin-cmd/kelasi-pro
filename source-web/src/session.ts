import { useEffect, useState } from 'react'
import { getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { doc, getDoc, getDocFromServer } from 'firebase/firestore'
import { auth, db, google } from './firebase'
import { SUPPORT, type Ecole, type Membre, type Role } from './metier'

/** Où arrive la personne après la connexion Google : même logique que la tablette (EnLigne.chercher). */
export type Arrivee =
  | { type: 'chargement' }
  | { type: 'deconnecte' }
  | { type: 'inconnue'; adresse: string }
  | { type: 'inactif'; adresse: string; ecole: string }
  | { type: 'support'; adresse: string }
  | { type: 'membre'; adresse: string; ecole: Ecole; moi: Membre }
  | { type: 'erreur'; message: string }

const texte = (v: unknown) => (typeof v === 'string' ? v : '')

async function chercher(u: User): Promise<Arrivee> {
  const adresse = (u.email ?? '').toLowerCase()
  const acces = await getDocFromServer(doc(db, 'acces', adresse))
  const code = acces.get('ecoleId') as string | undefined
  if (!code) return SUPPORT.adresses.includes(adresse) ? { type: 'support', adresse } : { type: 'inconnue', adresse }
  const [m, e] = await Promise.all([getDoc(doc(db, 'ecoles', code, 'membres', adresse)), getDoc(doc(db, 'ecoles', code))])
  if (!m.exists() || m.get('actif') !== true) return { type: 'inactif', adresse, ecole: code }
  const ecole: Ecole = {
    code, nom: texte(e.get('nom')), niveau: texte(e.get('niveau')), anneeScolaire: texte(e.get('anneeScolaire')),
    adresse: texte(e.get('adresse')), sousDivision: texte(e.get('sousDivision')), responsable: texte(e.get('responsable')),
    telephone: texte(e.get('telephone')), monnaies: (e.get('monnaies') as ('CDF' | 'USD')[] | undefined) ?? [],
    anneeDebut: Number(e.get('anneeDebut') ?? 0), sousDivisionId: texte(e.get('sousDivisionId')),
  }
  const moi: Membre = { adresse, nom: texte(m.get('nom')), code: texte(m.get('code')), role: m.get('role') as Role, actif: true }
  return { type: 'membre', adresse, ecole, moi }
}

export function useArrivee() {
  const [arrivee, setArrivee] = useState<Arrivee>({ type: 'chargement' })
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) { setArrivee({ type: 'deconnecte' }); return }
    setArrivee({ type: 'chargement' })
    try { setArrivee(await chercher(u)) } catch {
      setArrivee({ type: 'erreur', message: 'Pas de réponse du serveur. Vérifiez Internet, puis réessayez.' })
    }
  }), [])
  return arrivee
}

// Sur ordinateur, une fenêtre Google s'ouvre. Sur téléphone, ces fenêtres sont souvent bloquées : on passe par la page Google, puis on revient.
const telephone = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
export async function connecter() {
  if (telephone()) return signInWithRedirect(auth, google)
  try { await signInWithPopup(auth, google) } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, google)
    throw e
  }
}
getRedirectResult(auth).catch(() => undefined)
export const deconnecter = () => signOut(auth)
