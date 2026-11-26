// ============================================================
//  PRUEBA 6 - Buzzer y rele con ventilador
//  Conexion buzzer: modulo en la fila D25 (S, V, G)
//  Conexion rele:   IN->S de D33   VCC->pin 5V   GND->G
//  Ventilador:      5V->COM del rele, NO->rojo, negro->GND
//  Monitor serie: 115200
//  Exito: 2 pitidos, el ventilador enciende 3 s, se apaga 3 s, y repite
//  Si el ventilador hace lo CONTRARIO a lo que dice el monitor:
//  cambia RELE_ACTIVO_BAJO a false (aqui y en config.h del firmware)
// ============================================================
#define PIN_BUZZER 25
#define PIN_RELE   33
#define RELE_ACTIVO_BAJO true

void rele(bool encendido) {
  bool nivel = RELE_ACTIVO_BAJO ? !encendido : encendido;
  digitalWrite(PIN_RELE, nivel ? HIGH : LOW);
}

void pitido(int ms) {
  digitalWrite(PIN_BUZZER, HIGH);
  delay(ms);
  digitalWrite(PIN_BUZZER, LOW);
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== PRUEBA BUZZER (GPIO 25) Y RELE (GPIO 33) ===");
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_RELE, OUTPUT);
  rele(false);
}

void loop() {
  Serial.println("Buzzer: 2 pitidos");
  pitido(150); delay(150); pitido(150);

  delay(1000);
  Serial.println("Ventilador: ENCENDIDO");
  rele(true);
  delay(3000);
  Serial.println("Ventilador: APAGADO");
  rele(false);
  delay(3000);
}
