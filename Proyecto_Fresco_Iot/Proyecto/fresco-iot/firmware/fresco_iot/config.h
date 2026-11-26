#pragma once
// ============================================================
//  FRESCO-IoT - Configuracion de hardware y valores por defecto
//  Placa: ESP32 DevKit V1 (38 pines)
// ============================================================

#define DEVICE_ID "fresco-01"

// ---------- RC522 (SPI, SOLO 3.3 V) ----------
#define PIN_RC522_SS   5
#define PIN_RC522_RST  22
// SCK=18, MISO=19, MOSI=23 (SPI por hardware del ESP32)

// ---------- Sensores ----------
#define PIN_DHT        4    // DHT22, resistencia pull-up 10k a 3.3 V
#define PIN_TRIG       26   // HC-SR04 TRIG
#define PIN_ECHO       27   // HC-SR04 ECHO -> DIVISOR DE VOLTAJE (1k / 2k) OBLIGATORIO
#define PIN_LDR        34   // ADC1. Nunca ADC2: no funciona con Wi-Fi activo

// ---------- Actuadores ----------
#define PIN_SERVO      13   // SG90, alimentado con 5 V externos, GND comun
#define PIN_BUZZER     25   // Buzzer ACTIVO (si es pasivo, cambiar a tone())
#define PIN_RELE       33   // Modulo rele del ventilador
#define RELE_ACTIVO_BAJO true  // La mayoria de modulos de 1 canal se activan con LOW

// ---------- Servo ----------
#define SERVO_CERRADO  0
#define SERVO_ABIERTO  90

// ---------- Tiempos (ms) ----------
#define T_LECTURA_DHT        2500
#define T_LECTURA_DISTANCIA  100
#define T_LECTURA_LDR        500
#define T_ESTADO_FIREBASE    10000   // estado en vivo
#define T_HISTORIAL          60000   // historial para graficas
#define T_CONTROL_FIREBASE   3000    // leer umbrales y comandos de la app
#define T_COMPUERTA_ABIERTA  5000    // tiempo minimo abierta
#define T_LIBRE_PARA_CERRAR  1500    // sin obstaculo antes de cerrar
#define T_ANTIREBOTE_NFC     3000    // ignora la misma etiqueta en este lapso
#define T_REINTENTO_WIFI     10000
#define T_VENTANA_PRESENCIA  10000   // tras detectar la caja, el lector acepta etiquetas por 10 s
#define T_MAX_ASIGNACION     180000  // el modo asignacion expira solo a los 3 min

// ---------- Umbrales por defecto (la app los sobrescribe) ----------
#define DEF_TEMP_MAX      26.0f   // C. Valor de demostracion; en bodega real ~12 C
#define DEF_TEMP_HIST     1.0f    // histeresis del ventilador
#define DEF_TEMP_CRITICA  3.0f    // grados por encima de tempMax para alerta
#define DEF_LUZ_MAX       70      // % de luz
#define DEF_LUZ_TIEMPO    30000   // ms continuos sobre luzMax para alertar
#define DEF_DISTANCIA_CM  15      // obstaculo en la compuerta
