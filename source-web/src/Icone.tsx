// Les icônes de la tablette (res/drawable/ic_*.xml), redessinées en SVG.
const P: Record<string, string> = {
  tableau: 'M4,4 L11,4 L11,13 L4,13 Z M14,4 L20,4 L20,9 L14,9 Z M14,12 L20,12 L20,20 L14,20 Z M4,16 L11,16 L11,20 L4,20 Z',
  eleves: 'M12,4 L2,9 L12,14 L22,9 Z M6,11.5 L6,16.5 C8,19 16,19 18,16.5 L18,11.5',
  classes: 'M3,4 L21,4 L21,15 L3,15 Z M12,15 L12,20 M8,20 L16,20 M7,8 L14,8 M7,11 L11,11',
  comptes: 'M9,11 A3.5,3.5 0 1,0 9,4 A3.5,3.5 0 1,0 9,11 Z M2.5,20 C2.5,16 5,14 9,14 C13,14 15.5,16 15.5,20 M16,4.5 A3.3,3.3 0 0,1 16,10.7 M18,14.5 C20.3,15.3 21.5,17.2 21.5,20',
  rapport: 'M6,3 L15,3 L19,7 L19,21 L6,21 Z M15,3 L15,7 L19,7 M9.5,17 L9.5,14 M12.5,17 L12.5,11 M15.5,17 L15.5,13',
  frais: 'M3,6 L21,6 L21,18 L3,18 Z M12,14.7 A2.7,2.7 0 1,0 12,9.3 A2.7,2.7 0 1,0 12,14.7 Z',
  valider: 'M12,21 A9,9 0 1,0 12,3 A9,9 0 1,0 12,21 Z M8,12.3 L11,15.2 L16,9.5',
  presences: 'M6,5 L18,5 L18,21 L6,21 Z M9,3 L15,3 L15,7 L9,7 Z M9,14 L11.2,16.2 L15,12',
  points: 'M4,20 L5,15.5 L16,4.5 L19.5,8 L8.5,19 Z M13.8,6.7 L17.3,10.2 M13,20 L20,20',
  discipline: 'M12,3 L20,6 L20,12 C20,16.5 16.5,19.8 12,21 C7.5,19.8 4,16.5 4,12 L4,6 Z M12,8 L12,13 M12,16 L12,16.2',
  carte: 'M12,21 C12,21 5,14.5 5,9.5 A7,7 0 0,1 19,9.5 C19,14.5 12,21 12,21 Z M12,12 A2.5,2.5 0 1,0 12,7 A2.5,2.5 0 1,0 12,12 Z',
  sortie: 'M10,4 L5,4 L5,20 L10,20 M14,8 L18,12 L14,16 M18,12 L9.5,12',
}
export default function Icone({ nom }: { nom: string }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d={P[nom]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
