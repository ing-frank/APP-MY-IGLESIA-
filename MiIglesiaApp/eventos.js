/**
 * eventos.js
 * ─────────────────────────────────────────────
 * Módulo de eventos y actividades:
 *  - Cargar eventos desde Firestore en tiempo real
 *  - Confirmar / cancelar asistencia (RSVP)
 *  - Contador de asistentes en tiempo real
 *  - Fallback con eventos estáticos si Firestore está vacío
 * ─────────────────────────────────────────────
 */

import {
  collection, onSnapshot, doc, updateDoc,
  query, orderBy, serverTimestamp, increment,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { db, COLECCIONES }                       from './firebase.js';
import { usuarioActual }                         from './auth.js';
import { mostrarToast, formatearFecha, generarPuntosCargando } from './ui.js';

let _cancelarEscuchaEventos = null;

/**
 * iniciarEscuchaEventos
 * Suscribe en tiempo real a la colección de eventos.
 * Renderiza automáticamente cuando hay cambios.
 */
export function iniciarEscuchaEventos() {
  const contenedor = document.getElementById('eventos-container');
  if (!contenedor) return;

  contenedor.innerHTML = generarPuntosCargando();

  if (_cancelarEscuchaEventos) _cancelarEscuchaEventos();

  const consulta = query(
    collection(db, COLECCIONES.EVENTOS),
    orderBy('fecha', 'asc'),
  );

  _cancelarEscuchaEventos = onSnapshot(consulta, (snapshot) => {
    if (snapshot.empty) {
      contenedor.innerHTML = _renderizarEventosFallback();
      return;
    }
    contenedor.innerHTML = snapshot.docs
      .map(d => _renderizarTarjetaEvento(d.id, d.data()))
      .join('');
  }, () => {
    contenedor.innerHTML = _renderizarEventosFallback();
  });
}

/**
 * detenerEscuchaEventos
 */
export function detenerEscuchaEventos() {
  if (_cancelarEscuchaEventos) {
    _cancelarEscuchaEventos();
    _cancelarEscuchaEventos = null;
  }
}

/**
 * toggleAsistencia
 * Marca o desmarca la asistencia del usuario a un evento.
 * @param {string} eventoId
 * @param {HTMLElement} boton
 */
export async function toggleAsistencia(eventoId, boton) {
  if (!usuarioActual) {
    mostrarToast('⚠️ Inicia sesión para confirmar asistencia', 'aviso');
    return;
  }

  const estaConfirmado = boton.classList.contains('attending');
  const refEvento      = doc(db, COLECCIONES.EVENTOS, eventoId);

  try {
    await updateDoc(refEvento, {
      [`asistentes.${usuarioActual.uid}`]: !estaConfirmado,
      asistentesCount: increment(estaConfirmado ? -1 : 1),
    });

    boton.classList.toggle('attending', !estaConfirmado);
    boton.textContent = !estaConfirmado ? '✅ Asistiré' : 'Voy a asistir';
    mostrarToast(
      !estaConfirmado ? '✅ ¡Confirmado! Nos vemos ahí 🙏' : 'Asistencia cancelada',
      !estaConfirmado ? 'exito' : 'info',
    );
  } catch (e) {
    console.error('[eventos] Error actualizando asistencia:', e);
    mostrarToast('❌ Error. Intenta de nuevo', 'error');
  }
}

// ── Renderizado ──────────────────────────────────────────────

function _renderizarTarjetaEvento(id, datos) {
  let dia = '?', mes = '---';
  try {
    const fechaObj = datos.fecha?.toDate ? datos.fecha.toDate() : new Date(datos.fechaISO || '');
    dia = fechaObj.getDate();
    mes = fechaObj.toLocaleDateString('es', { month: 'short' }).toUpperCase();
  } catch (e) {}

  const confirmado    = datos.asistentes?.[usuarioActual?.uid] || false;
  const totalAsistentes = datos.asistentesCount || 0;

  return `
    <div class="event-full-card">
      <div class="event-header-strip" style="background:${datos.color || 'linear-gradient(135deg,var(--blue),var(--blue3))'}">
        <div class="event-date-box">
          <div class="event-date-d">${dia}</div>
          <div class="event-date-m">${mes}</div>
        </div>
        <div class="event-hinfo">
          <div class="event-hname">${datos.nombre}</div>
          <div class="event-htype">${datos.tipo || ''}</div>
        </div>
      </div>
      <div class="event-body">
        <div class="event-meta">
          ${datos.hora  ? `<div class="event-meta-item">🕙 ${datos.hora}</div>` : ''}
          ${datos.lugar ? `<div class="event-meta-item">📍 ${datos.lugar}</div>` : ''}
          <div class="event-meta-item">👥 ${totalAsistentes} confirmados</div>
        </div>
        ${datos.desc ? `<div class="event-desc">${datos.desc}</div>` : ''}
        <button
          class="btn-asistir ${confirmado ? 'attending' : ''}"
          onclick="window._toggleAsistencia('${id}', this)">
          ${confirmado ? '✅ Asistiré' : 'Voy a asistir'}
        </button>
      </div>
    </div>`;
}

function _renderizarEventosFallback() {
  // Eventos estáticos mientras no haya datos en Firestore
  const eventosDemostracion = [
    { dia: '18', mes: 'JUL', nombre: 'Culto Dominical',    tipo: '🙏 Servicio Regular',    hora: '10:00 AM', lugar: 'Templo Principal', color: '' },
    { dia: '21', mes: 'JUL', nombre: 'Vigilia de Oración', tipo: '🔥 Noche de Poder',       hora: '10:00 PM', lugar: 'Templo Principal', color: 'linear-gradient(135deg,#0D2137,#1565C0)' },
    { dia: '25', mes: 'JUL', nombre: 'Reunión de Jóvenes', tipo: '✨ Ministerio Juvenil',    hora: '7:00 PM',  lugar: 'Salón Juvenil',    color: 'linear-gradient(135deg,#1565C0,#F9A825)' },
  ];

  return eventosDemostracion.map(ev => `
    <div class="event-full-card">
      <div class="event-header-strip" style="background:${ev.color || 'linear-gradient(135deg,var(--blue),var(--blue3))'}">
        <div class="event-date-box">
          <div class="event-date-d">${ev.dia}</div>
          <div class="event-date-m">${ev.mes}</div>
        </div>
        <div class="event-hinfo">
          <div class="event-hname">${ev.nombre}</div>
          <div class="event-htype">${ev.tipo}</div>
        </div>
      </div>
      <div class="event-body">
        <div class="event-meta">
          <div class="event-meta-item">🕙 ${ev.hora}</div>
          <div class="event-meta-item">📍 ${ev.lugar}</div>
        </div>
        <button class="btn-asistir" onclick="this.classList.toggle('attending');
          this.textContent=this.classList.contains('attending')?'✅ Asistiré':'Voy a asistir'">
          Voy a asistir
        </button>
      </div>
    </div>`).join('');
}

// Exponer al HTML
window._toggleAsistencia = toggleAsistencia;
