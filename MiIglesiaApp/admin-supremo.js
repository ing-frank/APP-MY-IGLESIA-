/**
 * admin-supremo.js
 * ─────────────────────────────────────────────
 * Panel del Administrador Supremo — acceso total:
 *  - Ver estadísticas generales en tiempo real
 *  - Publicar anuncios para toda la iglesia
 *  - Crear/editar/eliminar eventos
 *  - Subir predicaciones (enlace de YouTube u otro)
 *  - Ver y gestionar miembros (cambiar roles)
 *  - Ver TODOS los reportes de líderes
 *  - Ver TODAS las peticiones de oración
 *  - Configurar datos de la iglesia
 * ─────────────────────────────────────────────
 */

import {
  collection, addDoc, getDocs, doc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, limit, serverTimestamp,
  getCountFromServer,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { db, COLECCIONES, ROLES }               from './firebase.js';
import { usuarioActual, esAdminSupremo }         from './auth.js';
import { mostrarToast, generarPuntosCargando, irA } from './ui.js';

/**
 * iniciarPanelAdminSupremo
 * Punto de entrada — verifica acceso y carga el panel.
 */
export function iniciarPanelAdminSupremo() {
  if (!esAdminSupremo()) {
    mostrarToast('⛔ Acceso denegado', 'error');
    irA('home');
    return;
  }
  _cargarEstadisticas();
}

// ── ESTADÍSTICAS ─────────────────────────────────────────────

/**
 * _cargarEstadisticas
 * Cuenta documentos de cada colección y los muestra.
 */
async function _cargarEstadisticas() {
  const estadisticas = [
    { coleccion: COLECCIONES.USUARIOS,      elementoId: 'stat-miembros'    },
    { coleccion: COLECCIONES.PETICIONES,    elementoId: 'stat-peticiones'  },
    { coleccion: COLECCIONES.EVENTOS,       elementoId: 'stat-eventos'     },
    { coleccion: COLECCIONES.PREDICACIONES, elementoId: 'stat-predicaciones'},
    { coleccion: COLECCIONES.REPORTES,      elementoId: 'stat-reportes'    },
  ];

  for (const est of estadisticas) {
    try {
      const snap = await getCountFromServer(collection(db, est.coleccion));
      const el = document.getElementById(est.elementoId);
      if (el) el.textContent = snap.data().count;
    } catch (e) {
      // getCountFromServer requiere plan Blaze — fallback a getDocs
      try {
        const snap = await getDocs(collection(db, est.coleccion));
        const el = document.getElementById(est.elementoId);
        if (el) el.textContent = snap.size;
      } catch (err) {
        console.warn('[admin-supremo] No se pudo contar:', est.coleccion);
      }
    }
  }
}

// ── ANUNCIOS ─────────────────────────────────────────────────

/**
 * publicarAnuncio
 * Crea un anuncio visible para todos los miembros.
 */
export async function publicarAnuncio() {
  const titulo  = document.getElementById('admin-a-titulo')?.value.trim();
  const desc    = document.getElementById('admin-a-desc')?.value.trim();
  const fechaTxt= document.getElementById('admin-a-fecha')?.value.trim();
  const icono   = document.getElementById('admin-a-icono')?.value.trim() || '📣';
  const errorEl = document.getElementById('admin-a-error');
  const btnEl   = document.getElementById('btn-pub-anuncio');

  if (!titulo) {
    if (errorEl) errorEl.textContent = 'El título es obligatorio';
    return;
  }
  if (errorEl) errorEl.textContent = '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Publicando...'; }

  try {
    await addDoc(collection(db, COLECCIONES.ANUNCIOS), {
      titulo,
      desc:      desc || '',
      fechaTxt:  fechaTxt || '',
      icono,
      publicadoPor: usuarioActual.displayName || usuarioActual.email,
      fecha:     serverTimestamp(),
    });

    // Limpiar formulario
    ['admin-a-titulo','admin-a-desc','admin-a-fecha'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

    mostrarToast('📢 Anuncio publicado para todos los miembros', 'exito');
    _cargarEstadisticas();

  } catch (e) {
    console.error('[admin-supremo] Error publicando anuncio:', e);
    mostrarToast('❌ Error al publicar. Intenta de nuevo', 'error');
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = '📢 Publicar Anuncio'; }
  }
}

