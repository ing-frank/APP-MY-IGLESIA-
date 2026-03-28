# Mi Iglesia App 🕊️

Aplicación web progresiva (PWA) para gestión de comunidades de iglesia.
Construida con Firebase (Auth + Firestore) y JavaScript ES Modules puro — sin frameworks.

---

## Estructura del proyecto

```
MiIglesiaApp/
├── index.html          → Shell principal de la SPA (todas las pantallas)
├── styles.css          → Estilos completos (19 secciones comentadas)
├── firebase.js         → Config e inicialización de Firebase
├── auth.js             → Login, registro, OAuth (Google/Facebook/Apple), roles
├── ui.js               → Toast, loader, navegación, formatos de fecha
├── oracion.js          → Peticiones de oración en tiempo real
├── eventos.js          → Calendario de eventos y RSVP
├── reportes.js         → Reportes semanales de líderes
├── predicaciones.js    → Sermones con enlaces de video/audio
├── admin-supremo.js    → Panel completo del administrador supremo
├── admin-sub.js        → Panel del sub administrador
├── firestore.rules     → Reglas de seguridad de Firestore por rol
└── README.md           → Esta guía
```

---

## Roles de usuario

| Rol | Acceso |
|-----|--------|
| `admin_supremo` | Todo — anuncios, eventos, predicaciones, miembros, reportes, estadísticas |
| `sub_admin` | Oraciones, reportes de líderes, anuncios básicos |
| `lider` | Enviar reportes semanales, chat de líderes |
| `miembro` | Ver anuncios, eventos, peticiones de oración, chat general |

El email `d0a100milla@gmail.com` recibe automáticamente el rol `admin_supremo` al registrarse.

---

## Configuración inicial

### 1. Firebase — Authentication

En [console.firebase.google.com](https://console.firebase.google.com) → proyecto `mi-iglesia-ap`:

- **Authentication** → **Sign-in method** → Activar:
  - ✅ Correo electrónico/contraseña
  - ✅ Google
  - ✅ Facebook *(requiere App ID y App Secret de Facebook Developers)*
  - ✅ Apple *(requiere cuenta de Apple Developer)*

### 2. Firebase — Firestore

- **Firestore Database** → Crear base de datos → **Modo prueba**
- Copiar el contenido de `firestore.rules` → **Reglas** → Publicar

### 3. Subir a Netlify

1. Ve a [netlify.com](https://netlify.com) → crear cuenta gratis
2. Arrastra la carpeta `MiIglesiaApp/` completa al dashboard
3. Netlify genera una URL: `https://tu-iglesia.netlify.app`

### 4. Agregar dominio en Firebase

- Firebase → **Authentication** → **Settings** → **Authorized domains**
- Agregar: `tu-iglesia.netlify.app`

### 5. Primera vez que entras

1. Abre la app en tu URL de Netlify
2. Regístrate con `d0a100milla@gmail.com` y contraseña `IGLESIA DE DIOS`
3. El sistema te asigna `admin_supremo` automáticamente
4. En tu perfil aparece **👑 Panel Administrador**

---

## Funcionalidades

### Miembros
- Ver versículo del día (rota cada día de la semana)
- Ver anuncios publicados por el admin en tiempo real
- Ver eventos y confirmar asistencia (RSVP con contador real)
- Enviar y ver peticiones de oración (anónimas o con nombre)
- Unirse en oración (contador en tiempo real)
- Chat por canales: General, Jóvenes, Cadena de Oración
- Ver predicaciones con enlace a YouTube/Vimeo/etc.
- Biblioteca de libros y recursos
- Ver ubicación e información de la iglesia
- Registrar ofrendas y diezmos

### Líderes (todo lo de miembro +)
- Acceso al canal de chat de Líderes
- Enviar reporte semanal de ministerio
- Ver sus propios reportes anteriores

### Sub Administrador (todo lo anterior +)
- Ver todas las peticiones de oración y marcarlas como atendidas
- Ver todos los reportes de líderes
- Publicar anuncios básicos

### Admin Supremo (acceso total)
- Estadísticas generales (miembros, peticiones, eventos, predicaciones)
- Publicar anuncios para toda la iglesia
- Crear eventos en el calendario
- Subir predicaciones con enlace de YouTube/Vimeo/Drive
- Gestionar miembros y cambiar roles
- Ver todos los reportes de líderes
- Ver y gestionar todas las peticiones

---

## Colecciones de Firestore

```
usuarios/           → Perfil y rol de cada usuario
anuncios/           → Anuncios de la iglesia
eventos/            → Eventos y actividades
peticiones/         → Peticiones de oración
predicaciones/      → Sermones y predicaciones
reportes/           → Reportes semanales de líderes
diezmos/            → Registro de ofrendas
chats/{canal}/mensajes/  → Mensajes por canal
```

---

## Para el programador

Cada archivo JS exporta funciones nombradas con verbos claros:

- `iniciarEscucha*` → suscribe a Firestore en tiempo real (onSnapshot)
- `detenerEscucha*` → cancela la suscripción al salir de pantalla
- `enviar*`         → escribe en Firestore
- `cargar*`         → lectura única (getDocs)
- `toggle*`         → alterna un estado binario
- `renderizar*`     → genera HTML (función privada, prefijo `_`)
- `iniciarPanel*`   → punto de entrada de un módulo de panel

Las funciones expuestas al HTML usan el prefijo `window._` para que sea obvio
cuáles son "puentes" entre el módulo y el DOM, y cuáles son funciones internas.

---

## Variables de entorno

Si en el futuro quieres ocultar el Firebase config (no es obligatorio para apps web):
```js
// En firebase.js, reemplaza los valores hardcodeados con:
const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  // ...
};
```
Crea un archivo `.env` con las variables y usa Vite o similar.

---

## Contacto del administrador supremo

`d0a100milla@gmail.com`
