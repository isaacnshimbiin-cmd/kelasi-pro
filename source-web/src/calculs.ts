import type { Ecole, Eleve } from './metier'
import type { Frais, GraceDoc, Paiement, ReinscriptionDoc } from './donnees'
import { precedente } from './texte'
import type { Monnaie } from './argent'

/** FraisAnnee.rattacher : un frais concerne l'élève cette année, en arriéré de l'an dernier, ou pas du tout. */
export function rattacher(f: Frais, ecole: Ecole, e: Eleve, classeAvant: string | null): 'ANNEE' | 'ARRIERE' | null {
  const annee = ecole.anneeScolaire.trim(), debut = ecole.anneeDebut
  const premiere = f.annee.trim() === ''
  if (f.annee.trim() === annee || (premiere && debut === 0)) return f.classe == null || f.classe === e.classe ? 'ANNEE' : null
  if (!(f.annee.trim() === precedente(annee) || (premiere && debut > 0))) return null
  const avant = debut === 0 ? null : classeAvant ?? (e.inscritLe < debut ? e.classe : null)
  if (!avant) return null
  return f.classe == null || f.classe === avant ? 'ARRIERE' : null
}

/** Graces.du : ce que l'élève doit pour un frais, selon sa grâce approuvée. Les frais connexes restent entiers. */
export function du(f: Frais, grace: GraceDoc | undefined) {
  if (f.connexe || !grace || grace.statut !== 'APPROUVEE') return f.montant
  return Math.floor((f.montant * (grace.grace === 'MOITIE' ? 50 : 0)) / 100)
}

export interface LigneDue { frais: Frais; type: 'ANNEE' | 'ARRIERE'; exigible: number; paye: number; enAttente: number; reste: number; disponible: number }

/** Soldes.duFrais pour chaque frais de l'élève. Une correction en attente ne libère rien. */
export function lignesEleve(e: Eleve, ecole: Ecole, frais: Frais[], paiements: Paiement[], graces: GraceDoc[], reins: ReinscriptionDoc[]): LigneDue[] {
  const classeAvant = reins.find((r) => r.id === `${ecole.anneeScolaire}_${e.id}`)?.classeAvant ?? null
  const siens = paiements.filter((p) => p.eleveId === e.id)
  return frais.flatMap((f) => {
    const type = rattacher(f, ecole, e, classeAvant)
    if (!type) return []
    const annee = f.annee.trim() || ecole.anneeScolaire
    const exigible = du(f, graces.find((g) => g.id === `${annee}_${e.id}`))
    const recus = siens.filter((p) => p.fraisId === f.id)
    const paye = recus.filter((p) => p.statut === 'VALIDE').reduce((s, p) => s + p.montant, 0)
    const enAttente = recus.filter((p) => p.statut === 'EN_ATTENTE' && p.montant > 0).reduce((s, p) => s + p.montant, 0)
    const reste = exigible - paye
    return [{ frais: f, type, exigible, paye, enAttente, reste, disponible: reste - enAttente }]
  })
}

export function totaux(lignes: LigneDue[]) {
  const r: Partial<Record<Monnaie, { exigible: number; paye: number; reste: number }>> = {}
  for (const l of lignes) {
    const m = (r[l.frais.monnaie] ??= { exigible: 0, paye: 0, reste: 0 })
    m.exigible += l.exigible; m.paye += l.paye; m.reste += l.reste
  }
  return r
}

/** La caisse : ce qui est validé, moins les dépenses approuvées, par monnaie. */
export function caisse(paiements: Paiement[], depenses: { montant: number; monnaie: Monnaie; statut: string }[], m: Monnaie) {
  const entree = paiements.filter((p) => p.statut === 'VALIDE' && p.monnaie === m).reduce((s, p) => s + p.montant, 0)
  const sortie = depenses.filter((d) => d.statut === 'APPROUVEE' && d.monnaie === m).reduce((s, d) => s + d.montant, 0)
  return entree - sortie
}
