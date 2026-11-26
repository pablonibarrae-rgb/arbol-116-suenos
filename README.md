# 🎄 El Árbol de los 116 Sueños

Aplicación web para gestionar una campaña solidaria de Navidad: 116 esferas en un árbol ilustrado, cada una es un niño que se puede apadrinar. Funciona en celulares, tablets y computadores, solo con un enlace (sin instalar nada).

## Qué incluye

**Página pública** (`/`)
- Paisaje nocturno estilo acuarela con nieve, casitas iluminadas y un gran árbol con 116 esferas numeradas (ilustración original).
- Colores por estado: 🔴 disponible · 🟡 pendiente de confirmación · 🟢 apadrinado · ✨ dorado: regalo recibido.
- Zoom (pellizcar, botones + / −, Ctrl + rueda), buscador por número y filtro "Solo disponibles".
- Ficha del niño (nombre de pila o seudónimo, edad, regalo deseado, gustos, talla, información autorizada).
- Formulario de inscripción abierto, sin cuentas ni login: nombre, teléfono/WhatsApp, correo, regalo, observaciones, compromiso de entrega y consentimiento de datos.
- Bloqueo en el servidor: si dos personas eligen la misma esfera al mismo tiempo, solo una queda inscrita (la otra recibe un aviso para elegir otra).
- Confirmación con destellos, código de inscripción, fecha y lugar de entrega, contacto, comprobante PDF descargable y envío por correo (si se configura).
- Contador en tiempo real y guirnalda de luces que se enciende con cada apadrinamiento. Con los 116 apadrinados, el árbol se ilumina entero y aparece el mensaje final.
- Compartir por WhatsApp, enlace para Instagram y código QR descargable.

**Panel de administración** (`/admin`, protegido con usuario y contraseña)
- Resumen con indicadores, inscripciones por confirmar y regalos pendientes de recepción.
- **Cada inscripción nueva llega al administrador**: aparece al instante en el panel (con aviso en pantalla y notificación del navegador) y, si se configura el correo, llega un email con los datos del padrino o madrina.
- Confirmar inscripciones, registrar recepción de regalos, cancelar y liberar esferas (con historial y notas internas).
- Editar las 116 fichas, buscar por número, edad o estado.
- Importar fichas desde Excel (.xlsx) o CSV con vista previa; plantilla descargable.
- Exportar todo a Excel (resumen, niños con su padrino, historial de inscripciones).
- Configurar nombre y logo de la organización, fecha y lugar de entrega, contacto, enlace público, abrir/cerrar inscripciones.
- Cambiar contraseña y agregar otros administradores.

Los datos de padrinos y madrinas **nunca** se envían a la página pública; solo los ven los administradores.

---

## Publicarla en internet (gratis, ~15 minutos)

Se recomienda **Render** (servidor) + **Neon** (base de datos PostgreSQL permanente). Ambos tienen plan gratuito al momento de escribir esto. Hazlo desde un computador.

### 1. Base de datos en Neon
1. Entra a <https://neon.tech> y crea una cuenta.
2. Crea un proyecto (región más cercana, por ejemplo São Paulo o US East).
3. Copia el **connection string** (empieza con `postgresql://...`). Lo usarás como `DATABASE_URL`.

### 2. Subir el código a GitHub
1. Crea una cuenta en <https://github.com> y un repositorio nuevo (puede ser privado), por ejemplo `arbol-116-suenos`.
2. Sube el contenido de esta carpeta (botón **Add file → Upload files**, arrastra todo **excepto** `node_modules` si existiera).

### 3. Servidor en Render
1. Entra a <https://render.com>, crea una cuenta y conecta tu GitHub.
2. **New → Web Service** → elige el repositorio.
3. Configura:
   - Runtime: **Node** · Build command: `npm install` · Start command: `npm start` · Plan: **Free**
4. En **Environment** agrega:
   - `DATABASE_URL` = el connection string de Neon
   - `ADMIN_USER` = `admin` (o el que prefieras)
   - `ADMIN_PASSWORD` = una contraseña larga (mínimo 10 caracteres)
   - `NODE_VERSION` = `22`
5. Pulsa **Create Web Service**. En 2–4 minutos tendrás una dirección como `https://arbol-116-suenos.onrender.com`.

> En el plan gratuito de Render, el servidor "se duerme" tras 15 minutos sin visitas y la primera carga siguiente tarda unos 30–50 segundos. Los datos no se pierden (viven en Neon). Si quieres que responda siempre al instante durante la campaña, el plan pagado más básico de Render lo resuelve.

### 4. Primer uso
1. Abre `https://TU-DIRECCION/admin` e ingresa con `ADMIN_USER` / `ADMIN_PASSWORD`.
2. **Configuración**: nombre y logo de la organización, fecha límite, lugar de entrega, contacto y el **enlace público** (tu dirección de Render; así el QR apunta bien).
3. **Importar**: descarga la plantilla, completa las fichas y súbela. (O edítalas una a una en **Niños**.)
4. Comparte el enlace por WhatsApp, Instagram o con el QR.

Por diseño, una esfera solo se puede apadrinar cuando su ficha tiene al menos nombre o regalo deseado. Puedes cambiarlo en Configuración → "Permitir apadrinar fichas aún incompletas".

---

## Correo electrónico (opcional)

Sin correo la app funciona completa: las inscripciones llegan al panel en vivo y el padrino descarga su comprobante PDF. Para además **recibir un email por cada inscripción** y que el padrino reciba su comprobante por correo, agrega en Render:

| Variable | Ejemplo con Gmail |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | `tucampana@gmail.com` |
| `SMTP_PASS` | contraseña de aplicación de 16 letras* |
| `ADMIN_EMAIL` | correo que recibe los avisos (también se puede fijar en el panel) |

\* En Gmail: Cuenta de Google → Seguridad → activar verificación en 2 pasos → **Contraseñas de aplicaciones** → crear una para "Correo". Usa esa, no tu contraseña normal. Conviene una cuenta Gmail dedicada a la campaña.

Luego, en el panel → Configuración → "Enviar correo de prueba".

---

## Estados de una esfera

| Esfera | Significa | Cómo llega ahí |
|---|---|---|
| 🔴 Roja | Disponible | Estado inicial, o tras cancelar una inscripción |
| 🟡 Amarilla | Pendiente de confirmación | Alguien se inscribió desde la página |
| 🟢 Verde | Apadrinado | El administrador confirma la inscripción |
| ✨ Dorada | Regalo recibido | El administrador registra la recepción |

Cancelar una inscripción libera la esfera (vuelve a roja) y deja la inscripción en el historial.

---

## Privacidad

- Publica solo nombre de pila o seudónimo autorizado. Nunca apellidos, RUT, domicilio ni fotografías.
- Los datos de padrinos solo se muestran en el panel con sesión iniciada.
- Las contraseñas se guardan cifradas (scrypt) y las sesiones expiran a las 12 horas.
- Exporta a Excel periódicamente como respaldo y elimina la base de datos al cerrar la campaña si ya no se necesita.

---

## Ejecutarla en un computador (opcional)

Requiere Node.js 18 o superior.

```bash
npm install
ADMIN_PASSWORD=una-clave-larga npm start
# abre http://localhost:3000 y http://localhost:3000/admin
```

Sin `DATABASE_URL` usa SQLite en la carpeta `./data`. También incluye `Dockerfile` (montar `/app/data` como volumen) y `render.yaml`.

---

*Porque la verdadera magia de la Navidad comienza cuando compartimos con los demás.*
