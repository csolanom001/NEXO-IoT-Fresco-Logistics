import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import styles from "./Auth.module.css";

export default function Login({ onSwitch }) {
  const { login, loginWithGoogle, resetPassword } = useAuth();

  const [emailForm, setEmailForm] = useState({ email: "", password: "" });
  const [aviso, setAviso] = useState("");

  // Restablecer contraseña. Cubre dos casos: el que la olvido, y el que se
  // registro con Google y nunca tuvo una. Al fijarla desde el
  // correo, esa cuenta queda habilitada tambien para entrar por contraseña.
  const handleReset = async () => {
    const correo = emailForm.email.trim();
    if (!correo) { setError("Escribe tu correo arriba y vuelve a tocar aquí."); return; }
    setError(""); setAviso("");
    try {
      await resetPassword(correo);
      setAviso("Te mandamos un correo a " + correo + " para crear tu contraseña. Revisa también la carpeta de spam.");
    } catch (err) {
      if (err.code === "auth/invalid-email") setError("Ese correo no parece válido.");
      else if (err.code === "auth/too-many-requests") setError("Demasiados intentos. Espera unos minutos.");
      else setError("No pudimos enviar el correo. Inténtalo de nuevo.");
    }
  };
  const [error, setError]         = useState("");
  const [loading, setLoading]     = useState(false);
  const [socialLoading, setSocialLoading] = useState("");

  const handleGoogle = async () => {
    setSocialLoading("google"); setError("");
    try { await loginWithGoogle(); }
    catch (err) {
      if (err.code !== "auth/popup-closed-by-user")
        setError("No se pudo iniciar sesión con Google. Intenta de nuevo.");
    } finally { setSocialLoading(""); }
  };


  const handleEmailChange = (e) => setEmailForm({ ...emailForm, [e.target.name]: e.target.value });

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      setAviso("");
      await login(emailForm.email, emailForm.password);
    } catch (err) {
      if (err.code === "auth/user-not-found" || err.code === "auth/wrong-password" || err.code === "auth/invalid-credential")
        // Firebase devuelve el mismo codigo si el correo no existe, si la
        // contraseña esta mal, y si esa cuenta se creo con Google
        // y por lo tanto no tiene contraseña. No se pueden distinguir, asi
        // que el mensaje tiene que cubrir los tres caminos de salida.
        setError("No pudimos entrar con esos datos. Si te registraste con Google, usa ese botón de abajo. Si no, toca '¿Olvidaste tu contraseña?'.");
      else if (err.code === "auth/too-many-requests")
        setError("Demasiados intentos. Intenta más tarde.");
      else setError("Error al iniciar sesión. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.card}>
      <div className={styles.logo}>
        <span className={styles.logoIcon}>F</span>
        <span className={styles.logoText}>FRESHMART</span>
      </div>
      <h1 className={styles.title}>Bienvenido</h1>
      <p className={styles.subtitle}>Ingresa a tu cuenta</p>

      <button
        onClick={() => window.location.href = "/tutorial.html"}
        style={{
          display:"block", width:"100%", textAlign:"center", marginBottom:16,
          padding:"10px 0", borderRadius:10, cursor:"pointer",
          background:"#f0fdf4", border:"1.5px solid #bbf7d0",
          color:"#15803d", fontWeight:700, fontSize:14,
        }}
      >
        ¿Eres nuevo usuario? Ve el siguiente tutorial
      </button>

      <form onSubmit={handleEmailSubmit} className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>Correo electrónico</label>
          <div className={styles.inputWrapper}>
            <span className={styles.inputIcon}>@</span>
            <input className={styles.input} type="email" name="email"
              placeholder="tu@correo.com" value={emailForm.email}
              onChange={handleEmailChange} required />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Contraseña</label>
          <div className={styles.inputWrapper}>
            <span className={styles.inputIcon}>◉</span>
            <input className={styles.input} type="password" name="password"
              placeholder="••••••••" value={emailForm.password}
              onChange={handleEmailChange} required />
          </div>
        </div>

        <button type="button" onClick={handleReset}
          style={{background:"none",border:"none",padding:0,marginTop:-4,marginBottom:4,
                  color:"#ea580c",fontSize:13,fontWeight:700,cursor:"pointer",
                  textDecoration:"underline",alignSelf:"flex-start"}}>
          ¿Olvidaste tu contraseña?
        </button>

        {error && <p className={styles.error}>{error}</p>}
        {aviso && (
          <p style={{background:"#dcfce7",color:"#15803d",borderRadius:8,padding:"10px 12px",
                     fontSize:13,lineHeight:1.5,margin:"4px 0"}}>{aviso}</p>
        )}

        <button className={styles.btn} type="submit" disabled={loading}>
          {loading ? <span className={styles.spinner} /> : "Iniciar Sesión"}
        </button>
      </form>

      <div className={styles.divider}>
        <span className={styles.dividerLine} />
        <span className={styles.dividerText}>o continúa con</span>
        <span className={styles.dividerLine} />
      </div>

      <div className={styles.socialBtns}>
        <button className={styles.btnGoogle} onClick={handleGoogle} disabled={!!socialLoading} type="button">
          {socialLoading === "google" ? <span className={styles.spinner} /> : (
            <><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg> Google</>
          )}
        </button>
      </div>

      <p className={styles.switchText}>
        ¿No tienes cuenta?{" "}
        <button className={styles.switchBtn} onClick={onSwitch}>Registrarse</button>
      </p>
    </div>
  );
}
