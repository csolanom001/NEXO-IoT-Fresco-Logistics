// =====================================================================
// PRUEBA RÁPIDA DE SERVOMOTOR SG90 (Mueve de 0° a 90° cada 2 segundos)
// - Envía la señal simultáneamente por D4 (GPIO 4) y D15 (GPIO 15)
// - Enciende el LED Verde (D13) al subir a 90° y el Amarillo (D14) al bajar a 0°
// =====================================================================

#define SERVO_PIN_D4   4   // Pin oficial del proyecto (D4)
#define SERVO_PIN_D15  15  // Pin auxiliar por si el cable quedó en D15
#define LED_VERDE      13  // LED Verde del semáforo
#define LED_AMARILLO   14  // LED Amarillo del semáforo

void moverServo(int angulo, int duracionMs) {
  int pulsoUs = map(angulo, 0, 180, 544, 2400);
  int repeticiones = duracionMs / 20;

  for (int i = 0; i < repeticiones; i++) {
    digitalWrite(SERVO_PIN_D4, HIGH);
    digitalWrite(SERVO_PIN_D15, HIGH);
    delayMicroseconds(pulsoUs);
    digitalWrite(SERVO_PIN_D4, LOW);
    digitalWrite(SERVO_PIN_D15, LOW);
    delayMicroseconds(20000 - pulsoUs);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(SERVO_PIN_D4, OUTPUT);
  pinMode(SERVO_PIN_D15, OUTPUT);
  pinMode(LED_VERDE, OUTPUT);
  pinMode(LED_AMARILLO, OUTPUT);

  Serial.println("=== INICIANDO PRUEBA CONTINUA DE SERVO SG90 ===");
}

void loop() {
  // 1. Subir pluma a 90 grados (Enciende LED Verde)
  Serial.println("-> Subiendo Servo a 90 grados (LED Verde)");
  digitalWrite(LED_AMARILLO, LOW);
  digitalWrite(LED_VERDE, HIGH);
  moverServo(90, 800);
  delay(1500);

  // 2. Bajar pluma a 0 grados (Enciende LED Amarillo)
  Serial.println("-> Bajando Servo a 0 grados (LED Amarillo)");
  digitalWrite(LED_VERDE, LOW);
  digitalWrite(LED_AMARILLO, HIGH);
  moverServo(0, 800);
  delay(1500);
}
