// Même logique que Texte, CleClasse et Matricule (metier/Identifiants.kt et Envois.kt).
export const normaliser = (t: string) =>
  t.normalize('NFD').replace(/\p{M}+/gu, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim()
export const nettoyer = (t: string) => t.trim().replace(/\s+/g, ' ')
export const cleClasse = (nom: string) => normaliser(nom).replace(/ /g, '-')
export const abreviation = (prenom: string, nom: string, postnom: string) =>
  [prenom, nom, postnom].map(normaliser).filter(Boolean).map((x) => x[0]).join('')
export const matricule = (ecole: string, prenom: string, nom: string, postnom: string, numero: number) =>
  `${ecole}-${abreviation(prenom, nom, postnom)}-${String(numero).padStart(6, '0')}`
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const identifiantKel = () => {
  const bloc = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => ALPHABET[n % ALPHABET.length]).join('')
  return `KEL-${bloc()}-${bloc()}-${bloc()}`
}
/** Lettres de l'appareil dans une référence de reçu (Reference.lettres) : le 1er n'en a pas, puis B, C… */
export function lettres(appareil: number) {
  if (appareil === 1) return ''
  let reste = appareil, s = ''
  while (reste > 0) { reste--; s = String.fromCharCode(65 + (reste % 26)) + s; reste = Math.floor(reste / 26) }
  return s
}
export const precedente = (annee: string) => {
  const d = Number(annee.slice(0, 4)); return Number.isFinite(d) ? `${d - 1}-${d}` : ''
}
export const aujourdhui = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const dateCourte = (ms: number) => (ms ? new Date(ms).toLocaleDateString('fr-FR') : '')
const LIAISONS = new Set(['wa', 'ya', 'de', 'du'])
/** Texte.nomPropre : « jean-paul mbuyi » devient « Jean-Paul Mbuyi » ; un mot déjà en majuscules reste tel quel. */
export const nomPropre = (t: string) => nettoyer(t).split(' ').map((mot, i) =>
  mot !== mot.toLowerCase() || (i > 0 && LIAISONS.has(mot)) ? mot : mot.replace(/(^|[-'’])(\p{Ll})/gu, (_, a: string, b: string) => a + b.toUpperCase()),
).join(' ')
