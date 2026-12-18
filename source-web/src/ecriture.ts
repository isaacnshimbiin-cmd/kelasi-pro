import { doc, runTransaction, serverTimestamp, type Transaction, type DocumentReference } from 'firebase/firestore'
import { db } from './firebase'
import type { Role } from './metier'

/** Même table que Avis.kt et firestore.rules : qui reçoit l'avis de chaque action. */
const DESTINATAIRES: Record<string, Role[]> = {
  INSCRIPTION: ['PREFET', 'ADMINISTRATEUR'], CORRECTION_FICHE: ['PREFET', 'ADMINISTRATEUR'],
  SAISIE_PAIEMENT: ['TRESORIER'], DEMANDE_CORRECTION: ['TRESORIER', 'ADMINISTRATEUR'],
  PAIEMENT_VALIDE: ['PERCEPTEUR'], PAIEMENT_REJETE: ['PERCEPTEUR', 'ADMINISTRATEUR'], CREATION_FRAIS: ['PERCEPTEUR', 'TRESORIER'],
  SANCTION: ['PREFET', 'PREFET_DISCIPLINE', 'PROVISEUR', 'ADMINISTRATEUR'], ANNULATION_SANCTION: ['PREFET', 'PREFET_DISCIPLINE', 'PROVISEUR', 'ADMINISTRATEUR'],
  CLOTURE: ['PREFET', 'PROVISEUR', 'ADMINISTRATEUR'], REOUVERTURE: ['PREFET', 'PROVISEUR', 'ADMINISTRATEUR'],
  DEMANDE_DEPENSE: ['TRESORIER', 'PROVISEUR', 'CAISSIER', 'PREFET'],
  DEPENSE_APPROUVEE: ['ADMINISTRATEUR', 'TRESORIER', 'PROVISEUR', 'PERCEPTEUR', 'CAISSIER', 'PREFET'],
  DEPENSE_REJETEE: ['ADMINISTRATEUR', 'TRESORIER', 'PROVISEUR', 'PERCEPTEUR', 'CAISSIER', 'PREFET'],
}

export const nouvelId = () => crypto.randomUUID()
export const maintenant = () => serverTimestamp()

export class Refus extends Error {}

/**
 * Une opération comme sur la tablette : l'écriture, sa ligne de journal et ses avis partent ensemble,
 * dans une seule transaction. Le serveur revérifie tout avec les mêmes règles.
 */
export async function operation(
  code: string, auteur: string, action: string, detail: string,
  ecrire: (t: Transaction, ecole: DocumentReference) => Promise<void> | void,
) {
  const ecole = doc(db, 'ecoles', code)
  const numero = nouvelId()
  try {
    await runTransaction(db, async (t) => {
      await ecrire(t, ecole)
      t.set(doc(ecole, 'journal', numero), { auteurId: auteur, action, detail, quand: Date.now(), recuLe: maintenant() })
      for (const role of DESTINATAIRES[action] ?? []) {
        t.set(doc(ecole, 'avis', role, 'liste', numero), { auteurId: auteur, action, detail, recuLe: maintenant() })
      }
    })
  } catch (e) {
    if (e instanceof Refus) throw e
    const code = (e as { code?: string }).code
    if (code === 'permission-denied') throw new Refus('Le serveur a refusé : droits insuffisants, licence expirée ou donnée déjà changée.')
    if (code === 'unavailable' || code === 'deadline-exceeded') throw new Refus('Pas de réponse du serveur. Vérifiez Internet, puis réessayez.')
    throw new Refus("L'opération n'a pas pu être enregistrée. Réessayez.")
  }
}

export const message = (e: unknown) => (e instanceof Error ? e.message : 'Erreur inconnue.')
