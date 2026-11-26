// ============================================================
//  FRESCO-IoT - Firmware ESP32
//  Bodega de verduleria: control de acceso NFC, conservacion
//  y telemetria hacia Firebase Realtime Database (REST).
//
//  Librerias (Gestor de librerias del Arduino IDE):
//    - MFRC522 (GithubCommunity / miguelbalboa)
//    - DHT sensor library + Adafruit Unified Sensor (Adafruit)
//    - ESP32Servo (Kevin Harrington)
//    - ArduinoJson v7 (Benoit Blanchon)
//  Core: esp32 by Espressif 3.x
//
//  Reglas automatizadas:
//    R1  Despacho: con presencia frente a la compuerta (HC-SR04), una
//        etiqueta asignada a un pedido "listo" abre la compuerta y el
//        pedido pasa a "despachado" en Firestore. Cualquier otra
//        etiqueta se rechaza con buzzer y queda registrada.
//    R2  La compuerta no se cierra mientras el HC-SR04 detecte obstaculo.
//    R3  Temperatura >= tempMax -> ventilador ON (con histeresis).
//        Temperatura >= tempMax + critica -> alerta.
//    R4  Luz sobre luzMax por mas de luzTiempo -> alerta (bodega expuesta).
//    R5  Comandos remotos desde la app: abrir compuerta, modo de ventilador,
//        modo "asignacion" (el lector solo reporta UIDs y no acciona nada).
// ============================================================

#include <WiFi.h>
#include <WiFiMulti.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <SPI.h>
#include <MFRC522.h>
#include <DHT.h>
#include <ESP32Servo.h>
#include "config.h"
#include "secrets.h"

// ------------------------------------------------------------
//  Objetos de hardware
// ------------------------------------------------------------
MFRC522 rfid(PIN_RC522_SS, PIN_RC522_RST);
DHT dht(PIN_DHT, DHT22);
Servo compuerta;
WiFiClientSecure tls;

// ------------------------------------------------------------
//  Configuracion remota (la app la edita en /dispositivos/ID/control)
// ------------------------------------------------------------
struct Control {
  float tempMax = DEF_TEMP_MAX;
  float tempHist = DEF_TEMP_HIST;
  float tempCritica = DEF_TEMP_CRITICA;
  int luzMax = DEF_LUZ_MAX;
  unsigned long luzTiempo = DEF_LUZ_TIEMPO;
  int distanciaCm = DEF_DISTANCIA_CM;
  String modoVentilador = "auto";  // "auto" | "on" | "off"
  String modo = "despacho";        // "despacho" | "asignacion"
  bool requierePresencia = true;   // R1 exige caja frente al HC-SR04
} ctl;

// ------------------------------------------------------------
//  Estado del sistema
// ------------------------------------------------------------
float temperatura = NAN, humedad = NAN;
int luzPct = 0;
float distanciaCm = 999;
bool ventiladorOn = false;
bool compuertaAbierta = false;

unsigned long tAbierta = 0, tUltimoObstaculo = 0;
unsigned long tDht = 0, tDist = 0, tLdr = 0;
unsigned long tEstado = 0, tHistorial = 0, tControl = 0, tWifi = 0;
unsigned long tLuzAlta = 0;
bool alertaTempEnviada = false, alertaLuzEnviada = false, alertaDhtEnviada = false;

String ultimoUid = "";
unsigned long tUltimoUid = 0;
unsigned long tAvisoPresencia = 0;   // ultimo pitido de "lector listo"
unsigned long tInicioAsignacion = 0; // cuando se vio por primera vez el modo asignacion

// Buzzer no bloqueante
int buzzCambios = 0;
uint16_t buzzDur = 100;
unsigned long buzzT = 0;
bool buzzOn = false;

// ============================================================
//  Utilidades de actuadores
// ============================================================
void pitar(int veces, uint16_t ms) {
  buzzOn = false;
  digitalWrite(PIN_BUZZER, LOW);
  buzzCambios = veces * 2;
  buzzDur = ms;
  buzzT = 0;
}

