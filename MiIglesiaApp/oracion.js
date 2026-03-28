/**
 * oracion.js
 * ─────────────────────────────────────────────
 * Módulo de peticiones de oración:
 *  - Cargar peticiones en tiempo real (Firestore onSnapshot)
 *  - Enviar nueva petición (anónima o con nombre)
 *  - Marcar "Estoy orando" / dejar de orar (con contador real)
 *  - Solo miembros autenticados pueden orar
 * ─────────────────────────────────────────────
 */

import {
  collection, addDoc, onSnapshot, doc, updateDoc,
  query, orderBy, limit, serverTimestamp, increment,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { db, COLECCIONES }                    from './firebase.js';
import { usuarioActual }                      from './auth.js';
import { mostrarToast, tiempoRelativo, generarPuntosCargando } from './ui.js';

// Cancelar la suscripción activa al salir de la pantalla
let _cancelarEscuchaPeticiones = null;

/**
 * iniciarEscuchaPeticiones
 * Suscribe a Firestore en tiempo real y renderiza las peticiones.
 * Llama a esto cada vez que el usuario entra a la pantalla de oración.
 */
export function iniciarEscuchaPeticiones() {
  const contenedor = document.getElementById('peticiones-container');
  if (!contenedor) return;

  contenedor.innerHTML = generarPuntosCargando();

  // Cancelar suscripción anterior si existe
  if (_cancelarEscuchaPeticiones) {
    _cancelarEscuchaPeticiones();
  }

  const consulta = query(
    collection(db, COLECCIONES.PETICIONES),
    orderBy('fecha', 'desc'),
    limit(30),
  );

  _cancelarEscuchaPeticiones = onSnapshot(consulta, (snapshot) => {
    if (snapshot.empty) {
      contenedor.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🙏</div>
          <div class="empty-text">Sé el primero en compartir una petición</div>
        </div>`;
      return;
    }

    contenedor.innerHTML = snapshot.docs
      .map(d => _renderizarTarjetaPeticion(d.id, d.data()))
      .join('');

  }, (error) => {
    console.error('[oracion] Error escuchando peticiones:', error);
    contenedor.innerHTML = '<p style="text-align:center;padding:20px;color:var(--gray)">Error cargando peticiones</p>';
  });
}

/**
 * detenerEscuchaPeticiones
 * Cancela la suscripción. Úsalo al navegar fuera de la pantalla.
 */
export function detenerEscuchaPeticiones() {
  if (_cancelarEscuchaPeticiones) {
    _cancelarEscuchaPeticiones();
    _cancelarEscuchaPeticiones = null;
  }
}

/**
 * enviarPeticion
 * Guarda una nueva petición en Firestore.
 * Valida que el texto no esté vacío.
 */
export async function enviarPeticion() {
  const inputNombre = document.getElementById('oracion-nombre');
  const inputTexto  = document.getElementById('oracion-texto');
  const checkAnonimo= document.getElementById('oracion-anonimo');
  const btnEnviar   = document.getElementById('btn-peticion');
  const errorEl     = document.getElementById('oracion-error');

  const texto   = inputTexto?.value.trim();
  const esAnonimo = checkAnonimo?.checked || false;

  if (!texto) {
    if (errorEl) errorEl.textContent = 'Escribe tu petición antes de enviar';
    return;
  }

  if (errorEl) errorEl.textContent = '';
  if (btnEnviar) { btnEnviar.disabled = true; btnEnviar.textContent = 'Enviando...'; }

  try {
    const nombreAMostrar = esAnonimo
      ? 'Anónimo'
      : (inputNombre?.value.trim() || usuarioActual?.displayName || 'Hermano/a');

    await addDoc(collection(db, COLECCIONES.PETICIONES), {
      nombre:        nombreAMostrar,
      texto,
      anonimo:       esAnonimo,
      avatar:        esAnonimo ? '🙏' : '✝️',
      uid:           usuarioActual?.uid || 'anonimo',
      fecha:         serverTimestamp(),
      oradoresCount: 0,
      oradores:      {},   // { [uid]: true }
    });

    // Limpiar formulario
    if (inputTexto)  inputTexto.value  = '';
    if (inputNombre) inputNombre.value = '';
    if (checkAnonimo) checkAnonimo.checked = false;

    mostrarToast('🙏 Petición enviada. ¡La iglesia ora por ti!', 'exito');

  } catch (e) {
    console.error('[oracion] Error enviando petición:', e);
    mostrarToast('❌ Error al enviar. Intenta de nuevo', 'error');
  } finally {
    if (btnEnviar) { btnEnviar.disabled = false; btnEnviar.textContent = '🙏 Enviar Petición'; }
  }
}

/**
 * toggleOrar
 * Alterna el estado de oración del usuario en una petición.
 * Actualiza el contador en Firestore.
 * @param {string} peticionId
 * @param {HTMLElement} boton
 */
export async function toggleOrar(peticionId, boton) {
  if (!usuarioActual) {
    mostrarToast('⚠️ Inicia sesión para unirte en oración', 'aviso');
    return;
  }

  const estaOrando = boton.classList.contains('praying');
  const refPeticion = doc(db, COLECCIONES.PETICIONES, peticionId);

  try {
    await updateDoc(refPeticion, {
      [`oradores.${usuarioActual.uid}`]: !estaOrando,
      oradoresCount: increment(estaOrando ? -1 : 1),
    });

    // Actualizar UI inmediatamente (onSnapshot lo confirma después)
    boton.classList.toggle('praying', !estaOrando);
    boton.textContent = !estaOrando ? '🙏 Orando' : '🙏 Orar por esto';

    mostrarToast(
      !estaOrando ? '🙏 Uniéndote en oración...' : 'Dejaste de orar por esta petición',
      !estaOrando ? 'exito' : 'info',
    );
  } catch (e) {
    console.error('[oracion] Error actualizando oración:', e);
    mostrarToast('❌ Error. Intenta de nuevo', 'error');
  }
}

// ── Funciones privadas de renderizado ───────────────────────

/**
 * _renderizarTarjetaPeticion
 * Genera el HTML de una tarjeta de petición.
 * @param {string} id
 * @param {Object} datos
 * @returns {string}
 */
function _renderizarTarjetaPeticion(id, datos) {
  const estaOrando  = datos.oradores?.[usuarioActual?.uid] || false;
  const totalOrando = datos.oradoresCount || 0;
  const tiempo      = datos.fecha?.toDate ? tiempoRelativo(datos.fecha.toDate()) : 'Reciente';

  return `
    <div class="peticion-card">
      <div class="peticion-header">
        <div class="peticion-avatar">${datos.avatar || '🙏'}</div>
        <div>
          <div class="peticion-name">${datos.nombre || 'Hermano/a'}</div>
          <div class="peticion-time">${tiempo}</div>
        </div>
      </div>
      <div class="peticion-text">"${datos.texto}"</div>
      <div class="peticion-footer">
        <button
          class="btn-pray ${estaOrando ? 'praying' : ''}"
          data-id="${id}"
          onclick="window._toggleOrar('${id}', this)">
          🙏 ${estaOrando ? 'Orando' : 'Orar por esto'}
        </button>
        <span class="peticion-count">
          ${totalOrando} persona${totalOrando !== 1 ? 's' : ''} orando
        </span>
      </div>
    </div>`;
}

// Exponer al HTML (necesario porque el onclick es inline)
window._toggleOrar = toggleOrar;
