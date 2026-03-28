/**
 * reportes.js
 * ─────────────────────────────────────────────
 * Módulo de reportes semanales de líderes:
 *  - Líderes envían su reporte semanal
 *  - Sub-admin puede ver reportes de su área
 *  - Admin Supremo ve TODOS los reportes
 *  - Miembros no tienen acceso a este módulo
 * ─────────────────────────────────────────────
 */

import {
  collection, addDoc, getDocs, onSnapshot,
  query, orderBy, limit, where, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { db, COLECCIONES, ROLES }                from './firebase.js';
import { usuarioActual, rolActual, esAdminSupremo, esLider } from './auth.js';
import { mostrarToast, tiempoRelativo, generarPuntosCargando, irA } from './ui.js';

let _cancelarEscuchaReportes = null;

/**
 * iniciarPantallaReportes
 * Punto de entrada al módulo — decide qué mostrar según el rol.
 */
export function iniciarPantallaReportes() {
  if (!esLider() && !esAdminSupremo()) {
    mostrarToast('⛔ No tienes acceso a esta sección', 'error');
    irA('home');
    return;
  }

  // Líderes ven el formulario para enviar + sus propios reportes
  // Admin Supremo y Sub-Admin ven todos los reportes
  if (esAdminSupremo()) {
    _mostrarTodosLosReportes();
  } else {
    _mostrarFormularioReporte();
    _mostrarMisReportes();
  }
}

/**
 * enviarReporteSemanal
 * Guarda el reporte del líder en Firestore.
 */
export async function enviarReporteSemanal() {
  const inputMinisterio = document.getElementById('reporte-ministerio');
  const inputActividades= document.getElementById('reporte-actividades');
  const inputAsistencia = document.getElementById('reporte-asistencia');
  const inputLogros     = document.getElementById('reporte-logros');
  const inputNecesidades= document.getElementById('reporte-necesidades');
  const inputOracion    = document.getElementById('reporte-oracion');
  const btnEnviar       = document.getElementById('btn-enviar-reporte');
  const errorEl         = document.getElementById('reporte-error');

  const ministerio  = inputMinisterio?.value.trim();
  const actividades = inputActividades?.value.trim();
  const asistencia  = parseInt(inputAsistencia?.value) || 0;

  if (!ministerio || !actividades) {
    if (errorEl) errorEl.textContent = 'Ministerio y actividades son campos obligatorios';
    return;
  }
  if (errorEl) errorEl.textContent = '';

  if (btnEnviar) { btnEnviar.disabled = true; btnEnviar.textContent = 'Enviando...'; }

  try {
    const semanaActual = _obtenerSemanaActual();

    await addDoc(collection(db, COLECCIONES.REPORTES), {
      // Quién envía
      liderUid:     usuarioActual.uid,
      liderNombre:  usuarioActual.displayName || usuarioActual.email,

      // Contenido del reporte
      ministerio,
      actividades,
      asistencia,
      logros:       inputLogros?.value.trim()      || '',
      necesidades:  inputNecesidades?.value.trim() || '',
      peticionOracion: inputOracion?.value.trim()  || '',

      // Metadatos
      semana:       semanaActual,
      fecha:        serverTimestamp(),
      leido:        false,   // el admin lo marca como leído
    });

    // Limpiar formulario
    [inputMinisterio, inputActividades, inputAsistencia,
     inputLogros, inputNecesidades, inputOracion].forEach(el => { if (el) el.value = ''; });

    mostrarToast('✅ Reporte enviado al administrador', 'exito');
    _mostrarMisReportes(); // Refrescar lista

  } catch (e) {
    console.error('[reportes] Error enviando reporte:', e);
    mostrarToast('❌ Error al enviar el reporte. Intenta de nuevo', 'error');
  } finally {
    if (btnEnviar) { btnEnviar.disabled = false; btnEnviar.textContent = '📋 Enviar Reporte'; }
  }
}

// ── Funciones privadas ───────────────────────────────────────

/**
 * _mostrarFormularioReporte
 * Inyecta el formulario de envío en el contenedor.
 */
function _mostrarFormularioReporte() {
  const contenedor = document.getElementById('reporte-form-container');
  if (!contenedor) return;

  contenedor.innerHTML = `
    <div class="admin-form">
      <div class="admin-form-title">📋 Reporte Semanal — ${_obtenerSemanaActual()}</div>

      <div class="inp-wrap">
        <label class="inp-label">Ministerio / Área *</label>
        <input class="inp" id="reporte-ministerio" placeholder="Ej: Ministerio de Jóvenes"/>
      </div>

      <div class="inp-wrap">
        <label class="inp-label">Actividades realizadas esta semana *</label>
        <textarea class="inp" id="reporte-actividades" rows="3"
          placeholder="Describe brevemente las actividades realizadas"></textarea>
      </div>

      <div class="inp-wrap">
        <label class="inp-label">Asistencia total (número de personas)</label>
        <input class="inp" id="reporte-asistencia" type="number" placeholder="0" min="0"/>
      </div>

      <div class="inp-wrap">
        <label class="inp-label">Logros y puntos positivos</label>
        <textarea class="inp" id="reporte-logros" rows="2"
          placeholder="¿Qué salió bien esta semana?"></textarea>
      </div>

      <div class="inp-wrap">
        <label class="inp-label">Necesidades o dificultades</label>
        <textarea class="inp" id="reporte-necesidades" rows="2"
          placeholder="¿Qué necesitas del liderazgo?"></textarea>
      </div>

      <div class="inp-wrap">
        <label class="inp-label">Petición de oración del ministerio</label>
        <input class="inp" id="reporte-oracion" placeholder="¿Por qué necesitan oración?"/>
      </div>

      <div class="auth-err" id="reporte-error"></div>
      <button class="btn-submit" id="btn-enviar-reporte" onclick="window._enviarReporte()">
        📋 Enviar Reporte Semanal
      </button>
    </div>`;
}

/**
 * _mostrarMisReportes
 * Muestra los últimos 5 reportes del líder actual.
 */
function _mostrarMisReportes() {
  const contenedor = document.getElementById('mis-reportes-container');
  if (!contenedor || !usuarioActual) return;

  contenedor.innerHTML = generarPuntosCargando();

  const consulta = query(
    collection(db, COLECCIONES.REPORTES),
    where('liderUid', '==', usuarioActual.uid),
    orderBy('fecha', 'desc'),
    limit(5),
  );

  getDocs(consulta).then(snapshot => {
    if (snapshot.empty) {
      contenedor.innerHTML = '<p style="color:var(--gray);font-size:13px;padding:12px 0">Aún no has enviado reportes</p>';
      return;
    }
    contenedor.innerHTML = snapshot.docs.map(d => _renderizarReporteResumen(d.data())).join('');
  }).catch(e => {
    console.error('[reportes] Error cargando mis reportes:', e);
  });
}

/**
 * _mostrarTodosLosReportes
 * Solo para Admin Supremo y Sub-Admin — ve todos los reportes.
 */
function _mostrarTodosLosReportes() {
  const contenedor = document.getElementById('todos-reportes-container');
  if (!contenedor) return;

  contenedor.innerHTML = generarPuntosCargando();

  if (_cancelarEscuchaReportes) _cancelarEscuchaReportes();

  const consulta = query(
    collection(db, COLECCIONES.REPORTES),
    orderBy('fecha', 'desc'),
    limit(50),
  );

  _cancelarEscuchaReportes = onSnapshot(consulta, snapshot => {
    if (snapshot.empty) {
      contenedor.innerHTML = '<p style="color:var(--gray);text-align:center;padding:20px">No hay reportes aún</p>';
      return;
    }
    contenedor.innerHTML = snapshot.docs.map(d => _renderizarReporteCompleto(d.data())).join('');
  });
}

function _renderizarReporteResumen(datos) {
  const fecha = datos.fecha?.toDate ? tiempoRelativo(datos.fecha.toDate()) : '—';
  return `
    <div class="peticion-card" style="border-left:3px solid var(--blue3)">
      <div style="font-size:12px;font-weight:800;color:var(--dark)">${datos.ministerio}</div>
      <div style="font-size:11px;color:var(--gray);margin-top:2px">${fecha} · ${datos.asistencia || 0} personas</div>
      <div style="font-size:12px;color:var(--dark);margin-top:6px;line-height:1.5">${datos.actividades}</div>
    </div>`;
}

function _renderizarReporteCompleto(datos) {
  const fecha = datos.fecha?.toDate ? tiempoRelativo(datos.fecha.toDate()) : '—';
  return `
    <div class="peticion-card" style="border-left:3px solid ${datos.leido ? 'var(--gray2)' : 'var(--gold)'}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">
        <div>
          <div style="font-size:13px;font-weight:800;color:var(--dark)">${datos.liderNombre}</div>
          <div style="font-size:10px;color:var(--blue2);font-weight:700">${datos.ministerio}</div>
        </div>
        <div style="font-size:10px;color:var(--gray);text-align:right">
          ${fecha}<br>${datos.semana}
          ${!datos.leido ? '<span style="display:inline-block;width:8px;height:8px;background:var(--gold);border-radius:50%;margin-left:4px"></span>' : ''}
        </div>
      </div>
      <div style="font-size:12px;color:var(--dark);line-height:1.5;margin-bottom:6px">
        <strong>Actividades:</strong> ${datos.actividades}
      </div>
      ${datos.logros ? `<div style="font-size:12px;color:var(--dark);margin-bottom:4px"><strong>Logros:</strong> ${datos.logros}</div>` : ''}
      ${datos.necesidades ? `<div style="font-size:12px;color:var(--dark);margin-bottom:4px"><strong>Necesidades:</strong> ${datos.necesidades}</div>` : ''}
      ${datos.peticionOracion ? `<div style="font-size:12px;color:var(--blue2)"><strong>Oración:</strong> ${datos.peticionOracion}</div>` : ''}
      <div style="font-size:11px;color:var(--gray);margin-top:8px">👥 Asistencia: ${datos.asistencia || 0} personas</div>
    </div>`;
}

/**
 * _obtenerSemanaActual
 * Retorna el identificador de la semana actual (ej: "2025-W28")
 * @returns {string}
 */
function _obtenerSemanaActual() {
  const hoy = new Date();
  const inicioAnio = new Date(hoy.getFullYear(), 0, 1);
  const semana = Math.ceil(((hoy - inicioAnio) / 86400000 + inicioAnio.getDay() + 1) / 7);
  return `${hoy.getFullYear()}-S${String(semana).padStart(2, '0')}`;
}

// Exponer al HTML
window._enviarReporte = enviarReporteSemanal;