void actualizarBuzzer() {
  if (buzzCambios <= 0) return;
  if (millis() - buzzT >= buzzDur) {
    buzzOn = !buzzOn;
    digitalWrite(PIN_BUZZER, buzzOn ? HIGH : LOW);
    buzzT = millis();
    buzzCambios--;
  }
}

void setVentilador(bool on) {
  ventiladorOn = on;
  bool nivel = RELE_ACTIVO_BAJO ? !on : on;
  digitalWrite(PIN_RELE, nivel ? HIGH : LOW);
}

void abrirCompuerta() {
  compuerta.write(SERVO_ABIERTO);
  compuertaAbierta = true;
  tAbierta = millis();
}

void cerrarCompuerta() {
  compuerta.write(SERVO_CERRADO);
  compuertaAbierta = false;
}

// ============================================================
//  Wi-Fi
// ============================================================
// Hasta 3 redes en secrets.h; se conecta a la de mejor senal disponible.
// WIFI_SSID es obligatoria; WIFI_SSID_2 y WIFI_SSID_3 son opcionales.
WiFiMulti wifiMulti;

void registrarRedes() {
  wifiMulti.addAP(WIFI_SSID, WIFI_PASS);
#ifdef WIFI_SSID_2
  wifiMulti.addAP(WIFI_SSID_2, WIFI_PASS_2);
#endif
#ifdef WIFI_SSID_3
  wifiMulti.addAP(WIFI_SSID_3, WIFI_PASS_3);
#endif
}

void iniciarWifi() {
  WiFi.mode(WIFI_STA);
  registrarRedes();
  Serial.print("Conectando Wi-Fi");
  unsigned long t0 = millis();
  while (wifiMulti.run(3000) != WL_CONNECTED && millis() - t0 < 20000) {
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println(" OK: " + WiFi.SSID() + " (" + String(WiFi.RSSI()) + " dBm)");
  } else {
    Serial.println(" sin conexion (se reintentara)");
  }
}

void mantenerWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  if (millis() - tWifi < T_REINTENTO_WIFI) return;
  tWifi = millis();
  Serial.println("Wi-Fi caido, buscando redes conocidas...");
  if (wifiMulti.run(5000) == WL_CONNECTED) {
    Serial.println("Reconectado a " + WiFi.SSID());
  }
}

// ============================================================
//  Firebase: autenticacion (Identity Toolkit REST) y RTDB REST
// ============================================================
String idToken = "", refreshToken = "";
unsigned long tTokenObtenido = 0, tokenVidaMs = 0;

bool postAuth(const String& url, const String& body, const char* tipo, JsonDocument& out) {
  HTTPClient http;
  if (!http.begin(tls, url)) return false;
  http.setTimeout(8000);
  http.addHeader("Content-Type", tipo);
  int code = http.POST(body);
  String resp = http.getString();
  http.end();
  if (code != 200) {
    Serial.printf("Auth HTTP %d: %s\n", code, resp.c_str());
    return false;
  }
  return deserializeJson(out, resp) == DeserializationError::Ok;
}

bool fbLogin() {
  String url = String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + FB_API_KEY;
  JsonDocument req;
  req["email"] = FB_USER_EMAIL;
  req["password"] = FB_USER_PASS;
  req["returnSecureToken"] = true;
  String body;
  serializeJson(req, body);

  JsonDocument doc;
  if (!postAuth(url, body, "application/json", doc)) return false;
  idToken = doc["idToken"].as<String>();
  refreshToken = doc["refreshToken"].as<String>();
  long vida = doc["expiresIn"].as<String>().toInt();  // llega como texto, p. ej. "3600"
  tokenVidaMs = (unsigned long)max(60L, vida - 300) * 1000UL;  // renovar 5 min antes
  tTokenObtenido = millis();
  Serial.println("Firebase: sesion iniciada");
  return true;
}

