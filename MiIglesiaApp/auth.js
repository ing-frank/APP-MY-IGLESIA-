/**
 * auth.js
 * ─────────────────────────────────────────────
 * Manejo completo de autenticación:
 *  - Login con email/contraseña
 *  - Login con Google, Facebook, Apple (OAuth)
 *  - Registro de nuevos miembros
 *  - Asignación automática de roles
 *  - Cierre de sesión
 *  - Guard de ruta por rol
 * ─────────────────────────────────────────────
 */

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  GoogleAuthProvider,
  FacebookAuthProvider,
  OAuthProvider,
  signInWithPopup,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';

import {
  doc, getDoc, setDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { auth, db, COLECCIONES, ROLES, EMAIL_ADMIN_SUPREMO } from './firebase.js';
import { mostrarToast, mostrarLoader, ocultarLoader }          from './ui.js';

// ── Estado global de sesión ─────────────────────────────────
export let usuarioActual = null;   // objeto Firebase User
export let rolActual     = ROLES.MIEMBRO;

// ── Proveedores OAuth ───────────────────────────────────────
const proveedorGoogle   = new GoogleAuthProvider();
const proveedorFacebook = new FacebookAuthProvider();
const proveedorApple    = new OAuthProvider('apple.com');

// ── Mapeo de errores Firebase a mensajes en español ─────────
const MENSAJES_ERROR = {
  'auth/invalid-credential':    'Email o contraseña incorrectos',
  'auth/user-not-found':        'No existe una cuenta con ese email',
  'auth/wrong-password':        'Contraseña incorrecta',
  'auth/email-already-in-use':  'Este email ya está registrado',
  'auth/weak-password':         'La contraseña debe tener al menos 6 caracteres',
  'auth/invalid-email':         'El formato del email no es válido',
  'auth/too-many-requests':     'Demasiados intentos. Espera unos minutos',
  'auth/popup-blocked':         'El navegador bloqueó la ventana. Permite pop-ups',
  'auth/popup-closed-by-user':  'Cerraste la ventana sin completar el login',
  'auth/account-exists-with-different-credential': 'Ya tienes una cuenta con otro método de login',
};

/**
 * obtenerMensajeError
 * Convierte un código de error Firebase a texto legible.
 * @param {string} codigo - e.code de Firebase
 * @returns {string}
 */
function obtenerMensajeError(codigo) {
  return MENSAJES_ERROR[codigo] || 'Error inesperado. Intenta de nuevo';
}

/**
 * cargarRolDesdeFirestore
 * Lee el documento del usuario en Firestore y actualiza rolActual.
 * Si el usuario es el admin supremo, garantiza ese rol.
 * @param {import('firebase/auth').User} user
 */
async function cargarRolDesdeFirestore(user) {
  try {
    const snap = await getDoc(doc(db, COLECCIONES.USUARIOS, user.uid));

    if (snap.exists()) {
      rolActual = snap.data().rol || ROLES.MIEMBRO;
    } else {
      // Primer login: crear documento con rol por defecto
      const esAdminSupremo = user.email === EMAIL_ADMIN_SUPREMO;
      rolActual = esAdminSupremo ? ROLES.ADMIN_SUPREMO : ROLES.MIEMBRO;

      await setDoc(doc(db, COLECCIONES.USUARIOS, user.uid), {
        nombre:         user.displayName || user.email.split('@')[0],
        email:          user.email,
        rol:            rolActual,
        avatar:         user.photoURL || '',
        fechaRegistro:  serverTimestamp(),
        activo:         true,
      });
    }

    // Admin supremo siempre tiene su rol, sin importar lo que diga Firestore
    if (user.email === EMAIL_ADMIN_SUPREMO) {
      rolActual = ROLES.ADMIN_SUPREMO;
    }

  } catch (e) {
    console.error('[auth] Error cargando rol:', e);
    rolActual = ROLES.MIEMBRO;
  }
}

/**
 * escucharCambiosDeAuth
 * Observer principal — llama a callback cuando el estado cambia.
 * Úsalo en index.html para iniciar la app.
 * @param {Function} callback - recibe (user, rol) o (null, null)
 */
export function escucharCambiosDeAuth(callback) {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      usuarioActual = user;
      await cargarRolDesdeFirestore(user);
      callback(user, rolActual);
    } else {
      usuarioActual = null;
      rolActual     = ROLES.MIEMBRO;
      callback(null, null);
    }
  });
}

