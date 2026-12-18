import { useState, type ReactNode } from 'react'
import { message } from './ecriture'

export function Champ({ label, valeur, change, type = 'text', aide, requis }: {
  label: string; valeur: string; change: (v: string) => void; type?: string; aide?: string; requis?: boolean
}) {
  return (
    <label className="champ">{label}
      <input type={type} value={valeur} required={requis} onChange={(e) => change(e.target.value)} />
      {aide && <small>{aide}</small>}
    </label>
  )
}

export function Choix<T extends string>({ label, valeur, change, options }: {
  label: string; valeur: T; change: (v: T) => void; options: [T, string][]
}) {
  return (
    <label className="champ">{label}
      <select value={valeur} onChange={(e) => change(e.target.value as T)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )
}

/** Un bouton qui lance une opération, attend sa réponse et montre l'erreur du serveur s'il y en a une. */
export function useAction() {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const [ok, setOk] = useState('')
  const lancer = async (f: () => Promise<unknown>, reussite = 'Enregistré.') => {
    setOccupe(true); setErreur(''); setOk('')
    try { await f(); setOk(reussite); return true } catch (e) { setErreur(message(e)); return false } finally { setOccupe(false) }
  }
  const retour = (<>{erreur && <div className="alerte">{erreur}</div>}{ok && <div className="succes">{ok}</div>}</>)
  return { occupe, lancer, retour, setErreur }
}

export function Onglets<T extends string>({ valeur, change, onglets }: { valeur: T; change: (v: T) => void; onglets: [T, string][] }) {
  return (
    <div className="onglets pas-imprime" role="tablist">
      {onglets.map(([v, l]) => <button key={v} role="tab" aria-selected={valeur === v} className={valeur === v ? 'actif' : ''} onClick={() => change(v)}>{l}</button>)}
    </div>
  )
}

export const Boite = ({ titre, children }: { titre?: string; children: ReactNode }) =>
  <section className="boite">{titre && <h2 style={{ fontSize: 19, marginBottom: 12 }}>{titre}</h2>}{children}</section>

export const Vide = ({ children }: { children: ReactNode }) => <p className="discret" style={{ padding: 16 }}>{children}</p>
