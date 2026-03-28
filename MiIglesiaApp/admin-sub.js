/**
 * admin-sub.js
 * ─────────────────────────────────────────────
 * Panel del Sub Administrador — acceso intermedio:
 *  - Ver peticiones de oración pendientes
 *  - Responder / marcar como atendidas
 *  - Ver reportes de líderes de su área
 *  - Publicar anuncios (pero NO gestionar usuarios)
 *  - NO puede cambiar roles ni ver estadísticas globales
 * ─────────────────────────────────────────────
 */

import {
  collection, addDoc, getDocs, doc, updateDoc,
  query, orderBy, limit, where, serverTimestamp, onSnapshot,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { db, COLECCIONES }                       from './firebase.js';
import { usuarioActual, esSubAdmin }             from './auth.js';
import { mostrarToast, generarPuntosCargando, irA, tiempoRelativo } from './ui.js';

let _cancelarEscuchaPanelSub = null;

/**
 * iniciarPanelSubAdmin
 * Verifica acceso y carga el panel del sub administrador.
 */
export function iniciarPanelSubAdmin() {
  if (!esSubAdmin()) {
    mostrarToast('⛔ Acceso denegado', 'error');
    irA('home');
    return;
  }
  _cargarPeticionesRecientes();
  _cargarReportesRecientes();
}

// ── PETICIONES DE ORACIÓN ────────────────────────────────────

/**
 * _cargarPeticionesRecientes
 * Muestra las últimas peticiones para que el sub-admin las atienda.
 */
function _cargarPeticionesRecientes() {
  const contenedor = document.getElementById('sub-peticiones-container');
  if (!contenedor) return;

  contenedor.innerHTML = generarPuntosCargando();

  if (_cancelarEscuchaPanelSub) _cancelarEscuchaPanelSub();

  const consulta = query(
    collection(db, COLECCIONES.PETICIONES),
    orderBy('fecha', 'desc'),
    limit(20),
  );

  _cancelarEscuchaPanelSub = onSnapshot(consulta, snapshot => {
    if (snapshot.empty) {
      contenedor.innerHTML = '<p style="color:var(--gray);text-align:center;padding:16px">No hay peticiones</p>';
      return;
    }

    contenedor.innerHTML = snapshot.docs.map(d => {
      const p = d.data();
      const tiempo = p.fecha?.toDate ? tiempoRelativo(p.fecha.toDate()) : '—';
      const atendida = p.atendida || false;
      return `
        <div class="peticion-card" style="border-left:3px solid ${atendida ? 'var(--gray2)' : 'var(--blue3)'}">
          <div class="peticion-header">
            <div class="peticion-avatar">${p.avatar || '🙏'}</div>
            <div>
              <div class="peticion-name">${p.anonimo ? 'Anónimo' : p.nombre}</div>
              <div class="peticion-time">${tiempo}</div>
            </div>
            ${atendida
              ? '<span style="font-size:10px;color:var(--gray);margin-left:auto">✅ Atendida</span>'
              : `<button class="btn-pray" style="margin-left:auto" onclick="window._marcarPeticionAtendida('${d.id}', this)">✓ Atendida</button>`
            }
          </div>
          <div class="peticion-text">"${p.texto}"</div>
          <div style="font-size:11px;color:var(--gray);margin-top:6px">
            🙏 ${p.oradoresCount || 0} personas orando
          </div>
        </div>`;
    }).join('');
  });
}

/**
 * marcarPeticionAtendida
 * Marca una petición como atendida por el sub-admin.
 * @param {string} peticionId
 * @param {HTMLElement} boton
 */
export async function marcarPeticionAtendida(peticionId, boton) {
  try {
    await updateDoc(doc(db, COLECCIONES.PETICIONES, peticionId), {
      atendida:           true,
      atendidaPor:        usuarioActual.displayName,
      fechaAtendida:      serverTimestamp(),
    });
    mostrarToast('✅ Petición marcada como atendida', 'exito');
    if (boton) boton.style.display = 'none';
  } catch (e) {
    console.error('[admin-sub] Error marcando petición:', e);
    mostrarToast('❌ Error. Intenta de nuevo', 'error');
  }
}

// ── REPORTES ─────────────────────────────────────────────────

/**
 * _cargarReportesRecientes
 * Muestra los últimos 10 reportes de líderes.
 */
function _cargarReportesRecientes() {
  const contenedor = document.getElementById('sub-reportes-container');
  if (!contenedor) return;

  contenedor.innerHTML = generarPuntosCargando();

  const consulta = query(
    collection(db, COLECCIONES.REPORTES),
    orderBy('fecha', 'desc'),
    limit(10),
  );

  getDocs(consulta).then(snapshot => {
    if (snapshot.empty) {
      contenedor.innerHTML = '<p style="color:var(--gray);text-align:center;padding:16px">No hay reportes</p>';
      return;
    }

    contenedor.innerHTML = snapshot.docs.map(d => {
      const r = d.data();
      const tiempo = r.fecha?.toDate ? tiempoRelativo(r.fecha.toDate()) : '—';
      return `
        <div class="peticion-card" style="border-left:3px solid var(--gold)">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px">
            <div style="font-size:13px;font-weight:800;color:var(--dark)">${r.liderNombre}</div>
            <div style="font-size:10px;color:var(--gray)">${tiempo}</div>
          </div>
          <div style="font-size:10px;color:var(--blue2);font-weight:700;margin-bottom:4px">${r.ministerio}</div>
          <div style="font-size:12px;color:var(--dark);line-height:1.5">${r.actividades}</div>
          <div style="font-size:11px;color:var(--gray);margin-top:6px">👥 ${r.asistencia || 0} personas · ${r.semana}</div>
        </div>`;
    }).join('');
  }).catch(e => {
    console.error('[admin-sub] Error cargando reportes:', e);
  });
}

// ── ANUNCIOS (acceso limitado) ───────────────────────────────

/**
 * publicarAnuncioSubAdmin
 * El sub-admin puede publicar anuncios básicos.
 */
export async function publicarAnuncioSubAdmin() {
  const titulo  = document.getElementById('sub-a-titulo')?.value.trim();
  const desc    = document.getElementById('sub-a-desc')?.value.trim();
  const errorEl = document.getElementById('sub-a-error');
  const btnEl   = document.getElementById('btn-sub-anuncio');

  if (!titulo) {
    if (errorEl) errorEl.textContent = 'El título es obligatorio';
    return;
  }
  if (errorEl) errorEl.textContent = '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Publicando...'; }

  try {
    await addDoc(collection(db, COLECCIONES.ANUNCIOS), {
      titulo,
      desc:          desc || '',
      icono:         '📋',
      publicadoPor:  usuarioActual.displayName || usuarioActual.email,
      fecha:         serverTimestamp(),
    });

    const tEl = document.getElementById('sub-a-titulo');
    const dEl = document.getElementById('sub-a-desc');
    if (tEl) tEl.value = '';
    if (dEl) dEl.value = '';

    mostrarToast('📢 Anuncio publicado', 'exito');

  } catch (e) {
    console.error('[admin-sub] Error publicando anuncio:', e);
    mostrarToast('❌ Error al publicar', 'error');
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = '📢 Publicar'; }
  }
}

// Exponer al HTML
window._marcarPeticionAtendida   = marcarPeticionAtendida;
window._publicarAnuncioSubAdmin  = publicarAnuncioSubAdmin;