/**
 * loginConEmail
 * Inicia sesión con email y contraseña.
 * Muestra error en el elemento indicado si falla.
 * @param {string} email
 * @param {string} contrasena
 * @param {HTMLElement} elementoError - donde mostrar el mensaje de error
 */
export async function loginConEmail(email, contrasena, elementoError) {
  if (!email || !contrasena) {
    elementoError.textContent = 'Completa todos los campos';
    return;
  }

  mostrarLoader('Iniciando sesión...');
  elementoError.textContent = '';

  try {
    await signInWithEmailAndPassword(auth, email, contrasena);
    // onAuthStateChanged se encarga del resto
  } catch (e) {
    elementoError.textContent = obtenerMensajeError(e.code);
  } finally {
    ocultarLoader();
  }
}

/**
 * registrarConEmail
 * Crea una cuenta nueva con nombre, email y contraseña.
 * @param {string} nombre
 * @param {string} email
 * @param {string} contrasena
 * @param {string} confirmar
 * @param {HTMLElement} elementoError
 */
export async function registrarConEmail(nombre, email, contrasena, confirmar, elementoError) {
  elementoError.textContent = '';

  if (!nombre || !email || !contrasena) {
    elementoError.textContent = 'Completa todos los campos';
    return;
  }
  if (contrasena !== confirmar) {
    elementoError.textContent = 'Las contraseñas no coinciden';
    return;
  }
  if (contrasena.length < 6) {
    elementoError.textContent = 'La contraseña debe tener al menos 6 caracteres';
    return;
  }

  mostrarLoader('Creando tu cuenta...');

  try {
    const credencial = await createUserWithEmailAndPassword(auth, email, contrasena);
    await updateProfile(credencial.user, { displayName: nombre });
    // cargarRolDesdeFirestore se llama desde onAuthStateChanged
  } catch (e) {
    elementoError.textContent = obtenerMensajeError(e.code);
  } finally {
    ocultarLoader();
  }
}

/**
 * loginConGoogle
 * Abre popup de Google OAuth.
 */
export async function loginConGoogle() {
  mostrarLoader('Conectando con Google...');
  try {
    await signInWithPopup(auth, proveedorGoogle);
  } catch (e) {
    mostrarToast('❌ ' + obtenerMensajeError(e.code), 'error');
  } finally {
    ocultarLoader();
  }
}

/**
 * loginConFacebook
 * Abre popup de Facebook OAuth.
 * Requiere activar Facebook en Firebase Auth.
 */
export async function loginConFacebook() {
  mostrarLoader('Conectando con Facebook...');
  try {
    await signInWithPopup(auth, proveedorFacebook);
  } catch (e) {
    mostrarToast('❌ ' + obtenerMensajeError(e.code), 'error');
  } finally {
    ocultarLoader();
  }
}

/**
 * loginConApple
 * Abre popup de Apple OAuth.
 * Requiere dominio custom + activar Apple en Firebase Auth.
 */
export async function loginConApple() {
  mostrarLoader('Conectando con Apple...');
  try {
    await signInWithPopup(auth, proveedorApple);
  } catch (e) {
    mostrarToast('❌ ' + obtenerMensajeError(e.code), 'error');
  } finally {
    ocultarLoader();
  }
}

/**
 * cerrarSesion
 * Cierra la sesión actual del usuario.
 */
export async function cerrarSesion() {
  if (!confirm('¿Cerrar sesión?')) return;
  await signOut(auth);
  mostrarToast('¡Hasta pronto! Que Dios te bendiga 🙏');
}

/**
 * verificarAcceso
 * Guard de ruta — verifica si el usuario tiene el rol requerido.
 * @param {...string} rolesPermitidos - lista de ROLES permitidos
 * @returns {boolean}
 */
export function verificarAcceso(...rolesPermitidos) {
  if (!usuarioActual) return false;
  return rolesPermitidos.includes(rolActual);
}

/**
 * esAdminSupremo / esSubAdmin / esLider / esMiembro
 * Helpers de rol para usar en las vistas.
 */
export const esAdminSupremo = () => rolActual === ROLES.ADMIN_SUPREMO;
export const esSubAdmin     = () => rolActual === ROLES.SUB_ADMIN || rolActual === ROLES.ADMIN_SUPREMO;
export const esLider        = () => [ROLES.LIDER, ROLES.SUB_ADMIN, ROLES.ADMIN_SUPREMO].includes(rolActual);
export const esMiembro      = () => usuarioActual !== null;
