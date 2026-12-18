import { useState } from 'react'
import { nomComplet, type Ecole, type Membre } from '../metier'
import Inscription from './Inscription'
import { useEleves } from '../donnees'

export default function Eleves({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const [ouvert, setOuvert] = useState(false)
  const { eleves, erreur } = useEleves(ecole.code)
  const [cherche, setCherche] = useState('')
  const [classe, setClasse] = useState('')
  const classes = [...new Set((eleves ?? []).map((e) => e.classe))].sort()
  const q = cherche.trim().toLowerCase()
  const liste = (eleves ?? [])
    .filter((e) => !classe || e.classe === classe)
    .filter((e) => !q || nomComplet(e).toLowerCase().includes(q) || e.matricule.toLowerCase().includes(q))
    .sort((a, b) => a.classe.localeCompare(b.classe) || nomComplet(a).localeCompare(nomComplet(b)))
  return (
    <>
      <div className="entete">
        <h2 style={{ fontSize: 24 }}>Élèves</h2>
        <div style={{ display: 'flex', gap: 10 }} className="pas-imprime">
          <button className="bouton" onClick={() => window.print()}>Imprimer la liste</button>
          <button className="bouton principal" onClick={() => setOuvert(true)}>Inscrire un élève</button>
        </div>
      </div>
      {ouvert && <Inscription ecole={ecole} moi={moi} fini={() => setOuvert(false)} />}
      {erreur && <div className="alerte">{erreur}</div>}
      <div className="filtres">
        <label>Rechercher<input type="search" placeholder="Nom ou matricule" value={cherche} onChange={(e) => setCherche(e.target.value)} /></label>
        <label>Classe<select value={classe} onChange={(e) => setClasse(e.target.value)}>
          <option value="">Toutes</option>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <div className="tableau">
        <table>
          <thead><tr><th>Matricule</th><th>Nom</th><th>Classe</th><th>Sexe</th><th>Parent</th><th>Téléphone</th></tr></thead>
          <tbody>{liste.map((e) => (
            <tr key={e.id}><td>{e.matricule}</td><td style={{ fontWeight: 600 }}>{nomComplet(e)}</td><td>{e.classe}</td>
              <td>{e.sexe}</td><td>{e.parentNom}</td><td>{e.parentTelephone}</td></tr>))}</tbody>
        </table>
      </div>
      <p className="discret">{eleves ? `${liste.length} élève(s)` : 'Chargement…'}</p>
    </>
  )
}