bool fbRefrescar() {
  String url = String("https://securetoken.googleapis.com/v1/token?key=") + FB_API_KEY;
  String body = "grant_type=refresh_token&refresh_token=" + refreshToken;
  JsonDocument doc;
  if (!postAuth(url, body, "application/x-www-form-urlencoded", doc)) return fbLogin();
  idToken = doc["id_token"].as<String>();
  refreshToken = doc["refresh_token"].as<String>();
  long vida = doc["expires_in"].as<String>().toInt();
  tokenVidaMs = (unsigned long)max(60L, vida - 300) * 1000UL;
  tTokenObtenido = millis();
  return true;
}

bool fbSesionValida() {
  if (idToken.length() == 0) return fbLogin();
  if (millis() - tTokenObtenido >= tokenVidaMs) return fbRefrescar();
  return true;
}

// metodo: "GET" | "PUT" | "PATCH" | "POST" | "DELETE"
int fb(const char* metodo, const String& ruta, const String& body, String* resp) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  if (!fbSesionValida()) return -2;

  String url = String(FB_DB_URL) + ruta + ".json?auth=" + idToken;
  HTTPClient http;
  if (!http.begin(tls, url)) return -3;
  http.setTimeout(5000);
  http.addHeader("Content-Type", "application/json");
  int code = http.sendRequest(metodo, body);
  if (resp) *resp = http.getString();
  http.end();

  if (code == 401) idToken = "";  // token invalido: forzar login en la siguiente llamada
  if (code != 200) Serial.printf("RTDB %s %s -> %d\n", metodo, ruta.c_str(), code);
  return code;
}

int fbJson(const char* metodo, const String& ruta, JsonDocument& doc) {
  String body;
  serializeJson(doc, body);
  return fb(metodo, ruta, body, nullptr);
}

// Firestore REST: pasa un pedido de "listo" a "despachado" con marca de tiempo
// del servidor. Las reglas de Firestore rechazan (403) cualquier otro cambio,
// asi que el codigo HTTP ES la validacion de que el pedido estaba listo.
int fsDespacharPedido(const String& pedidoId) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  if (!fbSesionValida()) return -2;

  String base = String("projects/") + FB_PROJECT_ID + "/databases/(default)/documents";
  JsonDocument req;
  JsonObject w = req["writes"].add<JsonObject>();
  w["update"]["name"] = base + "/pedidos/" + pedidoId;
  w["update"]["fields"]["estado"]["stringValue"] = "despachado";
  w["updateMask"]["fieldPaths"].add("estado");
  JsonObject tr = w["updateTransforms"].add<JsonObject>();
  tr["fieldPath"] = "despachadoEn";
  tr["setToServerValue"] = "REQUEST_TIME";
  w["currentDocument"]["exists"] = true;
  String body;
  serializeJson(req, body);

  String url = String("https://firestore.googleapis.com/v1/projects/") + FB_PROJECT_ID +
               "/databases/%28default%29/documents:commit";
  HTTPClient http;
  if (!http.begin(tls, url)) return -3;
  http.setTimeout(6000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", "Bearer " + idToken);
  int code = http.POST(body);
  if (code != 200) Serial.printf("Firestore commit -> %d: %s\n", code, http.getString().c_str());
  http.end();
  if (code == 401) idToken = "";
  return code;
}

void enviarAlerta(const char* tipo, float valor, const char* mensaje) {
  JsonDocument a;
  a["tipo"] = tipo;
  a["valor"] = valor;
  a["mensaje"] = mensaje;
  a["dispositivo"] = DEVICE_ID;
  a["atendida"] = false;
  a["ts"][".sv"] = "timestamp";
  fbJson("POST", "/alertas", a);
}

// ============================================================
//  Sensores
// ============================================================
void leerDht() {
  if (millis() - tDht < T_LECTURA_DHT) return;
  tDht = millis();
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) {
    Serial.println("DHT22: lectura fallida");
    if (!alertaDhtEnviada) {
      enviarAlerta("sensor", 0, "DHT22 sin lectura: revisar cableado");
      alertaDhtEnviada = true;
    }
    return;
  }
  alertaDhtEnviada = false;
  temperatura = t;
  humedad = h;
}

