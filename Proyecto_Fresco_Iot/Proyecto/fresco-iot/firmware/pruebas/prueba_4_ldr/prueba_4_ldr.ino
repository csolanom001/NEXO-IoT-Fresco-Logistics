// ============================================================
//  PRUEBA 4 - LDR (luz)
//  Conexion: fila D34 -> LDR entre V y S; resistencia 10k entre S y G
//            (JUMPER EN 3.3V)
//  Monitor serie: 115200
//  Exito: el porcentaje BAJA al tapar el sensor y SUBE con la lampara del celular
//  Si pasa al reves: LDR y resistencia estan intercambiadas (o es un modulo
//  que invierte la salida; ver nota en el firmware principal)
// ============================================================
#define PIN_LDR 34   // ADC1: funciona con Wi-Fi encendido

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== PRUEBA LDR (GPIO 34) ===");
  analogReadResolution(12);
}

void loop() {
  int crudo = analogRead(PIN_LDR);
  int pct = map(crudo, 0, 4095, 0, 100);
  Serial.printf("ADC: %4d / 4095   Luz: %3d %%  ", crudo, pct);
  for (int i = 0; i < pct / 5; i++) Serial.print("#");
  Serial.println();
  if (crudo == 0)    Serial.println("  Siempre 0: falta la conexion a V o la LDR esta abierta");
  if (crudo == 4095) Serial.println("  Siempre 4095: falta la resistencia de 10k a GND");
  delay(500);
}
