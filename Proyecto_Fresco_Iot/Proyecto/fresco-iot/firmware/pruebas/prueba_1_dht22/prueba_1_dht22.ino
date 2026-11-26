// ============================================================
//  PRUEBA 1 - DHT22 (temperatura y humedad)
//  Conexion: modulo en la fila D4 -> S = DATA, V = 3.3 V, G = GND
//  Si es el sensor suelto de 4 patas: pull-up de 10k entre DATA y 3.3 V
//  Monitor serie: 115200
//  Exito: temperatura y humedad cada 2.5 s; sube al tocarlo con los dedos
// ============================================================
#include <DHT.h>

#define PIN_DHT 4
DHT dht(PIN_DHT, DHT22);

int fallas = 0;

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== PRUEBA DHT22 (GPIO 4) ===");
  dht.begin();
}

void loop() {
  delay(2500);  // el DHT22 no admite lecturas mas rapidas que ~2 s
  float t = dht.readTemperature();
  float h = dht.readHumidity();

  if (isnan(t) || isnan(h)) {
    fallas++;
    Serial.printf("Lectura fallida (%d seguidas). Revisa: DATA en D4, pull-up 10k, jumper en 3.3V\n", fallas);
    return;
  }
  fallas = 0;
  Serial.printf("Temperatura: %.1f C   Humedad: %.1f %%\n", t, h);
}
