// Même logique que Argent.kt : les francs sont entiers, les dollars sont gardés en centimes.
export type Monnaie = 'CDF' | 'USD'
export const CODE: Record<Monnaie, string> = { CDF: 'FC', USD: 'USD' }
const decimales = (m: Monnaie) => (m === 'USD' ? 2 : 0)

export function formater(montant: number, m: Monnaie): string {
  const div = decimales(m) === 2 ? 100 : 1
  const abs = Math.abs(montant)
  const entiers = Math.floor(abs / div).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0')
  const reste = abs % div
  return `${montant < 0 ? '-' : ''}${entiers}${reste > 0 ? ',' + String(reste).padStart(2, '0') : ''}\u00A0${CODE[m]}`
}

/** Rend null si la saisie est ambiguë : « 50.000 » est refusé plutôt que deviné. */
export function analyser(texte: string, m: Monnaie): number | null {
  const p = texte.replace(/[\s\u00A0\u202F]/g, '')
  if (!/^\d{1,12}([.,]\d{1,2})?$/.test(p)) return null
  const parties = p.split(/[.,]/)
  if (parties.length === 2 && decimales(m) === 0) return null
  const entiers = Number(parties[0])
  if (decimales(m) === 0) return entiers
  return entiers * 100 + (parties.length === 2 ? Number(parties[1].padEnd(2, '0')) : 0)
}
