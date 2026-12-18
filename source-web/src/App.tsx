import { useState } from 'react'
import { configPrete } from './firebase'
import { connecter, deconnecter, useArrivee, type Arrivee } from './session'
import { Droits, LIBELLE_ROLE, SUPPORT, type Ecole, type Membre, type Role } from './metier'
import Icone from './Icone'
import TableauDeBord from './pages/TableauDeBord'
import Eleves from './pages/Eleves'

const BASE = import.meta.env.BASE_URL

type Page = { id: string; titre: string; icone: string; voit: (r: Role) => boolean }
const RUBRIQUES: { titre: string; pages: Page[] }[] = [
  { titre: 'Administration', pages: [
    { id: 'eleves', titre: 'Élèves', icone: 'eleves', voit: () => true },
    { id: 'classes', titre: 'Classes et options', icone: 'classes', voit: Droits.organise },
    { id: 'personnel', titre: 'Personnel et accès', icone: 'comptes', voit: (r) => r === 'ADMINISTRATEUR' },
    { id: 'fin', titre: "Fin d'année", icone: 'rapport', voit: Droits.organise },
  ] },
  { titre: 'Finances', pages: [
    { id: 'frais', titre: 'Frais et encaissement', icone: 'frais', voit: Droits.finances },
    { id: 'centralisation', titre: 'Centralisation', icone: 'rapport', voit: Droits.finances },
    { id: 'caisse', titre: 'Caisse et dépenses', icone: 'frais', voit: Droits.finances },
    { id: 'repartition', titre: 'Répartition', icone: 'valider', voit: Droits.finances },
  ] },
  { titre: 'Pédagogie', pages: [
    { id: 'presences', titre: 'Présences', icone: 'presences', voit: Droits.pedagogie },
    { id: 'points', titre: 'Points et billets', icone: 'points', voit: Droits.pedagogie },
    { id: 'discipline', titre: 'Discipline', icone: 'discipline', voit: Droits.pedagogie },
    { id: 'proclamation', titre: 'Proclamation', icone: 'rapport', voit: Droits.pedagogie },
  ] },
]

function Marque({ clair }: { clair?: boolean }) {
  return <span className="marque" style={{ color: clair ? '#fff' : undefined }}><img src={`${BASE}icone.png`} alt="" />KELASI Pro</span>
}

function Connexion({ arrivee }: { arrivee: Arrivee }) {
  const [erreur, setErreur] = useState('')
  const message =
    arrivee.type === 'inconnue' ? `Le compte ${arrivee.adresse} n'appartient à aucune école. Demandez à l'administrateur de votre école de vous ajouter.` :
    arrivee.type === 'inactif' ? `Votre accès à l'école ${arrivee.ecole} est retiré. Voyez l'administrateur de l'école.` :
    arrivee.type === 'erreur' ? arrivee.message : erreur
  return (
    <div className="ecran-connexion">
      <div className="carte-connexion">
        <img className="photo" src={`${BASE}demarrage.webp`} alt="KELASI Pro, éducation pour un avenir meilleur" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Marque /><img className="drapeau" src={`${BASE}drapeau-rdc.gif`} alt="Drapeau de la République démocratique du Congo" />
        </div>
        <h1 style={{ fontSize: 26 }}>Connexion</h1>
        <p className="discret">Utilisez le même compte Google que sur la tablette. Vous retrouvez votre école et vos droits.</p>
        {!configPrete && <div className="alerte">Version de préparation : la connexion sera ouverte après l'enregistrement de l'application Web dans Firebase.</div>}
        {message && <div className="alerte">{message}</div>}
        {arrivee.type === 'chargement' ? <p className="discret">Recherche de votre école…</p> :
          arrivee.type === 'deconnecte' || arrivee.type === 'erreur'
            ? <button className="bouton" disabled={!configPrete} onClick={() => connecter().catch(() => setErreur('Connexion annulée ou impossible. Réessayez.'))}>Continuer avec Google</button>
            : <button className="bouton" onClick={deconnecter}>Changer de compte</button>}
        <p className="discret" style={{ fontSize: 13 }}>Besoin d'aide ? {SUPPORT.email}, tél. ou WhatsApp {SUPPORT.telephone}</p>
      </div>
    </div>
  )
}

function Coquille({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const [page, setPage] = useState('tableau')
  const tout = RUBRIQUES.flatMap((r) => r.pages)
  const courante = tout.find((p) => p.id === page)
  return (
    <div className="coquille">
      <nav className="menu" aria-label="Menu">
        <Marque clair />
        <button className={page === 'tableau' ? 'actif' : ''} onClick={() => setPage('tableau')}><Icone nom="tableau" />Tableau de bord</button>
        {RUBRIQUES.map((r) => {
          const pages = r.pages.filter((p) => p.voit(moi.role))
          if (!pages.length) return null
          return <div key={r.titre}><p>{r.titre}</p>{pages.map((p) =>
            <button key={p.id} className={page === p.id ? 'actif' : ''} onClick={() => setPage(p.id)}><Icone nom={p.icone} />{p.titre}</button>)}</div>
        })}
        <div style={{ borderTop: '1px solid #2A3A68', paddingTop: 12 }}>
          <button onClick={deconnecter}><Icone nom="sortie" />Se déconnecter</button>
        </div>
      </nav>
      <main className="contenu">
        <div className="entete">
          <div>
            <h1 style={{ fontSize: 28 }}>{ecole.nom || ecole.code}</h1>
            <p className="discret">Année scolaire {ecole.anneeScolaire} · {moi.nom}</p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="pastille">{LIBELLE_ROLE[moi.role] ?? moi.role}</span>
            <img className="drapeau" src={`${BASE}drapeau-rdc.gif`} alt="Drapeau de la République démocratique du Congo" />
          </div>
        </div>
        {page === 'tableau' && <TableauDeBord ecole={ecole} />}
        {page === 'eleves' && <Eleves ecole={ecole} />}
        {courante && !['eleves'].includes(page) && (
          <div className="boite"><h2 style={{ fontSize: 20 }}>{courante.titre}</h2>
            <p className="discret">Cet écran arrive dans une prochaine version de KELASI Pro Web. En attendant, utilisez la tablette.</p></div>
        )}
      </main>
    </div>
  )
}

export default function App() {
  const arrivee = useArrivee()
  if (arrivee.type === 'membre') return <Coquille ecole={arrivee.ecole} moi={arrivee.moi} />
  return <Connexion arrivee={arrivee} />
}
