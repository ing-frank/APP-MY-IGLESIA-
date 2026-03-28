/**
 * firebase.js
 * ─────────────────────────────────────────────
 * Inicialización de Firebase y exportación de
 * instancias reutilizables en toda la app.
 *
 * CÓMO USAR:
 *   import { db, auth } from './firebase.js';
 * ─────────────────────────────────────────────
 */

import { initializeApp }   from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getAuth }         from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import { getFirestore }    from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

// ── Configuración del proyecto "mi-iglesia-ap" ──────────────
// Reemplaza estos valores si creas un nuevo proyecto Firebase
const FIREBASE_CONFIG = {
  apiKey:            'AIzaSyCaeLfZNWd4e6T2vmUEWwzw5yeHRLu_JKc',
  authDomain:        'mi-iglesia-ap.firebaseapp.com',
  projectId:         'mi-iglesia-ap',
  storageBucket:     'mi-iglesia-ap.firebasestorage.app',
  messagingSenderId: '753901347726',
  appId:             '1:753901347726:web:c6697def11fcd10bf53adf',
  measurementId:     'G-GGLBFH6NPH',
};

// ── Inicialización única de Firebase ────────────────────────
const firebaseApp = initializeApp(FIREBASE_CONFIG);

// ── Exportaciones disponibles para todos los módulos ────────
export const auth = getAuth(firebaseApp);
export const db   = getFirestore(firebaseApp);

// ── Colecciones de Firestore (centralizado para evitar typos) ─
export const COLECCIONES = {
  USUARIOS:      'usuarios',
  ANUNCIOS:      'anuncios',
  EVENTOS:       'eventos',
  PETICIONES:    'peticiones',
  PREDICACIONES: 'predicaciones',
  REPORTES:      'reportes',
  DIEZMOS:       'diezmos',
  CHATS:         'chats',   // subcolección: chats/{canalId}/mensajes
};

// ── Roles disponibles en la app ─────────────────────────────
export const ROLES = {
  ADMIN_SUPREMO: 'admin_supremo',  // acceso total
  SUB_ADMIN:     'sub_admin',      // oraciones, reportes básicos
  LIDER:         'lider',          // envía reportes semanales
  MIEMBRO:       'miembro',        // ve contenido, ora, pide oración
};

// ── Email del administrador supremo (se asigna automáticamente) ──
export const EMAIL_ADMIN_SUPREMO = 'd0a100milla@gmail.com';