// ── EVENTOS ──────────────────────────────────────────────────

/**
 * crearEvento
 * Crea un nuevo evento en el calendario.
 */
export async function crearEvento() {
  const nombre = document.getElementById('admin-ev-nombre')?.value.trim();
  const fecha  = document.getElementById('admin-ev-fecha')?.value;
  const hora   = document.getElementById('admin-ev-hora')?.value;
  const lugar  = document.getElementById('admin-ev-lugar')?.value.trim();
  const tipo   = document.getElementById('admin-ev-tipo')?.value.trim();
  const desc   = document.getElementById('admin-ev-desc')?.value.trim();
  const color  = document.getElementById('admin-ev-color')?.value || '';
  const errorEl= document.getElementById('admin-ev-error');
  const btnEl  = document.getElementById('btn-crear-evento');

  if (!nombre || !fecha) {
    if (errorEl) errorEl.textContent = 'Nombre y fecha son obligatorios';
    return;
  }
  if (errorEl) errorEl.textContent = '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Creando...'; }

  try {
    const fechaObj = new Date(fecha + 'T12:00:00');
    await addDoc(collection(db, COLECCIONES.EVENTOS), {
      nombre,
      fecha:          fechaObj,
      fechaISO:       fecha,
      hora:           hora || '',
      lugar:          lugar || '',
      tipo:           tipo || '🙏 Actividad',
      desc:           desc || '',
      color:          color || 'linear-gradient(135deg,var(--blue),var(--blue3))',
      asistentesCount: 0,
      asistentes:     {},
      creadoPor:      usuarioActual.uid,
      fecha_creacion: serverTimestamp(),
    });

    ['admin-ev-nombre','admin-ev-fecha','admin-ev-hora',
     'admin-ev-lugar','admin-ev-tipo','admin-ev-desc'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

    mostrarToast('📅 Evento creado y visible para todos', 'exito');
    _cargarEstadisticas();

  } catch (e) {
    console.error('[admin-supremo] Error creando evento:', e);
    mostrarToast('❌ Error al crear evento. Intenta de nuevo', 'error');
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = '📅 Crear Evento'; }
  }
}

// ── PREDICACIONES ────────────────────────────────────────────

/**
 * publicarPredicacion
 * Guarda una predicación con enlace de YouTube u otra plataforma.
 */
export async function publicarPredicacion() {
  const titulo  = document.getElementById('admin-p-titulo')?.value.trim();
  const pastor  = document.getElementById('admin-p-pastor')?.value.trim();
  const url     = document.getElementById('admin-p-url')?.value.trim();
  const cat     = document.getElementById('admin-p-cat')?.value.trim();
  const duracion= document.getElementById('admin-p-dur')?.value.trim();
  const descripcion = document.getElementById('admin-p-desc')?.value.trim();
  const errorEl = document.getElementById('admin-p-error');
  const btnEl   = document.getElementById('btn-pub-pred');

  if (!titulo || !pastor) {
    if (errorEl) errorEl.textContent = 'Título y pastor son obligatorios';
    return;
  }
  if (errorEl) errorEl.textContent = '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Publicando...'; }

  try {
    await addDoc(collection(db, COLECCIONES.PREDICACIONES), {
      titulo,
      pastor,
      url:         url || '',
      cat:         cat || 'Sermón',
      duracion:    duracion || '--:--',
      descripcion: descripcion || '',
      emoji:       '🎙️',
      color:       'linear-gradient(135deg,#0D2137,var(--blue))',
      badgeColor:  'var(--gold)',
      vistas:      0,
      fecha:       serverTimestamp(),
      creadoPor:   usuarioActual.uid,
    });

    ['admin-p-titulo','admin-p-pastor','admin-p-url',
     'admin-p-cat','admin-p-dur','admin-p-desc'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

    mostrarToast('🎧 Predicación publicada', 'exito');
    _cargarEstadisticas();

  } catch (e) {
    console.error('[admin-supremo] Error publicando predicación:', e);
    mostrarToast('❌ Error al publicar. Intenta de nuevo', 'error');
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = '🎧 Publicar Predicación'; }
  }
}