void leerDistancia() {
  if (millis() - tDist < T_LECTURA_DISTANCIA) return;
  tDist = millis();
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  unsigned long dur = pulseIn(PIN_ECHO, HIGH, 25000);  // ~4 m maximo
  distanciaCm = (dur == 0) ? 999 : dur * 0.0343f / 2.0f;
  if (distanciaCm < ctl.distanciaCm) {
    // Pitido corto "lector listo" al llegar alguien, sin repetirlo por ruido del sensor
    bool nueva = millis() - tUltimoObstaculo > T_VENTANA_PRESENCIA;
    if (nueva && !compuertaAbierta && ctl.modo == "despacho" &&
        millis() - tAvisoPresencia > T_VENTANA_PRESENCIA) {
      pitar(1, 50);
      tAvisoPresencia = millis();
    }
    tUltimoObstaculo = millis();
  }
}

bool presenciaReciente() {
  return tUltimoObstaculo != 0 && millis() - tUltimoObstaculo < T_VENTANA_PRESENCIA;
}

void leerLdr() {
  if (millis() - tLdr < T_LECTURA_LDR) return;
  tLdr = millis();
  // LDR a 3.3 V y 10k a GND: mas luz = mas voltaje
  luzPct = map(analogRead(PIN_LDR), 0, 4095, 0, 100);
}

String uidHex(const MFRC522::Uid& u) {
  String s;
  for (byte i = 0; i < u.size; i++) {
    if (u.uidByte[i] < 0x10) s += "0";
    s += String(u.uidByte[i], HEX);
  }
  s.toUpperCase();
  return s;
}

// ============================================================
//  R1: lectura NFC y control de acceso
// ============================================================
void rechazarEtiqueta(const String& uid, const char* motivo) {
  pitar(3, 150);
  JsonDocument e;
  e["uid"] = uid;
  e["motivo"] = motivo;
  e["dispositivo"] = DEVICE_ID;
  e["ts"][".sv"] = "timestamp";
  fbJson("POST", "/rechazos", e);
}

void manejarNfc() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;
  String uid = uidHex(rfid.uid);
  rfid.PICC_HaltA();

  if (uid == ultimoUid && millis() - tUltimoUid < T_ANTIREBOTE_NFC) return;
  ultimoUid = uid;
  tUltimoUid = millis();
  Serial.println("NFC: " + uid + " (modo " + ctl.modo + ")");

  // ---- Modo asignacion: solo reportar el UID a la app ----
  if (ctl.modo == "asignacion") {
    JsonDocument ul;
    ul["uid"] = uid;
    ul["ts"][".sv"] = "timestamp";
    int code = fbJson("PUT", String("/dispositivos/") + DEVICE_ID + "/ultimaLectura", ul);
    pitar(code == 200 ? 1 : 5, code == 200 ? 120 : 60);
    return;
  }

  // ---- Modo despacho (R1) ----
  if (ctl.requierePresencia && !presenciaReciente()) {
    Serial.println("Sin presencia frente a la compuerta: acerque la caja al sensor");
    pitar(2, 60);
    return;
  }

  String resp;
  int code = fb("GET", "/etiquetas/" + uid, "", &resp);
  if (code != 200) { pitar(5, 60); return; }  // sin conexion: no se puede validar

  JsonDocument et;
  if (resp == "null" || deserializeJson(et, resp) != DeserializationError::Ok) {
    rechazarEtiqueta(uid, "no_asignada");
    return;
  }
  const char* estadoEt = et["estado"] | "libre";
  if (strcmp(estadoEt, "en_ruta") == 0) { rechazarEtiqueta(uid, "ya_despachada"); return; }
  if (strcmp(estadoEt, "asignada") != 0) { rechazarEtiqueta(uid, "no_asignada"); return; }

  String pedidoId = et["pedidoId"] | "";
  String folio = et["folio"] | "";
  if (pedidoId.length() == 0) { rechazarEtiqueta(uid, "sin_pedido"); return; }

  // Firestore decide: solo acepta si el pedido sigue en "listo" (o respaldo en RTDB pedidos_estado)
  int fs = fsDespacharPedido(pedidoId);
  if (fs == 403 || fs == 400 || fs == 404) {
    String respRtdb;
    String rutaEst = String("/dispositivos/") + DEVICE_ID + "/pedidos_estado/" + pedidoId + "/estado";
    if (fb("GET", rutaEst, "", &respRtdb) == 200 && respRtdb.indexOf("listo") != -1) {
      fb("PATCH", String("/dispositivos/") + DEVICE_ID + "/pedidos_estado/" + pedidoId, "{\"estado\":\"despachado\"}", nullptr);
      fs = 200;
    } else {
      rechazarEtiqueta(uid, "pedido_no_listo");
      return;
    }
  }
  if (fs != 200) { pitar(5, 60); return; }  // error de red: no abrir sin confirmar

  pitar(1, 250);
  abrirCompuerta();

  JsonDocument d;
  d["uid"] = uid;
  d["pedidoId"] = pedidoId;
  d["folio"] = folio;
  d["dispositivo"] = DEVICE_ID;
  d["ts"][".sv"] = "timestamp";
  fbJson("POST", "/despachos", d);

  JsonDocument upd;
  upd["estado"] = "en_ruta";
  upd["despachadoTs"][".sv"] = "timestamp";
  fbJson("PATCH", "/etiquetas/" + uid, upd);
}

