// ============================================================
//  PRUEBA 3 - HC-SR04 (distancia)
//  Conexion: TRIG->S de D26
//            ECHO->[1k]->S de D27, y [2k] de S de D27 a GND  (DIVISOR)
//            VCC->pin 5V de la placa   GND->G
//  Monitor serie: 115200
//  Exito: la distancia cambia al mover la mano entre 3 y 50 cm
// ============================================================
#define PIN_TRIG 26
#define PIN_ECHO 27
#define UMBRAL_CM 15   // igual que el firmware: "hay una caja frente a la compuerta"

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== PRUEBA HC-SR04 ===");
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
}

void loop() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  unsigned long dur = pulseIn(PIN_ECHO, HIGH, 25000);
  if (dur == 0) {
    Serial.println("Sin eco. Revisa: VCC a 5V, divisor en ECHO (1k junto al sensor, 2k a GND), nada a menos de 2 cm");
  } else {
    float cm = dur * 0.0343f / 2.0f;
    Serial.printf("Distancia: %6.1f cm  %s\n", cm, cm < UMBRAL_CM ? "<- PRESENCIA" : "");
  }
  delay(300);
}
