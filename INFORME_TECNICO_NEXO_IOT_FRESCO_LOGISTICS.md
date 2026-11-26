# UNIVERSIDAD AUTÓNOMA DEL ESTADO DE MÉXICO
## FACULTAD DE INGENIERÍA

---

### **INFORME TÉCNICO FINAL — PROTOTIPO NEXO-IoT**
# **FRESCO-IoT & FRESCO LOGISTICS: Sistema Integrado de Dos Nodos ESP32 para Conservación en Bodega, Despacho Verificado por NFC y Control Logístico de Flota de Reparto**

---

| **Datos Institucionales y del Equipo** | **Información** |
| :--- | :--- |
| **Universidad:** | Universidad Autónoma del Estado de México (UAEMex) |
| **Dependencia:** | Facultad de Ingeniería |
| **Unidad de Aprendizaje (Materia):** | Sistemas Embebidos |
| **Docente:** | Prof. Jaime García García |
| **Semestre y Grupo:** | 10° Semestre · Grupo 05 |
| **Integrantes del Equipo:** | • **Carlos Miguel Solano Montes de Oca**<br>• **Andrea Alejandra Hernández Morales** |
| **Lugar y Fecha:** | Toluca, Estado de México · Noviembre de 2026 |
| **Repositorio GitHub del Proyecto:** | https://github.com/csolanom001/NEXO-IoT-Fresco-Logistics |

---

## 1. Resumen y Planteamiento del Problema

