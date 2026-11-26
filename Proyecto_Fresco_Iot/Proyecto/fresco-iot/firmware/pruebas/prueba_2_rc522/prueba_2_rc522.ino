// ============================================================
//  PRUEBA 2 - Lector RC522 + etiquetas NTAG213
//  Conexion: SDA->D5  SCK->D18  MOSI->D23  MISO->D19  RST->D22
//            3.3V->V (JUMPER EN 3.3V)  GND->G  IRQ sin conectar
//  Monitor serie: 115200
//  Exito: "version 0x92" (o 0x91/0xB2) y el UID al acercar una etiqueta
// ============================================================
#include <SPI.h>
#include <MFRC522.h>

#define PIN_SS  5
#define PIN_RST 22
MFRC522 rfid(PIN_SS, PIN_RST);

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== PRUEBA RC522 ===");
  SPI.begin();
  rfid.PCD_Init();

  byte v = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  if (v == 0x00 || v == 0xFF) {
    Serial.println("El RC522 NO responde. Revisa en este orden:");
    Serial.println(" 1) MISO y MOSI no esten intercambiados");
    Serial.println(" 2) SDA en D5 y RST en D22");
    Serial.println(" 3) 3.3V y GND conectados");
  } else {
    Serial.printf("RC522 detectado, version 0x%02X. Acerca una etiqueta.\n", v);
  }
}

void loop() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;

  Serial.print("UID: ");
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) Serial.print("0");
    Serial.print(rfid.uid.uidByte[i], HEX);
  }
  Serial.printf("   (%d bytes, tipo: %s)\n", rfid.uid.size,
                rfid.PICC_GetTypeName(rfid.PICC_GetType(rfid.uid.sak)));
  rfid.PICC_HaltA();
  delay(1000);
}
