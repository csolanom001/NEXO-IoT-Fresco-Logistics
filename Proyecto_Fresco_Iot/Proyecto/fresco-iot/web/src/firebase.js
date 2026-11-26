/* ────────────────────────────────────────────────────────────────────
   FIREBASE — FRESCO-IoT
   La configuracion vive en .env.local (ver .env.example), nunca en el codigo.
   - Firestore: catalogo, pedidos, usuarios (la tienda).
   - Realtime Database: bodega IoT (ESP32, etiquetas NFC, telemetria).
   App Check se retiro a proposito: el ESP32 no puede resolver reCAPTCHA
   y sus peticiones serian rechazadas si App Check se aplicara a RTDB.
──────────────────────────────────────────────────────────────────── */
import { initializeApp } from "firebase/app";
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  GoogleAuthProvider,
  signInWithPopup,
  getRedirectResult,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
  databaseURL:       import.meta.env.VITE_FIREBASE_DATABASE_URL,
};

const faltantes = Object.entries(firebaseConfig).filter(([, v]) => !v).map(([k]) =>k);
if (faltantes.length) {
  throw new Error(
    "Configuracion de Firebase incompleta. Faltan en .env.local: " + faltantes.join(", ")
  );
}

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db   = getFirestore(app);
export const rtdb = getDatabase(app);
export const storage = getStorage(app);
export { RecaptchaVerifier, signInWithPhoneNumber, getRedirectResult };
export const googleProvider = new GoogleAuthProvider();
export const signInWithProvider = (provider) =>signInWithPopup(auth, provider);
