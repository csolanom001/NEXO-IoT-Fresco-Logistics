import { useState, useId } from "react";
import { useAuth } from "../context/AuthContext";
import styles from "./Auth.module.css";

/* ─── Dominios desechables / falsos bloqueados ─── */
const FAKE_DOMAINS = new Set([
  "mailinator.com","guerrillamail.com","tempmail.com","throwaway.email",
  "yopmail.com","trashmail.com","sharklasers.com","temp-mail.org",
  "fakeinbox.com","dispostable.com","mailnull.com","maildrop.cc",
  "discard.email","spam4.me","grr.la","guerrillamailblock.com",
  "example.com","test.com","fake.com","noreply.com","invalid.com",
  "none.com","no-reply.com","mailnesia.com","spamgourmet.com",
  "spamgourmet.net","spamgourmet.org","spamex.com","spamoff.de",
  "trashmail.at","trashmail.io","trashmail.me","trashmail.net",
  "trashmail.org","trashmailer.com","spamthisplease.com","fakemail.fr",
  "tempinbox.com","getairmail.com","mailexpire.com","spamfree24.org",
]);

function validateEmail(email) {
  const trimmed = email.trim().toLowerCase();
  // Regex estricto
  const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!regex.test(trimmed)) return "El correo no tiene un formato válido.";
  const parts = trimmed.split("@");
  const domain = parts[1];
  if (FAKE_DOMAINS.has(domain)) return "No se permiten correos desechables o falsos.";
  const tld = domain.split(".").pop();
  if (tld.length < 2) return "El dominio del correo no es válido.";
  // User part minimum length
  if (parts[0].length < 2) return "El correo no tiene un formato válido.";
  return null; // valid
}

