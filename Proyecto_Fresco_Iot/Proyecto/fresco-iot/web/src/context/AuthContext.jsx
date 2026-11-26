import { createContext, useContext, useEffect, useState, useRef } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  sendPasswordResetEmail,
} from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, signInWithProvider, getRedirectResult, googleProvider } from "../firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]         = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading]   = useState(true);
  const confirmationResultRef   = useRef(null);

  useEffect(() => {
    // Manejar resultado de redirect (Google en móvil)
    getRedirectResult(auth).then(async (result) => {
      if (result?.user) {
        await ensureFirestoreProfile(result.user, "google");
      }
    }).catch(() => {});

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const docRef  = doc(db, "users", firebaseUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) setUserData(docSnap.data());
        else await ensureFirestoreProfile(firebaseUser, "social");
      } else {
        setUserData(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  /* ── Helpers ── */
  const ensureFirestoreProfile = async (firebaseUser, authMethod) => {
    const docRef  = doc(db, "users", firebaseUser.uid);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) {
      const username = firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Usuario";
      const data = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || null,
        username,
        authMethod,
        createdAt: serverTimestamp(),
      };
      await setDoc(docRef, data);
      setUserData(data);
    } else {
      setUserData(docSnap.data());
    }
  };

  /* ── Email/Password ── */
  const register = async (email, username, password) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: username });
    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      email,
      username,
      authMethod: "email",
      createdAt: serverTimestamp(),
    });
    setUserData({ email, username, authMethod: "email" });
    return cred;
  };

  const login = async (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  /* ── Google ── */
  const loginWithGoogle = async () => {
    return signInWithProvider(googleProvider);
  };


  /* ── Phone ── */
  const setupRecaptcha = (containerId) => {
    if (window._recaptchaVerifier) {
      try { window._recaptchaVerifier.clear(); } catch { /* ya estaba limpio */ }
    }
    window._recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
      size: "invisible",
      callback: () => {},
      "expired-callback": () => {},
    });
    return window._recaptchaVerifier;
  };

  const sendOTP = async (phoneNumber, containerId) => {
    const verifier = setupRecaptcha(containerId);
    const result   = await signInWithPhoneNumber(auth, phoneNumber, verifier);
    confirmationResultRef.current = result;
    return result;
  };

  const verifyOTP = async (otp, username) => {
    if (!confirmationResultRef.current) throw new Error("No hay código pendiente.");
    const cred    = await confirmationResultRef.current.confirm(otp);
    const docRef  = doc(db, "users", cred.user.uid);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) {
      const name = username || cred.user.phoneNumber;
      await updateProfile(cred.user, { displayName: name });
      await setDoc(docRef, {
        uid: cred.user.uid,
        phone: cred.user.phoneNumber,
        username: name,
        authMethod: "phone",
        createdAt: serverTimestamp(),
      });
      setUserData({ phone: cred.user.phoneNumber, username: name, authMethod: "phone" });
    } else {
      setUserData(docSnap.data());
    }
    return cred;
  };

  // Manda el correo para restablecer contraseña. Sirve para dos casos: el que
  // de verdad la olvidó, y el que se registró con Google y nunca
  // tuvo una — al fijarla aquí queda habilitado también el acceso por correo.
  const resetPassword = async (email) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => { await signOut(auth); };

  return (
    <AuthContext.Provider value={{
      user, userData, loading,
      register, login, logout, resetPassword,
      loginWithGoogle,
      sendOTP, verifyOTP,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