// ============================================================
//  R2: cierre seguro de la compuerta
// ============================================================
void controlarCompuerta() {
  if (!compuertaAbierta) return;
  bool tiempoCumplido = millis() - tAbierta >= T_COMPUERTA_ABIERTA;
  bool libre = millis() - tUltimoObstaculo >= T_LIBRE_PARA_CERRAR;
  if (tiempoCumplido && libre) cerrarCompuerta();
}

// ============================================================
//  R3: conservacion por temperatura
// ============================================================
void controlarTemperatura() {
  if (ctl.modoVentilador == "on") {
    if (!ventiladorOn) setVentilador(true);
  } else if (ctl.modoVentilador == "off") {
    if (ventiladorOn) setVentilador(false);
  } else if (!isnan(temperatura)) {
    if (!ventiladorOn && temperatura >= ctl.tempMax) setVentilador(true);
    if (ventiladorOn && temperatura <= ctl.tempMax - ctl.tempHist) setVentilador(false);
  }

  if (isnan(temperatura)) return;
  bool critica = temperatura >= ctl.tempMax + ctl.tempCritica;
  if (critica && !alertaTempEnviada) {
    pitar(4, 250);
    enviarAlerta("temperatura", temperatura, "Temperatura critica en bodega");
    alertaTempEnviada = true;
  }
  if (!critica && temperatura < ctl.tempMax) alertaTempEnviada = false;
}

// ============================================================
//  R4: exposicion a luz
// ============================================================
void controlarLuz() {
  if (luzPct < ctl.luzMax) {
    tLuzAlta = 0;
    alertaLuzEnviada = false;
    return;
  }
  if (tLuzAlta == 0) tLuzAlta = millis();
  if (!alertaLuzEnviada && millis() - tLuzAlta >= ctl.luzTiempo) {
    pitar(2, 300);
    enviarAlerta("luz", luzPct, "Bodega expuesta a luz por tiempo prolongado");
    alertaLuzEnviada = true;
  }
}

