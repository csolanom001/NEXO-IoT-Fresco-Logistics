// ============================================================
//  PRUEBA 5 - Servo SG90 (compuerta)
//  Conexion: naranja->S de D13   rojo->pin 5V   cafe->G
//  Alimenta la placa por el USB-C con cargador de 2 A.
//  Si el ESP32 se reinicia al moverse el servo: falta corriente
//  (cargador debil o falta el capacitor de 470-1000 uF entre 5V y GND).
//  Monitor serie: 115200
//  Exito: abre a 90 grados, espera, cierra a 0, cada 3 s
// ============================================================
#include <ESP32Servo.h>

#define PIN_SERVO 13
#define CERRADO   0
#define ABIERTO   90

Servo compuerta;

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== PRUEBA SERVO (GPIO 13) ===");
  compuerta.setPeriodHertz(50);
  compuerta.attach(PIN_SERVO, 500, 2400);
  compuerta.write(CERRADO);
}

void loop() {
  delay(3000);
  Serial.println("Abriendo (90)");
  compuerta.write(ABIERTO);
  delay(3000);
  Serial.println("Cerrando (0)");
  compuerta.write(CERRADO);
}
