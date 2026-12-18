import { useState } from 'react'
import { configPrete } from './firebase'
import { connecter, deconnecter, useArrivee, type Arrivee } from './session'
import { Droits, LIBELLE_ROLE, SUPPORT, type Ecole, type Membre, type Role } from './metier'
import Icone from './Icone'
import TableauDeBord from './pages/TableauDeBord'
import Eleves from './pages/Eleves'
import Finances, { Centralisation } from './pages/Finances'
import Caisse from './pages/Caisse'
import Presences from './pages/Presences'
import Discipline from './pages/Discipline'
import Points from './pages/Points'
import Personnel, { Classes } from './pages/Personnel'

const BASE = import.meta.env.BASE_URL
const BAS: { id: string; titre: string; icone: string; voit: (r: Role) => boolean }[] = [
  { id: 'tableau', titre: 'Accueil', icone: 'tableau', voit: () => true },
  { id: 'eleves', titre: 'Élèves', icone: 'eleves', voit: () => true },
  { id: 'frais', titre: 'Finances', icone: 'frais', voit: Droits.finances },
  { id: 'presences', titre: 'Appel', icone: 'presences', voit: (r) => ['PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'PREFET'].includes(r) },
  { id: 'plus', titre: 'Plus', icone: 'classes', voit: () => true },
]
const FAITES = ['eleves', 'classes', 'personnel', 'frais', 'centralisation', 'caisse', 'presences', 'points', 'discipline']

type Page = { id: string; titre: string; icone: string; voit: (r: Role) => boolean }
const RUBRIQUES: { titre: string; pages: Page[] }[] = [
  { titre: 'Administration', pages: [
    { id: 'eleves', titre: 'Élèves', icone: 'eleves', voit: () => true },
    { id: 'classes', titre: 'Classes et options', icone: 'classes', voit: () => true },
    { id: 'personnel', titre: 'Personnel et accès', icone: 'comptes', voit: (r) => r === 'ADMINISTRATEUR' },
    { id: 'fin', titre: "Fin d'année", icone: 'rapport', voit: Droits.organise },
  ] },
  { titre: 'Finances', pages: [
    { id: 'frais', titre: 'Frais et encaissement', icone: 'frais', voit: Droits.finances },
    { id: 'centralisation', titre: 'Centralisation', icone: 'rapport', voit: Droits.finances },
    { id: 'caisse', titre: 'Caisse et dépenses', icone: 'frais', voit: (r) => ['ADMINISTRATEUR', 'TRESORIER', 'PROVISEUR', 'PERCEPTEUR', 'CAISSIER', 'PREFET'].includes(r) },
    { id: 'repartition', titre: 'Répartition', icone: 'valider', voit: Droits.finances },
  ] },
  { titre: 'Pédagogie', pages: [
    { id: 'presences', titre: 'Présences', icone: 'presences', voit: (r) => ['PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'PREFET'].includes(r) },
    { id: 'points', titre: 'Points et billets', icone: 'points', voit: Droits.pedagogie },
    { id: 'discipline', titre: 'Discipline', icone: 'discipline', voit: (r) => ['ADMINISTRATEUR', 'PREFET', 'PREFET_DISCIPLINE', 'PROVISEUR', 'SECRETAIRE'].includes(r) },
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

export function Coquille({ ecole, moi }: { ecole: Ecole; moi: Membre }) {
  const [page, setPageBrut] = useState('tableau')
  const [menuOuvert, setMenuOuvert] = useState(false)
  // Sur téléphone, le menu se referme et la page remonte : on voit tout de suite l'écran choisi.
  const setPage = (p: string) => { setPageBrut(p); setMenuOuvert(false); window.scrollTo({ top: 0 }) }
  const tout = RUBRIQUES.flatMap((r) => r.pages)
  const courante = tout.find((p) => p.id === page)
  return (
    <div className="coquille">
      <div className="barre-mobile">
        <Marque clair />
        <img className="drapeau" src={`${BASE}drapeau-rdc.gif`} alt="Drapeau de la République démocratique du Congo" />
      </div>
      <nav className={`menu${menuOuvert ? ' ouvert' : ''}`} aria-label="Menu">
        <span className="pas-mobile"><Marque clair /></span>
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
        <div className="entete entete-ecole">
          <div style={{ minWidth: 0 }}>
            <h1 className="nom-ecole">{ecole.nom || ecole.code}</h1>
            <p className="discret">Année {ecole.anneeScolaire} · {moi.nom} · {LIBELLE_ROLE[moi.role] ?? moi.role}</p>
          </div>
          <img className="drapeau pas-mobile" src={`${BASE}drapeau-rdc.gif`} alt="Drapeau de la République démocratique du Congo" />
        </div>
        {page === 'tableau' && <TableauDeBord ecole={ecole} moi={moi} ouvrir={setPage} />}
        {page === 'eleves' && <Eleves ecole={ecole} moi={moi} />}
        {page === 'classes' && <Classes ecole={ecole} moi={moi} />}
        {page === 'personnel' && <Personnel ecole={ecole} moi={moi} />}
        {page === 'frais' && <Finances ecole={ecole} moi={moi} />}
        {page === 'centralisation' && <Centralisation ecole={ecole} moi={moi} />}
        {page === 'caisse' && <Caisse ecole={ecole} moi={moi} />}
        {page === 'presences' && <Presences ecole={ecole} moi={moi} />}
        {page === 'points' && <Points ecole={ecole} moi={moi} />}
        {page === 'discipline' && <Discipline ecole={ecole} moi={moi} />}
        {courante && !FAITES.includes(page) && (
          <div className="boite"><h2 style={{ fontSize: 20 }}>{courante.titre}</h2>
            <p className="discret">Cet écran se fait encore sur la tablette ; il arrive bientôt sur ordinateur.</p></div>
        )}
      </main>
      <nav className="barre-bas" aria-label="Navigation rapide">
        {BAS.filter((b) => b.voit(moi.role)).map((b) => (
          <button key={b.id} className={(b.id === 'plus' ? menuOuvert : page === b.id && !menuOuvert) ? 'actif' : ''}
            onClick={() => (b.id === 'plus' ? (setMenuOuvert(!menuOuvert), window.scrollTo({ top: 0 })) : setPage(b.id))}>
            <Icone nom={b.icone} /><span>{b.titre}</span></button>))}
      </nav>
    </div>
  )
}

export default function App() {
  const arrivee = useArrivee()
  if (arrivee.type === 'membre') return <Coquille ecole={arrivee.ecole} moi={arrivee.moi} />
  return <Connexion arrivee={arrivee} />
}