// ── GESTIÓN DE MIEMBROS ──────────────────────────────────────

/**
 * cargarListaMiembros
 * Carga todos los usuarios para que el admin pueda cambiar roles.
 */
export async function cargarListaMiembros() {
  const contenedor = document.getElementById('miembros-container');
  if (!contenedor) return;

  contenedor.innerHTML = generarPuntosCargando();

  try {
    const snap = await getDocs(
      query(collection(db, COLECCIONES.USUARIOS), orderBy('nombre', 'asc'))
    );

    if (snap.empty) {
      contenedor.innerHTML = '<p style="color:var(--gray);text-align:center;padding:16px">Sin miembros registrados</p>';
      return;
    }

    contenedor.innerHTML = snap.docs.map(d => {
      const u = d.data();
      const esYo = d.id === usuarioActual?.uid;
      return `
        <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--gray2)">
          <div style="font-size:22px">${u.avatar || '🕊️'}</div>
          <div style="flex:1">
            <div style="font-size:13px;font-weight:800;color:var(--dark)">${u.nombre || u.email}</div>
            <div style="font-size:10px;color:var(--gray)">${u.email} ${esYo ? '(Tú)' : ''}</div>
          </div>
          <select
            class="inp"
            style="width:auto;padding:6px 8px;font-size:11px"
            onchange="window._cambiarRolMiembro('${d.id}', this.value)"
            ${esYo ? 'disabled' : ''}>
            ${Object.values(ROLES).map(r => `
              <option value="${r}" ${r === u.rol ? 'selected' : ''}>${_etiquetaRol(r)}</option>
            `).join('')}
          </select>
        </div>`;
    }).join('');

  } catch (e) {
    console.error('[admin-supremo] Error cargando miembros:', e);
    contenedor.innerHTML = '<p style="color:var(--gray);text-align:center;padding:16px">Error cargando miembros</p>';
  }
}

/**
 * cambiarRolMiembro
 * Actualiza el rol de un usuario en Firestore.
 * @param {string} uid
 * @param {string} nuevoRol
 */
export async function cambiarRolMiembro(uid, nuevoRol) {
  try {
    await updateDoc(doc(db, COLECCIONES.USUARIOS, uid), { rol: nuevoRol });
    mostrarToast('✅ Rol actualizado correctamente', 'exito');
  } catch (e) {
    console.error('[admin-supremo] Error cambiando rol:', e);
    mostrarToast('❌ Error al cambiar rol', 'error');
  }
}

// Helpers privados
function _etiquetaRol(rol) {
  const etiquetas = {
    [ROLES.ADMIN_SUPREMO]: '👑 Admin Supremo',
    [ROLES.SUB_ADMIN]:     '🛡️ Sub Admin',
    [ROLES.LIDER]:         '⭐ Líder',
    [ROLES.MIEMBRO]:       '👤 Miembro',
  };
  return etiquetas[rol] || rol;
}

// Exponer al HTML
window._publicarAnuncio      = publicarAnuncio;
window._crearEvento          = crearEvento;
window._publicarPredicacion  = publicarPredicacion;
window._cargarListaMiembros  = cargarListaMiembros;
window._cambiarRolMiembro    = cambiarRolMiembro;
