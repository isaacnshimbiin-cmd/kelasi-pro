import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// Configuration de l'application Web « KELASI Pro Web » du projet Firebase kelasi-pro.
// Ces valeurs ne sont pas secrètes : la sécurité vient des règles Firestore.
export const CONFIG = {
  apiKey: 'AIzaSyCoC7wOrCSnKSLJSFCv84MXA2ifNXIjP2I',
  authDomain: 'kelasi-pro.firebaseapp.com',
  projectId: 'kelasi-pro',
  storageBucket: 'kelasi-pro.firebasestorage.app',
  messagingSenderId: '1043141769613',
  appId: '1:1043141769613:web:c743fa34f3e37b736865c4',
}
export const configPrete = !Object.values(CONFIG).includes('A_REMPLIR')

const app = initializeApp(CONFIG)
export const auth = getAuth(app)
export const google = new GoogleAuthProvider()
google.setCustomParameters({ prompt: 'select_account' })
export const db = getFirestore(app)
