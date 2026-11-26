# 🥬🚚 NEXO-IoT: FRESCO-IoT & FRESCO Logistics — Sistema Integrado de Dos Nodos ESP32 para Bodega Inteligente, Despacho NFC y Control de Flota de Reparto

**Universidad Autónoma del Estado de México (UAEMex) · Facultad de Ingeniería**  
**Materia:** Sistemas Embebidos (10° Semestre · Grupo 05)  
**Docente:** Prof. Jaime García García  
**Integrantes:**  
- **Carlos Miguel Solano Montes de Oca**  
- **Andrea Alejandra Hernández Morales**

---

## 📌 Descripción General del Proyecto

**NEXO-IoT (`FRESCO-IoT + FRESCO Logistics`)** es un ecosistema embebido distribuido de **dos nodos basados en microcontroladores ESP32 (30 pines)** que resuelve de forma coordinada los dos puntos ciegos de un centro de distribución agroalimentario y de comercio electrónico:
1. **Nodo 1 — Patio Logístico, Caseta RFID y Andenes de Carga (`FRESCO Logistics`, ESP32 #1):** Controla el acceso de camiones refrigerados mediante tarjetas/llaveros **RFID RC522 (`13.56 MHz`)**, **Módulo Semáforo LED de 3 colores (Verde, Amarillo y Rojo)**, **Display LCD 16x2 I2C (`0x27`)**, **Servomotor SG90 (`GPIO 15`)**, detección ultrasónica de ocupación real en el **Andén `A-01`** (`HC-SR04 #1`) y apertura automática en el carril de **Salida a Ruta de Reparto** (`HC-SR04 #2`), respaldado por **FastAPI + SQLite**.
2. **Nodo 2 — Bodega Inteligente y Despacho Verificado (`FRESCO-IoT`, ESP32 #2):** Monitorea y regula la temperatura y humedad de conservación (`DHT22`), acciona automáticamente un **ventilador de 5V mediante relevador con histéresis de $1\ ^\circ\text{C}$**, vigila la exposición a la luz (`LDR` en `ADC1`) y solo abre su compuerta (`SG90`) cuando el sensor ultrasónico detecta una caja ($< 15\text{ cm}$) cuya etiqueta **`NFC NTAG213`** pertenece a un pedido validado en estado `"listo"` por **Google Firebase (Cloud Firestore + Realtime Database)** y su tienda en línea en **React 18 + Vite**.

Ambos sistemas convergen en un **Rastreador Fulfillment de 5 Etapas (estilo Amazon / Mercado Libre)**:
> **1. Pedido en Tienda FRESCO** $\rightarrow$ **2. Empaque y Etiquetado NFC en Bodega** $\rightarrow$ **3. Salida por Compuerta de Bodega (ESP32 #1)** $\rightarrow$ **4. Carga en Camión en Andén A-01 (ESP32 #2)** $\rightarrow$ **5. 🚀 En Ruta de Entrega al Cliente (Salida por Sensor Ultrasónico #2)**

---

## 🔌 Mapa de Pines de Ambos Microcontroladores (2x ESP32 de 30 Pines)

### 🚛 Nodo 1: Patio Logístico, Caseta RFID y Andenes (`pluma_wifi/pluma_wifi.ino`)
| Periférico | Pin del Módulo | Pin ESP32 (GPIO) | Alimentación y Función |
| :--- | :--- | :--- | :--- |
| **RFID RC522 (VSPI)** | `SDA` / `SCK` / `MOSI` / `MISO` / `RST` | `GPIO 5` / `18` / `23` / `19` / `27` | **3.3V exclusivo** · Identificación de camiones |
| **HC-SR04 #1 (Andén A-01)** | `TRIG` / `ECHO` | `GPIO 32` / `GPIO 35` | `5V` (`VIN`) · Camión acoplado cuando $\le 10\text{ cm}$ |
| **HC-SR04 #2 (Salida Ruta)** | `TRIG` / `ECHO` | `GPIO 33` / `GPIO 34` | `5V` (`VIN`) · Abre pluma y despacha camión a ruta |
| **Servomotor SG90 (Pluma)** | Señal PWM | `GPIO 15` (`D15`) | Fuente `6V` (4xAA) con `GND` común al ESP32 |
| **Display LCD 16x2 I2C** | `SDA` / `SCL` (`0x27`) | `GPIO 26` / `GPIO 25` | `5V` (`VIN`) y `GND` · Mensajes en caseta |
| **Módulo Semáforo LED** | `Verde (G)` / `Amarillo (Y)` / `Rojo (R)` | `GPIO 13` / `14` / `12` | Resistencias SMD $330\ \Omega$ integradas + `GND` |
| **Buzzer Pasivo** | Señal PWM (`LEDC`) | `GPIO 2` (`D2`) | Tonos audibles de confirmación y rechazo |

### 🏭 Nodo 2: Bodega Inteligente y Compuerta NFC (`Proyecto_Fresco_Iot/.../fresco_iot.ino`)
| Periférico | Pin del Módulo | Pin ESP32 (GPIO) | Alimentación y Función |
| :--- | :--- | :--- | :--- |
| **Lector NFC RC522 (VSPI)** | `SDA` / `SCK` / `MOSI` / `MISO` / `RST` | `GPIO 5` / `18` / `23` / `19` / `22` | `3.3V` · Asignación y validación de tags `NTAG213` |
| **Sensor DHT22 (AM2302)** | `DATA` | `GPIO 4` (`D4`) | `3.3V` (pull-up $10\text{ k}\Omega$) · Temperatura y humedad |
| **Fotorresistencia LDR** | Divisor con $10\text{ k}\Omega$ a `GND` | `GPIO 34` (`ADC1`) | `3.3V` · Alerta por exposición a la luz ($> 30\text{ s}$) |
| **HC-SR04 (Compuerta)** | `TRIG` / `ECHO` (divisor $1\text{k}/2\text{k}$) | `GPIO 26` / `GPIO 27` | `5V` · Presencia de caja ($< 15\text{ cm}$) y cierre seguro |
| **Servomotor SG90** | Señal PWM | `GPIO 13` (`D13`) | `5V` · Apertura y cierre de compuerta de bodega |
| **Relé 1 Canal + Ventilador** | `IN` (activo en `LOW`) | `GPIO 33` (`D33`) | `5V` · Ventilación automática con histéresis de $1\ ^\circ\text{C}$ |
| **Buzzer Activo** | Positivo (`+`) | `GPIO 25` (`D25`) | `3.3V` · Avisos sonoros no bloqueantes |

---

## 🚀 Ejecución Rápida y Demostración Multi-Computadora

1. **Iniciar todo el ecosistema (Ambos servidores web a la vez):**
   Haz doble clic en **`iniciar_ecosistema_fresco.bat`**.
   - **En la computadora principal (Servidor Central):**
     - **Tienda en Línea y Panel de Bodega FRESCO:** `http://localhost:5173`
     - **Centro Logístico, Andenes y Gemelo Digital (`FRESCO Logistics`):** `http://localhost:8085`
   - **Para entrar desde una 2.ª Computadora o Celular (Cliente haciendo pedido en vivo):**
     - **Por Red Local / Mismo Hotspot:** Abre la URL que imprime la consola de `iniciar_ecosistema_fresco.bat` (`http://<IP_DE_LA_LAPTOP>:5173`).
     - **Por URL Pública HTTPS en Internet (cualquier red):** Ejecuta **`abrir_url_publica_tienda.bat`** y abre el enlace `https://xxxx.lhr.life` que aparece en pantalla.

2. **Documentación Técnica Completa (9 Secciones Oficiales + Escalabilidad Amazon / Mercado Libre):**
   - Consulta el informe completo en **[INFORME_TECNICO_NEXO_IOT_FRESCO_LOGISTICS.md](INFORME_TECNICO_NEXO_IOT_FRESCO_LOGISTICS.md)**.