/* ─── Componente principal ─── */
export default function Register({ onSwitch }) {
  const { register, sendOTP, verifyOTP, loginWithGoogle } = useAuth();
  const recaptchaId = useId().replace(/:/g, "recaptcha");

  /* Tabs */
  const [tab, setTab] = useState("email"); // "email" | "phone"

  /* Email form state */
  const [emailForm, setEmailForm] = useState({ email: "", username: "", password: "", confirm: "" });

  /* Phone form state */
  const [phoneForm, setPhoneForm] = useState({ phone: "", username: "", otp: "" });
  const [otpSent, setOtpSent] = useState(false);

  const [error, setError]               = useState("");
  const [loading, setLoading]           = useState(false);
  const [success, setSuccess]           = useState(false);
  const [socialLoading, setSocialLoading] = useState(""); // "google" | ""

  /* ── Social Auth ── */
  const handleGoogle = async () => {
    setSocialLoading("google"); setError("");
    try { await loginWithGoogle(); setSuccess(true); }
    catch (err) {
      if (err.code !== "auth/popup-closed-by-user")
        setError("No se pudo registrar con Google. Intenta de nuevo.");
    } finally { setSocialLoading(""); }
  };


  /* ── Email handlers ── */
  const handleEmailChange = (e) => setEmailForm({ ...emailForm, [e.target.name]: e.target.value });

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Validate email domain
    const emailError = validateEmail(emailForm.email);
    if (emailError) return setError(emailError);

    // Validate passwords match
    if (emailForm.password !== emailForm.confirm)
      return setError("Las contraseñas no coinciden. Verifica e intenta de nuevo.");
    if (emailForm.password.length < 6)
      return setError("La contraseña debe tener mínimo 6 caracteres.");
    if (!emailForm.username.trim())
      return setError("El nombre de usuario es requerido.");

    setLoading(true);
    try {
      await register(emailForm.email.trim(), emailForm.username.trim(), emailForm.password);
      setSuccess(true);
    } catch (err) {
      if (err.code === "auth/email-already-in-use") setError("Este correo ya está registrado.");
      else if (err.code === "auth/invalid-email")   setError("Correo electrónico inválido.");
      else setError("Error al registrarse. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  /* ── Phone handlers ── */
  const handlePhoneChange = (e) => setPhoneForm({ ...phoneForm, [e.target.name]: e.target.value });

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError("");
    const raw = phoneForm.phone.trim().replace(/\s/g, "");
    if (!raw) return setError("Ingresa tu número de teléfono.");
    // Format: must start with +
    const formatted = raw.startsWith("+") ? raw : `+52${raw}`;
    if (formatted.length < 10) return setError("Número de teléfono muy corto.");
    if (!phoneForm.username.trim()) return setError("Ingresa un nombre de usuario.");
    setLoading(true);
    try {
      await sendOTP(formatted, recaptchaId);
      setOtpSent(true);
    } catch (err) {
      console.error(err);
      if (err.code === "auth/invalid-phone-number")
        setError("Número de teléfono inválido. Usa el formato +52XXXXXXXXXX.");
      else if (err.code === "auth/too-many-requests")
        setError("Demasiados intentos. Espera un momento.");
      else setError("No se pudo enviar el código. Verifica el número.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError("");
    if (phoneForm.otp.trim().length < 4) return setError("Ingresa el código de verificación.");
    setLoading(true);
    try {
      await verifyOTP(phoneForm.otp.trim(), phoneForm.username.trim());
      setSuccess(true);
    } catch (err) {
      console.error(err);
      if (err.code === "auth/invalid-verification-code")
        setError("Código incorrecto. Revisa el SMS e intenta de nuevo.");
      else if (err.code === "auth/code-expired")
        setError("El código expiró. Solicita uno nuevo.");
      else setError("Error al verificar el código. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  /* ── Success screen ── */
  if (success) {
    return (
      <div className={styles.successCard}>
        <div className={styles.successIcon}>✓</div>
        <h2>¡Registro exitoso!</h2>
        <p>Tu cuenta ha sido creada correctamente.</p>
        <button className={styles.btn} onClick={onSwitch}>Iniciar Sesión</button>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      {/* Logo */}
      <div className={styles.logo}>
        <span className={styles.logoIcon}>F</span>
        <span className={styles.logoText}>FRESHMART</span>
      </div>
      <h1 className={styles.title}>Crear Cuenta</h1>
      <p className={styles.subtitle}>Únete al mercado fresco</p>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${tab === "email" ? styles.tabActive : ""}`}
          onClick={() => { setTab("email"); setError(""); setOtpSent(false); }}
          type="button"
        >
          @ Correo
        </button>
        <button
          className={`${styles.tab} ${tab === "phone" ? styles.tabActive : ""}`}
          onClick={() => { setTab("phone"); setError(""); setOtpSent(false); }}
          type="button"
        >
          Teléfono
        </button>
      </div>

      {/* ── EMAIL FORM ── */}
      {tab === "email" && (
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
            <label className={styles.label}>Nombre de usuario</label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon}>◈</span>
              <input className={styles.input} type="text" name="username"
                placeholder="tu_usuario" value={emailForm.username}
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

          <div className={styles.field}>
            <label className={styles.label}>Repetir contraseña</label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon}>◉</span>
              <input
                className={`${styles.input} ${
                  emailForm.confirm && emailForm.password !== emailForm.confirm ? styles.inputError : ""
                }`}
                type="password" name="confirm"
                placeholder="••••••••" value={emailForm.confirm}
                onChange={handleEmailChange} required
              />
            </div>
            {emailForm.confirm && emailForm.password !== emailForm.confirm && (
              <p className={styles.hint}>Las contraseñas no coinciden</p>
            )}
            {emailForm.confirm && emailForm.password === emailForm.confirm && emailForm.confirm.length > 0 && (
              <p className={styles.hintOk}>✓ Las contraseñas coinciden</p>
            )}
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button className={styles.btn} type="submit"
            disabled={loading || (emailForm.confirm && emailForm.password !== emailForm.confirm)}>
            {loading ? <span className={styles.spinner} /> : "Registrarse"}
          </button>
        </form>
      )}

      {/* ── PHONE FORM ── */}
      {tab === "phone" && !otpSent && (
        <form onSubmit={handleSendOTP} className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>Número de teléfono</label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon}></span>
              <input className={styles.input} type="tel" name="phone"
                placeholder="+52 55 1234 5678" value={phoneForm.phone}
                onChange={handlePhoneChange} required />
            </div>
            <p className={styles.hint}>Formato: +52 seguido de 10 dígitos</p>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Nombre de usuario</label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon}>◈</span>
              <input className={styles.input} type="text" name="username"
                placeholder="tu_usuario" value={phoneForm.username}
                onChange={handlePhoneChange} required />
            </div>
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button className={styles.btn} type="submit" disabled={loading}>
            {loading ? <span className={styles.spinner} /> : "Enviar código SMS"}
          </button>
        </form>
      )}

      {tab === "phone" && otpSent && (
        <form onSubmit={handleVerifyOTP} className={styles.form}>
          <div className={styles.otpInfo}>
            Código enviado a <strong>{phoneForm.phone}</strong>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Código de verificación</label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon}></span>
              <input className={styles.input} type="text" name="otp"
                placeholder="123456" value={phoneForm.otp}
                onChange={handlePhoneChange} maxLength={6}
                inputMode="numeric" required />
            </div>
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button className={styles.btn} type="submit" disabled={loading}>
            {loading ? <span className={styles.spinner} /> : "Verificar código"}
          </button>

          <button type="button" className={styles.switchBtn}
            style={{ marginTop: "8px", textAlign: "center", width: "100%" }}
            onClick={() => { setOtpSent(false); setError(""); }}>
            ← Cambiar número
          </button>
        </form>
      )}

      {/* Invisible reCAPTCHA container */}
      <div id={recaptchaId} />

      {/* Botones sociales */}
      {(
        <>
          <div className={styles.divider}>
            <span className={styles.dividerLine} />
            <span className={styles.dividerText}>o regístrate con</span>
            <span className={styles.dividerLine} />
          </div>
          <div className={styles.socialBtns}>
            <button className={styles.btnGoogle} onClick={handleGoogle} disabled={!!socialLoading} type="button">
              {socialLoading === "google" ? <span className={styles.spinner} /> : (
                <><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg> Google</>
              )}
            </button>
          </div>
        </>
      )}

      <p className={styles.switchText}>
        ¿Ya tienes cuenta?{" "}
        <button className={styles.switchBtn} onClick={onSwitch}>Iniciar Sesión</button>
      </p>
    </div>
  );
}
