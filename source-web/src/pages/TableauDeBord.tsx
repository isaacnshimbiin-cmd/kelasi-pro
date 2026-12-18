import type { Ecole } from '../metier'
import { useEleves } from '../donnees'

export default function TableauDeBord({ ecole }: { ecole: Ecole }) {
  const { eleves, erreur } = useEleves(ecole.code)
  const actifs = (eleves ?? []).filter((e) => e.statut === 'ACTIF')
  const parClasse = Object.entries(actifs.reduce<Record<string, number>>((m, e) => ({ ...m, [e.classe]: (m[e.classe] ?? 0) + 1 }), {})).sort()
  const filles = actifs.filter((e) => e.sexe === 'F').length
  return (
    <>
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="grille">
        <div className="boite"><p className="discret">Élèves inscrits</p><div className="chiffre">{eleves ? actifs.length : '…'}</div></div>
        <div className="boite"><p className="discret">Classes</p><div className="chiffre">{eleves ? parClasse.length : '…'}</div></div>
        <div className="boite"><p className="discret">Filles</p><div className="chiffre">{eleves ? filles : '…'}</div></div>
        <div className="boite"><p className="discret">Garçons</p><div className="chiffre">{eleves ? actifs.length - filles : '…'}</div></div>
      </div>
      <div className="tableau">
        <table><thead><tr><th>Classe</th><th>Élèves</th></tr></thead>
          <tbody>{parClasse.map(([c, n]) => <tr key={c}><td>{c}</td><td>{n}</td></tr>)}</tbody></table>
      </div>
    </>
  )
}