### 1.1 Resumen Ejecutivo
El presente informe documenta el diseño, implementación y validación experimental del sistema **NEXO-IoT (`FRESCO-IoT + FRESCO Logistics`)**, una arquitectura embebida distribuida de **dos nodos basados en el microcontrolador ESP32** que automatiza de extremo a extremo la cadena de suministro de un centro de distribución agroalimentario y de comercio electrónico. El sistema integra:
1. **Nodo 1 — Patio Logístico, Acceso Vehicular y Andenes (`FRESCO Logistics`, ESP32 #1):** Controla el ingreso de camiones refrigerados mediante radiofrecuencia RFID (`13.56 MHz`), señalización por semáforo LED de tres estados (Verde, Amarillo y Rojo), pantalla `LCD 16x2 I2C`, barrera motorizada (`SG90`), detección ultrasónica de ocupación real en el **Andén de Carga `A-01`** (`HC-SR04 #1`) y apertura automática en el carril de **Salida a Ruta de Reparto** (`HC-SR04 #2`), respaldado por un servidor **FastAPI + SQLite**.
2. **Nodo 2 — Bodega Inteligente y Despacho Verificado (`FRESCO-IoT`, ESP32 #2):** Monitorea y regula autónomamente la temperatura y humedad de conservación (`DHT22`), controla un sistema de ventilación forzada mediante relevador con histéresis térmica, vigila la exposición lumínica (`LDR` en `ADC1`) y valida la salida física de cajas empacadas mediante etiquetas `NFC NTAG213` y detección ultrasónica de presencia (`HC-SR04`), sincronizado en tiempo real con **Google Firebase (Cloud Firestore + Realtime Database)** y una tienda en línea en **React 18**.

Ambos nodos convergen en un **Rastreador Logístico de 5 Etapas (estilo Amazon / Mercado Libre Fulfillment)** que actualiza automáticamente el estado de cada pedido desde que el cliente confirma su compra en la tienda web hasta que la caja sale de la bodega, se carga en el camión estacionado en el Andén `A-01` y abandona el centro de distribución rumbo al domicilio del cliente.

### 1.2 Planteamiento del Problema
En los centros de distribución de productos perecederos y comercio electrónico local existen **dos puntos ciegos críticos** que generan pérdidas económicas y retrasos operativos:
1. **Descontrol en el acceso vehicular y asignación de andenes de carga:** Los vehículos de reparto ingresan al patio de maniobras sin validación automatizada de identidad ni conocimiento previo de si existe un andén de carga libre. Asimismo, no existe un vínculo digital automático entre el camión que se estaciona en el andén y los pedidos que salen de la bodega.
2. **Merma por mala conservación y errores de despacho en bodega:** De acuerdo con la FAO (2019), cerca del $14\ \%$ de los alimentos perecederos se pierde entre la poscosecha y la distribución minorista debido a excursiones térmicas no detectadas. A ello se suman errores humanos en el despacho: cajas que salen incompletas, asignadas al pedido equivocado o sin registro auditable de salida.

**Pregunta de ingeniería:** *¿Cómo diseñar e integrar un sistema embebido de dos nodos ESP32 interconectados que garantice simultáneamente la conservación ambiental autónoma en bodega, la salida exclusiva de pedidos verificados por NFC y la coordinación automatizada con los camiones de reparto en los andenes de carga?*

---

## 2. Objetivos y Alcance

### 2.1 Objetivo General
Desarrollar e integrar un sistema IoT de dos nodos basados en el microcontrolador **ESP32 DevKit V1 (30 pines)** que identifique unidades de reparto y cajas de pedidos mediante **RFID/NFC (13.56 MHz)**, sense variables físicas y ambientales (**HC-SR04, DHT22, LDR**), ejecute reglas locales de doble condición sobre actuadores (**servomotores SG90, relevador de ventilación, semáforo LED, display LCD 16x2 I2C y buzzers**) y sincronice en tiempo real un flujo de distribución de 5 etapas entre **Firebase** y **FastAPI + SQLite**.

### 2.2 Objetivos Específicos
1. **Implementar el Nodo 1 (Patio Logístico y Andenes):** Controlar el acceso y salida de camiones de reparto validando credenciales RFID junto con la disponibilidad física del **Andén `A-01`** medida por ultrasonido ($\le 10\text{ cm}$), desplegando estados en un LCD 16x2 I2C y un módulo semáforo LED (Verde, Amarillo y Rojo).
2. **Implementar el Nodo 2 (Bodega Inteligente):** Vincular cada pedido empacado con una etiqueta NFC desde la plataforma web, abrir la compuerta de despacho únicamente cuando el sensor ultrasónico confirme la presencia física de la caja ($< 15\text{ cm}$) y las reglas de seguridad de Cloud Firestore aprueben el estado `"listo"`, y regular automáticamente la ventilación con histéresis de $1\ ^\circ\text{C}$.
3. **Unificar ambos nodos en una cadena logística de 5 etapas:** Sincronizar el backend FastAPI del Nodo 1 con la base de datos en tiempo real de Firebase del Nodo 2 para vincular automáticamente las cajas despachadas de bodega con el camión estacionado en el Andén `A-01` y transicionarlas a estado **"En Ruta al Cliente"** al detectar la salida del camión por el segundo sensor ultrasónico.

---

## 3. Marco Teórico Breve

1. **Identificación por Radiofrecuencia RFID/NFC a 13.56 MHz (ISO/IEC 14443A):** El lector **MFRC522** opera por acoplamiento inductivo en la banda ISM de $13.56\text{ MHz}$, energizando pasivamente tarjetas **MIFARE Classic** (UID de 4 bytes, empleadas para identificar camiones y operadores en el Nodo 1) y etiquetas adhesivas **NTAG213** (UID de 7 bytes, adheridas a las cajas de pedidos en el Nodo 2). La comunicación con el ESP32 se realiza mediante el bus síncrono **VSPI** (`SCK`, `MISO`, `MOSI`, `SS`).
2. **Telemetría Acústica Ultrasónica (`HC-SR04`):** Determina la distancia a un objeto emitiendo una ráfaga acústica de 8 ciclos a $40\text{ kHz}$ tras un pulso de disparo (`TRIG`) de $10\ \mu\text{s}$. Midiendo la anchura del pulso de retorno (`ECHO`) en microsegundos ($t_{\mu\text{s}}$) y considerando la velocidad del sonido en el aire ($v \approx 343\text{ m/s} = 0.0343\text{ cm/}\mu\text{s}$), la distancia se obtiene como:
   $$d\ (\text{cm}) = \frac{t_{\mu\text{s}} \times 0.0343}{2} \approx \frac{t_{\mu\text{s}}}{58}$$
3. **Sensado Ambiental Digital y Analógico (`DHT22` y `LDR`):** El sensor **DHT22 (AM2302)** integra un sensor capacitivo de humedad y un termistor calibrado, transmitiendo tramas digitales de 40 bits por un bus de un solo hilo (`One-Wire`). La fotorresistencia (**LDR**) forma un divisor resistivo con una resistencia fija de $10\text{ k}\Omega$ a tierra, cuya tensión analógica ($0\text{ a }3.3\text{ V}$) es cuantizada por el convertidor analógico-digital **ADC1 de 12 bits** del ESP32 ($0\text{ a }4095$).
4. **Arquitectura Híbrida REST / Cloud IoT:** La integración combina procesamiento en el borde (*Edge Computing* en los dos ESP32 para lazos de control críticos sin latencia) con sincronización bidireccional mediante peticiones **HTTP/HTTPS REST** en formato JSON hacia **FastAPI + SQLite** (red local de baja latencia) y **Google Firebase** (nube en tiempo real).

---

## 4. Diseño del Sistema

### 4.1 Arquitectura de Dos Nodos Interconectados

```mermaid
flowchart TD
    subgraph NODO2["🏭 NODO 2: BODEGA INTELIGENTE FRESCO-IoT (ESP32 #1)"]
        S_DHT["DHT22 Temp/Humedad (GPIO 4)"] --> ESP_BOD["ESP32 Bodega (Ciclo millis sin bloqueos)"]
        S_LDR["LDR Luz ADC1 (GPIO 34)"] --> ESP_BOD
        S_US_B["HC-SR04 Compuerta (GPIO 26/27)"] --> ESP_BOD
        S_NFC["RC522 NFC (VSPI: 5,18,19,23,22)"] --> ESP_BOD
        ESP_BOD --> A_SERVO_B["Servo SG90 Compuerta (GPIO 13)"]
        ESP_BOD --> A_RELE["Relé + Ventilador 5V (GPIO 33)"]
        ESP_BOD --> A_BUZ_B["Buzzer Activo (GPIO 25)"]
    end

    subgraph NUBE["☁️ NUBE GOOGLE FIREBASE"]
        FB_AUTH["Firebase Auth (Roles: admin / dispositivo)"]
        FB_FS["Cloud Firestore (Catálogo, Pedidos, Reglas R1)"]
        FB_RTDB["Realtime Database (Estado Bodega, Etiquetas NFC, Despachos)"]
    end

    subgraph NODO1["🚛 NODO 1: PATIO LOGÍSTICO Y ANDENES FRESCO LOGISTICS (ESP32 #2)"]
        S_RFID_A["RC522 RFID Flota (VSPI: 5,18,19,23,27)"] --> ESP_ACC["ESP32 Patio Logístico"]
        S_US_1["HC-SR04 #1 Andén A-01 (GPIO 32/35)"] --> ESP_ACC
        S_US_2["HC-SR04 #2 Salida Ruta (GPIO 33/34)"] --> ESP_ACC
        ESP_ACC --> A_SERVO_A["Servo SG90 Pluma (GPIO 15)"]
        ESP_ACC --> A_LCD["Display LCD 16x2 I2C (GPIO 26/25)"]
        ESP_ACC --> A_SEM["Semáforo LED R-Y-G (GPIO 12/14/13)"]
        ESP_ACC --> A_BUZ_A["Buzzer PWM LEDC (GPIO 2)"]
    end

    subgraph BACKEND["🖥️ SERVIDOR CENTRAL Y PANELES WEB"]
        WEB_TIENDA["Tienda y Panel Bodega (React + Vite :5173)"]
        FASTAPI["Servidor FastAPI + SQLite + Puente Firebase (:8085)"]
        WEB_LOG["Dashboard FRESCO Logistics & Gemelo Digital (:8085)"]
    end

    ESP_BOD <-->|"Wi-Fi HTTPS REST"| FB_RTDB
    ESP_BOD <-->|"Validación Despacho R1"| FB_FS
    WEB_TIENDA <-->|"SDK Tiempo Real"| FB_FS
    WEB_TIENDA <-->|"SDK Tiempo Real"| FB_RTDB
    FB_RTDB -->|"Sincronización en Vivo cada 3s"| FASTAPI
    ESP_ACC <-->|"Wi-Fi HTTP REST"| FASTAPI
    FASTAPI <--> WEB_LOG
```

### 4.2 Tablas de Conexiones (Pinout de Ambos Microcontroladores ESP32)

#### Tabla 4.1 — Pinout del Nodo 1: Patio Logístico, Caseta RFID y Andenes (`ESP32 #2`)
| Módulo / Periférico | Pin del Módulo | Pin ESP32 (GPIO) | Alimentación y Notas Técnicas |
| :--- | :--- | :--- | :--- |
| **Lector RFID RC522 (VSPI)** | `SDA(SS)` / `SCK` / `MOSI` / `MISO` / `RST` | `GPIO 5` / `18` / `23` / `19` / `27` | **3.3V estricto** (`3V3`) y `GND` directo; ganancia `RxGain_max` (48 dB) |
| **Sensor HC-SR04 #1 (Andén A-01)** | `TRIG` / `ECHO` | `GPIO 32` / `GPIO 35` | `5V` (`VIN`); ocupado cuando distancia $\le 10\text{ cm}$ |
| **Sensor HC-SR04 #2 (Salida Ruta)** | `TRIG` / `ECHO` | `GPIO 33` / `GPIO 34` | `5V` (`VIN`); apertura automática y despacho a ruta $\le 10\text{ cm}$ |
| **Servomotor SG90 (Pluma Caseta)** | Señal PWM | `GPIO 15` (`D15`) | Fuente externa `6V` (4xAA) con **tierra (`GND`) común** al ESP32 |
| **Display LCD 16x2 I2C (`0x27`)** | `SDA` / `SCL` | `GPIO 26` / `GPIO 25` | `5V` (`VIN`) y `GND`; con autodetección de inversión `26/25` |
| **Módulo Semáforo LED** | `Verde (G)` / `Amarillo (Y)` / `Rojo (R)` | `GPIO 13` / `14` / `12` | Resistencias SMD de $330\ \Omega$ (`331`) integradas en placa + `GND` |
| **Buzzer Pasivo** | Positivo (`+`) / Negativo (`-`) | `GPIO 2` (`D2`) | Síntesis de tonos PWM mediante periférico `LEDC` (`ledcWriteTone`) |

#### Tabla 4.2 — Pinout del Nodo 2: Bodega Inteligente y Compuerta NFC (`ESP32 #1`)
| Módulo / Periférico | Pin del Módulo | Pin ESP32 (GPIO) | Alimentación y Notas Técnicas |
| :--- | :--- | :--- | :--- |
| **Lector NFC RC522 (VSPI)** | `SDA(SS)` / `SCK` / `MOSI` / `MISO` / `RST` | `GPIO 5` / `18` / `23` / `19` / `22` | `3.3V` (fila V de placa de expansión); lee tags `NTAG213` de 7 bytes |
| **Sensor DHT22 (AM2302)** | `DATA` | `GPIO 4` (`D4`) | `3.3V` con resistencia pull-up de $10\text{ k}\Omega$; muestreo cada $2.5\text{ s}$ |
| **Fotorresistencia LDR** | Punto medio del divisor | `GPIO 34` (`ADC1_CH6`) | Divisor con resistencia de $10\text{ k}\Omega$ a `GND`; lectura de 12 bits |
| **Sensor HC-SR04 (Compuerta)** | `TRIG` / `ECHO` | `GPIO 26` / `GPIO 27` | `5V`; divisor resistivo $1\text{ k}\Omega / 2\text{ k}\Omega$ en `ECHO` ($3.33\text{ V}$) |
| **Servomotor SG90 (Compuerta)** | Señal PWM | `GPIO 13` (`D13`) | `5V` a $50\text{ Hz}$ (`500` a `2400` $\mu\text{s}$); $0^\circ$ cerrada / $90^\circ$ abierta |
| **Módulo Relé + Ventilador 5V** | `IN` / Contactos `COM` y `NO` | `GPIO 33` (`D33`) | Lógica activa en bajo (`LOW`); acciona ventilador Delta `5V 0.25A` |
| **Buzzer Activo** | Positivo (`+`) | `GPIO 25` (`D25`) | `3.3V`; modulación no bloqueante por máquina de estados con `millis()` |

### 4.3 Reglas Automatizadas de Decisión Local y en la Nube

| Nodo | Código | Condición de Disparo (Doble Condición / Umbral) | Acción Ejecutada en Hardware y Software |
| :--- | :--- | :--- | :--- |
| **Nodo 1 (Acceso)** | **A1 Ingreso** | UID RFID válido (`ACTIVA`) **Y** Andén `A-01` libre ($d_1 > 10\text{ cm}$) | Enciende **LED Verde**, LCD muestra `"Bienvenido. / Adelante"`, tono bitonal ($1400/1800\text{ Hz}$), abre pluma a $90^\circ$ por $3\text{ s}$, cierra con **LED Amarillo** (`"Hasta luego."`) y registra entrada en SQLite. |
| **Nodo 1 (Acceso)** | **A2 Rechazo** | UID RFID no registrado o credencial `BLOQUEADA` | Enciende **LED Rojo**, LCD muestra `"Acceso Denegado / No autorizado"`, tono grave ($400\text{ Hz}$), mantiene pluma cerrada ($0^\circ$) y registra intento en bitácora. |
| **Nodo 1 (Acceso)** | **A3 Ocupado** | UID RFID válido **PERO** Andén `A-01` ocupado ($d_1 \le 10\text{ cm}$) | Enciende **LED Amarillo** de espera, LCD muestra `"Lugar Ocupado / Espere por favor"`, tono de advertencia ($500\text{ Hz}$), bloquea apertura y registra evento. |
| **Nodo 1 (Acceso)** | **A4 Salida Ruta** | Camión detectado en Sensor de Salida ($d_2 \le 10\text{ cm}$) | Enciende **LED Verde**, LCD muestra `"Buen viaje. / Hasta luego"`, abre pluma a $90^\circ$, espera cruce seguro del camión y **promueve los pedidos FRESCO cargados a Etapa 5 (`En Ruta al Cliente`)**. |
| **Nodo 2 (Bodega)** | **R1 Despacho** | Caja presente frente a compuerta ($d < 15\text{ cm}$) **Y** etiqueta NFC asignada a pedido en estado `"listo"` en Firestore | Valida transición atómica en Firestore (`"listo"` $\rightarrow$ `"despachado"`), emite 1 pitido largo, abre compuerta a $90^\circ$ y transfiere el pedido al **Andén `A-01` del Nodo 1**. |
| **Nodo 2 (Bodega)** | **R2 Cierre Seguro** | Compuerta abierta y obstáculo a menos de $15\text{ cm}$ | Bloquea el cierre del servomotor hasta cumplir $5\text{ s}$ mínimos y $1.5\text{ s}$ continuos libres de obstáculo. |
| **Nodo 2 (Bodega)** | **R3 Conservación** | Temperatura $T \ge T_{\max}$ ($26\ ^\circ\text{C}$) con histéresis $\Delta T = 1\ ^\circ\text{C}$ | Enciende el ventilador al alcanzar $T_{\max}$ y lo apaga al descender a $T_{\max} - 1\ ^\circ\text{C}$. Si $T \ge T_{\max} + 3\ ^\circ\text{C}$, emite 4 pitidos y publica alerta crítica en Firebase. |
| **Nodo 2 (Bodega)** | **R4 Luz** | Iluminación $\text{LDR} \ge 70\ \%$ continua por más de $30\text{ s}$ | Emite 2 pitidos y genera alerta `"Bodega expuesta a luz por tiempo prolongado"` en Firebase. |

---

## 5. Implementación de Software

1. **Firmware Embebido Cooperativo (`fresco_iot.ino` y `pluma_wifi.ino`):**
   - En el **Nodo 2 (Bodega)** se implementó una arquitectura reactiva basada en `millis()` libre de `delay()`, permitiendo muestrear el `HC-SR04` cada $100\text{ ms}$, la `LDR` cada $500\text{ ms}$ y el `DHT22` cada $2500\text{ ms}$ sin interrumpir la modulación del buzzer ni el cierre seguro de la compuerta. Incluye antirrebote de lectura NFC de $3000\text{ ms}$ (`T_ANTIREBOTE_NFC`) y histéresis térmica para evitar conmutaciones erráticas (*chattering*) del relevador.
   - En el **Nodo 1 (Patio Logístico)** se implementó una rutina de rearmado activo de radiofrecuencia (`rearmarLectorRFID()`) con ganancia máxima de antena (`RxGain_max = 48 dB`), autodetección de polaridad del bus I2C en los pines `GPIO 26` y `GPIO 25`, caché local de UIDs en memoria Flash para operación resiliente fuera de línea y selección automática de subred IP (`obtenerUrlServidor()`).
2. **Puente de Sincronización en Tiempo Real (`plataforma_web/app.py`):**
   - El servidor **FastAPI** ejecuta un hilo demoníaco (`_hilo_sincronizacion_fresco`) que se autentica mediante **Google Identity Toolkit REST** y sincroniza cada $3\text{ s}$ los nodos `/dispositivos/fresco-01/estado`, `/etiquetas`, `/despachos` y `/alertas` de **Firebase Realtime Database** con la base de datos relacional **SQLite** (`estacionamiento.db`, compuesta por 6 tablas normalizadas: `usuarios`, `vehiculos`, `credenciales_rfid`, `cajones`, `estado_hardware` y `bitacora_accesos`).
3. **Demostración Multi-Computadora en Tiempo Real (`Checkout.jsx` y `Admin.jsx`):**
   - La aplicación web de la tienda (`React 18 + Vite`) se expone en red local (`0.0.0.0:5173`) y mediante túnel HTTPS público (`localhost.run`). Al confirmar un pedido desde cualquier computadora externa, el módulo de checkout replica la orden tanto en **Cloud Firestore** como en **Realtime Database**, notificándola instantáneamente con alerta sonora en el servidor central y en el rastreador logístico.

---

## 6. Pruebas y Resultados

### Tabla 6.1 — Matriz de Pruebas de Integración de Ambos Nodos (NEXO-IoT)
| ID | Caso de Prueba | Entrada / Estímulo Físico | Resultado Esperado | Resultado Obtenido | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P01** | Compra desde 2.ª Computadora | Cliente externo se registra en URL de la tienda y confirma pedido | Se genera folio secuencial (`#00000006`) y aparece en vivo en `Admin -> Pedidos` y en `FRESCO Logistics` (Etapa 1) | Pedido recibido en $< 1\text{ s}$ con alerta sonora y visible en ambos paneles | **Aprobada** |
| **P02** | Asignación de Etiqueta NFC (Nodo 2) | Clic en *Asignar etiqueta* y acercar tag NFC al RC522 de Bodega | El lector entra en `modo asignacion`, captura el UID sin abrir compuerta y pasa el pedido a Etapa 2 (`Listo`) | UID capturado en vivo; pedido vinculado y compuerta retenida en $0^\circ$ | **Aprobada** |
| **P03** | Despacho Verificado en Bodega (Regla R1) | Caja a $< 15\text{ cm}$ del HC-SR04 de Bodega + etiqueta NFC del pedido | Firestore valida estado `"listo"`, abre compuerta a $90^\circ$ y transfiere el pedido a Etapa 3 (`En Andén`) | Compuerta abierta en $2.1\text{ s}$; pedido transferido a `FRESCO Logistics` | **Aprobada** |
| **P04** | Control Térmico con Histéresis (Regla R3) | Temperatura del DHT22 supera umbral configurado ($T \ge T_{\max}$) | El relevador enciende el ventilador de 5V y lo apaga al bajar $1\ ^\circ\text{C}$; genera alerta si supera $+3\ ^\circ\text{C}$ | Conmutación exacta del relé en `GPIO 33` y gráfica actualizada en vivo | **Aprobada** |
| **P05** | Ingreso de Camión por RFID (Regla A1) | Presentar llavero RFID `6C D3 F5 37` en Nodo 1 con Andén `A-01` libre | Semáforo enciende **Verde (`D13`)**, LCD muestra `"Bienvenido."`, pluma abre a $90^\circ$ (`D15`) y cierra con **Amarillo (`D14`)** | Ciclo completo ejecutado y sincronizado en el Gemelo Digital cada $1\text{ s}$ | **Aprobada** |
| **P06** | Bloqueo por Andén Ocupado (Regla A3) | Camión en Andén `A-01` ($\le 10\text{ cm}$) + nuevo intento de ingreso RFID | Semáforo enciende **Amarillo (`D14`)**, LCD muestra `"Lugar Ocupado"`, pluma permanece cerrada ($0^\circ$) | Paso bloqueado correctamente; pedidos en espera pasan a Etapa 4 (`Cargado en Camión`) | **Aprobada** |
| **P07** | Salida Automática a Ruta (Regla A4) | Camión cruza el Sensor Ultrasónico #2 de Salida (`GPIO 33/34` $\le 10\text{ cm}$) | Pluma abre automáticamente a $90^\circ$, LCD muestra `"Buen viaje."` y los pedidos avanzan a **Etapa 5 (`En Ruta al Cliente`)** | Apertura inmediata; barras de progreso completadas al 100 % con placas del camión | **Aprobada** |

---

## 7. Presupuesto y Viabilidad Económica (MXN)

| # | Componente / Material | Cantidad | Costo Unitario (MXN) | Subtotal (MXN) |
| :-: | :--- | :-: | ---: | ---: |
| 1 | Microcontrolador DOIT ESP32 DevKit V1 (30 pines, Wi-Fi + Bluetooth) | 2 pzas | $140.00 | $280.00 |
| 2 | Placa de expansión para ESP32 de 30 pines + 2 Protoboards de 830 puntos | 1 lote | $195.00 | $195.00 |
| 3 | Módulo Lector RFID/NFC MFRC522 (13.56 MHz) + Tarjetas MIFARE y Tags NTAG213 | 2 kits | $105.00 | $210.00 |
| 4 | Sensor de distancia ultrasónico HC-SR04 (Bodega, Andén A-01 y Salida Ruta) | 3 pzas | $45.00 | $135.00 |
| 5 | Micro Servomotor SG90 (Compuerta de Bodega y Pluma Vehicular) | 2 pzas | $55.00 | $110.00 |
| 6 | Pantalla Display LCD 16x2 HD44780 con interfaz I2C PCF8574 (`0x27`) | 1 pza | $95.00 | $95.00 |
| 7 | Sensor digital de temperatura y humedad DHT22 (AM2302) | 1 pza | $115.00 | $115.00 |
| 8 | Fotorresistencia LDR de 5 mm + paquete de resistencias ($1\text{ k}\Omega, 2\text{ k}\Omega, 10\text{ k}\Omega$) | 1 lote | $15.00 | $15.00 |
| 9 | Módulo Relevador de 1 canal 5V (`JQC3F-05VDC-C`) + Ventilador DC 5V $40\times40\text{ mm}$ | 1 kit | $125.00 | $125.00 |
| 10 | Módulo Semáforo LED (Rojo-Amarillo-Verde con resistencias SMD $330\ \Omega$) | 1 pza | $45.00 | $45.00 |
| 11 | Buzzer activo (Nodo 2) + Buzzer pasivo PWM (Nodo 1) | 2 pzas | $25.00 | $50.00 |
| 12 | Portapilas 4xAA con baterías, cargador USB 5V 2A, jumpers Dupont y maquetas | 1 lote | $110.00 | $110.00 |
| — | **COSTO TOTAL DEL PROTOTIPO INTEGRADO (2 NODOS ESP32)** | — | — | **$1,485.00 MXN** |

**Análisis de Viabilidad y Retorno de Inversión (ROI):** Mientras que un sistema comercial de control de andenes y monitoreo de cadena de frío basado en PLCs industriales y lectores UHF supera los $\$35,000.00\text{ MXN}$ por andén, la arquitectura **NEXO-IoT (`FRESCO-IoT + FRESCO Logistics`)** logra la misma trazabilidad digital verificada en la nube con una inversión de **$\$1,485.00\text{ MXN}$** (reducción de costo superior al $95\ \%$), utilizando servicios en la nube bajo el plan gratuito (*Firebase Spark* y software libre *FastAPI / SQLite*).

---

## 8. Conclusiones y Trabajo Futuro: Escalabilidad hacia un Ecosistema Logístico tipo Amazon / Mercado Libre Fulfillment

### 8.1 Conclusiones
1. Se demostró experimentalmente la integración funcional de **dos sistemas embebidos independientes basados en ESP32** que resuelven de forma coordinada los dos puntos ciegos de un centro de distribución: la conservación y despacho verificado de pedidos en bodega (Nodo 2) y el control de acceso vehicular, ocupación de andenes y salida a ruta de la flota de reparto (Nodo 1).
2. La delegación de la validación crítica de despacho a las reglas de seguridad en la nube (**Cloud Firestore**) combinada con lazos de control locales no bloqueantes en los microcontroladores (cierre seguro anti-aplastamiento, histéresis térmica y caché local de credenciales RFID) garantiza que el sistema sea simultáneamente **seguro ante manipulaciones** y **resiliente ante caídas temporales de red**.

### 8.2 Trabajo Futuro y Hoja de Ruta hacia una Plataforma de Paquetería y Fulfillment (Modelo Amazon / Mercado Libre)

El diseño modular de **NEXO-IoT** permite escalar el prototipo actual de 5 etapas hacia un **Centro de Cumplimiento Automatizado (*Fulfillment Center*) y Red de Paquetería de Última Milla** similar a **Amazon Logistics** o **Mercado Envíos Full**, incorporando **6 nuevas capas de hardware embebido y etapas de proceso**:

#### Etapa Futura 1: Banda Transportadora Automatizada y Verificación Gravimétrica de Empaque (`HX711` + `NEMA 17`)
- **Componentes a integrar:** Celdas de carga de aluminio de $20\text{ kg}$ acopladas a un convertidor analógico-digital de 24 bits **`HX711`**, sensores infrarrojos de barrera **`E18-D80NK`** y una banda transportadora accionada por motores a pasos **`NEMA 17`** con controladores **`A4988` / `TMC2209`**.
- **Nuevo paso en el proceso:** Antes de que el operador pueda asignar la etiqueta NFC a la caja empacada, la báscula embebida mide el peso real de la caja y lo compara contra la suma del peso teórico de los productos registrados en Firestore (tolerancia $\pm 3\ \%$). Si falta un artículo o hay exceso de peso, la banda desvía automáticamente la caja al carril de auditoría; si el peso es exacto, la banda transporta la caja directamente hacia la compuerta de salida.

#### Etapa Futura 2: Clasificación Automática Multi-Andén por Destino (*Automated Sorter*)
- **Componentes a integrar:** Arreglo de lectores NFC de medio alcance (**`PN532` / UHF `R200`**) sobre la línea de salida y brazos desviadores neumáticos o servomotores de alto torque (**`MG996R` / `DS3218` de $20\text{ kg}\cdot\text{cm}$**).
- **Nuevo paso en el proceso:** Al cruzar la compuerta de la bodega, un clasificador lee el código postal del pedido asociado a la etiqueta NFC y desvía mecánicamente la caja hacia el riel correspondiente a la ruta del camión: **Andén `A-01` (Ruta Centro)**, **Andén `A-02` (Ruta Norte)** o **Andén `A-03` (Envíos Express)**, iluminando una torreta guía (*Pick-to-Light* con tiras **LED direccionables `WS2812B`**) para indicar al estibador exactamente en qué camión cargar el paquete.

#### Etapa Futura 3: Visión Artificial en Caseta y Andenes (`ESP32-CAM` + Reconocimiento de Placas OCR)
- **Componentes a integrar:** Módulo **`ESP32-CAM` con sensor `OV2640` (2 MP)** e iluminación auxiliar LED en la caseta del patio de maniobras y en cada andén.
- **Nuevo paso en el proceso:** Cuando un camión de reparto llega a la caseta, el sistema aplica **autenticación de doble factor vehicular**: el lector `RC522` lee el gafete RFID del operador mientras la `ESP32-CAM` captura una fotografía del frontal del camión y ejecuta **Reconocimiento Automático de Matrículas (`ANPR / OCR`)** en el servidor FastAPI. La pluma solo se levanta si el UID RFID del chofer y la placa física leída por cámara corresponden a la misma unidad autorizada, guardando la evidencia fotográfica en la bitácora.

#### Etapa Futura 4: Nodo Móvil Embarcado en Camión — Rastreo GPS en Vivo y Telemetría Celular de Cadena de Frío (`NEO-6M` + `SIM7000G LTE-M`)
- **Componentes a integrar (Tercer Nodo ESP32 dentro de cada Camión):** Microcontrolador **ESP32-S3**, receptor satelital **GPS `u-blox NEO-6M`**, módem celular IoT **`SIM7000G` (LTE-M / NB-IoT)**, sonda de temperatura impermeable **`DS18B20`** dentro de la caja refrigerada, acelerómetro inercial **`MPU6050`** y batería de respaldo **`LiPo 18650` con cargador `TP4056`**.
- **Nuevo paso en el proceso:** Una vez que el camión cruza el Sensor Ultrasónico #2 de Salida (**Etapa 5: En Ruta**), el nodo embarcado en el camión transmite cada 15 segundos vía red celular sus **coordenadas GPS en tiempo real**, la **temperatura interna de la caja refrigerada** y posibles impactos o frenados bruscos (`MPU6050`). El cliente final puede ver en un mapa interactivo de la aplicación web exactamente por qué calle viene su camión de reparto y a qué temperatura vienen sus alimentos.

#### Etapa Futura 5: Comunicación Directa N2N por `ESP-NOW` y Resiliencia Industrial (`FreeRTOS` + `NVS Flash`)
- **Mejora de arquitectura embebida:** Incorporar el protocolo inalámbrico directo **`ESP-NOW`** de Espressif entre el **ESP32 de Bodega** y el **ESP32 de Andenes** (alcance de hasta $200\text{ m}$ en línea de vista sin depender del router Wi-Fi). Si el acceso a Internet falla en toda la planta, el Nodo Bodega notifica directamente por `ESP-NOW` al Nodo Andenes qué etiquetas NFC acaban de salir, almacenando las transacciones con estampa de tiempo (`RTC DS3231`) en la partición no volátil **`NVS / LittleFS`** para sincronizarlas automáticamente con Firebase al restablecerse la red.

#### Etapa Futura 6: Confirmación de Entrega de Última Milla (*Proof of Delivery* NFC/OTP) y Casilleros Inteligentes (*FRESCO Smart Lockers*)
- **Componentes a integrar:** Cuarto nodo IoT consistente en una estación de **Casilleros Inteligentes Refrigerados (*Smart Lockers*)** controlada por un ESP32 con pantalla táctil **`Nextion / TFT ILI9341`**, lector **NFC/QR** y **cerraduras electromagnéticas solenoides de $12\text{ V}$** accionadas por arreglo de relevadores.
- **Nuevo paso en el proceso (Etapa 6 — Entregado y Liberación Automática):**
  1. **Entrega en Domicilio:** Cuando el repartidor llega a la casa del cliente, escanea la etiqueta NFC de la caja con su celular (App Operador PWA) e ingresa el código **OTP de 4 dígitos** del cliente. Esto marca el pedido como **`Entregado`** en Firestore y libera la etiqueta NFC al instante.
  2. **Entrega en Smart Locker:** Si el cliente eligió recolección en casillero, el repartidor acerca la etiqueta NFC de la caja al lector del *Smart Locker*, el cual abre automáticamente un compartimento refrigerado disponible. El cliente recibe un código QR/PIN en su celular y, al escanearlo en el casillero, la chapa solenoide se abre para que retire su pedido fresco las 24 horas del día.

---

## 9. Referencias Bibliográficas

1. Aosong Electronics. (2023). *Digital-output relative humidity & temperature sensor/module DHT22 (AM2302) Datasheet*. SparkFun Electronics.
2. ElecFreaks. (2022). *Ultrasonic Ranging Module HC-SR04 Technical Specification*.
3. Espressif Systems. (2024). *ESP32 Series Datasheet & Technical Reference Manual (v5.1)*. https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf
4. Espressif Systems. (2026). *Arduino Core for ESP32 Documentation (Release v3.x)*. https://docs.espressif.com/projects/arduino-esp32/en/latest/
5. Food and Agriculture Organization of the United Nations [FAO]. (2019). *The State of Food and Agriculture 2019: Moving forward on food loss and waste reduction*. Rome, Italy.
6. Google. (2026). *Firebase Realtime Database & Cloud Firestore REST API Reference*. https://firebase.google.com/docs/reference/rest
7. Kader, A. A. (2002). *Postharvest Technology of Horticultural Crops* (3rd ed.). University of California, Agriculture and Natural Resources, Publication 3311.
8. NXP Semiconductors. (2015). *NTAG213/215/216: NFC Forum Type 2 Tag compliant IC with 144/504/888 bytes user memory (Rev. 3.2)*.
9. NXP Semiconductors. (2016). *MFRC522: Standard performance MIFARE and NTAG frontend (Rev. 3.9)*.
10. Tiangolo, S. (2026). *FastAPI Framework: High performance, easy to learn, fast to code, ready for production*. https://fastapi.tiangolo.com/