// ============================================================
//  R5: control remoto y telemetria
// ============================================================
void leerControl() {
  if (millis() - tControl < T_CONTROL_FIREBASE) return;
  tControl = millis();

  String resp;
  String ruta = String("/dispositivos/") + DEVICE_ID + "/control";
  if (fb("GET", ruta, "", &resp) != 200 || resp == "null") return;

  JsonDocument c;
  if (deserializeJson(c, resp) != DeserializationError::Ok) return;
  ctl.tempMax = c["tempMax"] | ctl.tempMax;
  ctl.tempHist = c["tempHist"] | ctl.tempHist;
  ctl.tempCritica = c["tempCritica"] | ctl.tempCritica;
  ctl.luzMax = c["luzMax"] | ctl.luzMax;
  ctl.luzTiempo = c["luzTiempoMs"] | ctl.luzTiempo;
  ctl.distanciaCm = c["distanciaCm"] | ctl.distanciaCm;
  ctl.modoVentilador = c["modoVentilador"] | ctl.modoVentilador.c_str();
  ctl.modo = c["modo"] | "despacho";
  ctl.requierePresencia = c["requierePresencia"] | true;

  // Si la app se cerro sin regresar el modo, el lector no se queda bloqueado
  if (ctl.modo == "asignacion") {
    if (tInicioAsignacion == 0) tInicioAsignacion = millis();
    else if (millis() - tInicioAsignacion > T_MAX_ASIGNACION) {
      ctl.modo = "despacho";
      tInicioAsignacion = 0;
      fb("PATCH", ruta, "{\"modo\":\"despacho\"}", nullptr);
      Serial.println("Modo asignacion expirado: regreso a despacho");
    }
  } else {
    tInicioAsignacion = 0;
  }

  if (c["abrirCompuerta"] | false) {
    abrirCompuerta();
    pitar(1, 100);
    fb("PATCH", ruta, "{\"abrirCompuerta\":false}", nullptr);
  }
}

void publicarEstado() {
  if (millis() - tEstado < T_ESTADO_FIREBASE) return;
  tEstado = millis();

  JsonDocument s;
  if (!isnan(temperatura)) s["temperatura"] = round(temperatura * 10) / 10.0;
  if (!isnan(humedad)) s["humedad"] = round(humedad * 10) / 10.0;
  s["luz"] = luzPct;
  s["ventilador"] = ventiladorOn;
  s["compuerta"] = compuertaAbierta ? "abierta" : "cerrada";
  s["modo"] = ctl.modo;
  s["rssi"] = WiFi.RSSI();
  s["red"] = WiFi.SSID();
  s["ts"][".sv"] = "timestamp";  // la app marca "fuera de linea" si ts es viejo
  fbJson("PATCH", String("/dispositivos/") + DEVICE_ID + "/estado", s);
}

void publicarHistorial() {
  if (millis() - tHistorial < T_HISTORIAL) return;
  tHistorial = millis();
  if (isnan(temperatura)) return;

  JsonDocument h;
  h["temperatura"] = round(temperatura * 10) / 10.0;
  h["humedad"] = round(humedad * 10) / 10.0;
  h["luz"] = luzPct;
  h["ts"][".sv"] = "timestamp";
  fbJson("POST", String("/lecturas/") + DEVICE_ID, h);
}

// ============================================================
//  setup / loop
// ============================================================
void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\nFRESCO-IoT iniciando");

  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_RELE, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);
  setVentilador(false);
  analogReadResolution(12);

  compuerta.setPeriodHertz(50);
  compuerta.attach(PIN_SERVO, 500, 2400);
  cerrarCompuerta();

  SPI.begin();
  rfid.PCD_Init();
  byte version = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  if (version == 0x00 || version == 0xFF) {
    Serial.println("RC522 no responde: revisar SPI y alimentacion a 3.3 V");
  } else {
    Serial.printf("RC522 version 0x%02X\n", version);
  }

  dht.begin();

  // Sin validacion de certificado: aceptable para el prototipo academico.
  // En produccion se carga el certificado raiz con tls.setCACert().
  tls.setInsecure();

  iniciarWifi();
  if (WiFi.status() == WL_CONNECTED) fbLogin();

  pitar(2, 80);  // listo
}

void loop() {
  mantenerWifi();

  // Sensores locales (no dependen de la red)
  leerDistancia();
  leerLdr();
  leerDht();

  // Reglas locales: funcionan aun sin Wi-Fi
  controlarCompuerta();
  controlarTemperatura();
  controlarLuz();
  actualizarBuzzer();

  // Eventos y nube
  manejarNfc();
  leerControl();
  publicarEstado();
  publicarHistorial();
}
