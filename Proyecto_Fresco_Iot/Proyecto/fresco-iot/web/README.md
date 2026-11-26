# FRESCO-IoT — Aplicacion web

Tienda en linea de verduleria con bodega IoT. Derivada de FreshMart y reducida a lo
que necesita el proyecto: catalogo, carrito, checkout, perfil, panel de productos y
panel de pedidos. El firmware del ESP32 vive en `../firmware/fresco_iot`.

## Stack

| Capa | Tecnologia |
|------|-----------|
| Frontend | React 18 + Vite 5 |
| Tienda (catalogo, pedidos, usuarios) | Cloud Firestore |
| Bodega IoT (ESP32, etiquetas NFC, telemetria) | Realtime Database |
| Autenticacion | Firebase Auth (correo, Google, telefono) |
| Hosting | Firebase Hosting |

## Puesta en marcha (una sola vez, la hace un integrante)

1. Crear el proyecto en https://console.firebase.google.com con el ID `fresco-iot`
   (si el ID esta tomado, usar otro y cambiarlo en `.firebaserc` y `.env.local`).
   Plan Spark (gratis). Analytics: no es necesario.
2. **Authentication** > Comenzar > habilitar **Correo/contrasena**. Google y Telefono
   son opcionales.
3. **Firestore Database** > Crear base de datos > modo produccion > region
   `northamerica-south1` (Mexico) o `us-central1`.
4. **Realtime Database** > Crear base de datos > modo bloqueado > `us-central1`.
5. Configuracion del proyecto > General > Tus apps > **Agregar app web**.
   Copiar los valores a `.env.local` (partir de `.env.example`), incluida la URL de RTDB.
6. Instalar la CLI y publicar reglas:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules,database
   ```
7. Instalar y arrancar:
   ```bash
   npm install
   npm run dev
   ```

## Roles

| Cuenta | Firestore `users/{uid}.role` | Realtime Database `roles/{uid}` |
|--------|------------------------------|---------------------------------|
| Persona del equipo | `"admin"` | `"admin"` |
| ESP32 | `"dispositivo"` (documento creado a mano) | `"dispositivo"` |

Ambos se escriben a mano en la consola; las reglas impiden que una cuenta se asigne
rol a si misma. La cuenta del ESP32 se crea en Authentication > Agregar usuario, y su
documento `users/{uid}` se crea a mano en Firestore con un solo campo `role`.

## Flujo de despacho

1. Admin: Pedidos > pedido "Pendiente" > **Preparando** y marca los productos colocados.
2. Con la caja empacada: **Asignar etiqueta** y acercarla al lector. El lector queda
   en modo asignacion (no abre la compuerta) y el pedido pasa a **Listo**.
3. En la compuerta: el HC-SR04 detecta la caja (pitido corto) y se acerca la etiqueta.
   El ESP32 pasa el pedido a **Despachado** directo en Firestore y abre el servo.
   Etiqueta sin asignar, ya despachada o pedido que no esta listo: rechazo con buzzer.
4. Admin: **Entregado**. La etiqueta queda libre para otra caja.

Respaldo para pruebas sin hardware: UID manual en el modal y boton "Despacho manual".

## Storage (opcional)

Subir imagenes de productos usa Cloud Storage, que en proyectos nuevos exige plan
Blaze. Sin el, el panel funciona igual pegando la URL de la imagen.

## Que se retiro respecto a FreshMart y por que

| Modulo | Motivo |
|--------|--------|
| EmailJS, CallMeBot (WhatsApp) | Credenciales y telefonos del negocio real |
| Importar Excel, pedido por foto (Gemini/Groq) | Fuera del alcance del proyecto |
| Catalogo de clientes, constancias fiscales | Datos del negocio real |
| Impresion de tickets y notas, reportes, precios masivos | Fuera del alcance |
| App Check | El ESP32 no puede resolver reCAPTCHA |
| Descuento de stock en checkout | Nunca funcionaba para clientes (reglas). El stock real lo da el inventario NFC |

## Scripts

| Comando | Uso |
|---------|-----|
| `npm run dev` | Servidor local |
| `npm run build` | Build de produccion en `dist/` |
| `npm run lint` | ESLint |
| `npm test` | Pruebas (Vitest) |
| `firebase deploy` | Publica hosting y reglas |
