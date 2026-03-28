/**
 * ui.js
 * ─────────────────────────────────────────────
 * Utilidades de interfaz compartidas:
 *  - Toast (notificaciones)
 *  - Loader / Spinner
 *  - Navegación entre pantallas
 *  - Versículos del día
 *  - Formato de fechas y números
 *  - Helpers de DOM
 * ─────────────────────────────────────────────
 */

// ── VERSÍCULOS DEL DÍA ──────────────────────────────────────
// Rota por día de la semana (0=Domingo … 6=Sábado)
const VERSICULOS = [
  { texto: '"Todo lo puedo en Cristo que me fortalece."',               ref: '— Filipenses 4:13'  },
  { texto: '"De tal manera amó Dios al mundo que dio a su Hijo."',      ref: '— Juan 3:16'        },
  { texto: '"Jehová es mi pastor; nada me faltará."',                   ref: '— Salmos 23:1'      },
  { texto: '"El Señor es mi luz y mi salvación; ¿a quién temeré?"',     ref: '— Salmos 27:1'      },
  { texto: '"Confía en Jehová con todo tu corazón."',                   ref: '— Proverbios 3:5'   },
  { texto: '"Esfuérzate y sé valiente; no temas ni desmayes."',         ref: '— Josué 1:9'        },
  { texto: '"Buscad primeramente el reino de Dios y su justicia."',     ref: '— Mateo 6:33'       },
];

/**
 * mostrarVersiculoDelDia
 * Rellena los elementos #verse-text y #verse-ref en pantalla.
 */
export function mostrarVersiculoDelDia() {
  const hoy     = new Date().getDay();          // 0–6
  const versiculo = VERSICULOS[hoy % VERSICULOS.length];

  const elTexto = document.getElementById('verse-text');
  const elRef   = document.getElementById('verse-ref');
  if (elTexto) elTexto.textContent = versiculo.texto;
  if (elRef)   elRef.textContent   = versiculo.ref;
}

// ── TOAST (notificaciones de feedback) ─────────────────────
let _toastTimer = null;

/**
 * mostrarToast
 * Muestra una notificación temporal en la parte inferior.
 * @param {string} mensaje
 * @param {'info'|'exito'|'error'|'aviso'} tipo
 */
export function mostrarToast(mensaje, tipo = 'info') {
  const el = document.getElementById('toast');
  if (!el) return;

  el.textContent = mensaje;
  el.className   = 'toast toast--' + tipo;
  el.style.display = 'block';

  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3500);
}

// ── LOADER / SPINNER ────────────────────────────────────────
/**
 * mostrarLoader
 * Muestra un overlay de carga con mensaje.
 * @param {string} mensaje
 */
export function mostrarLoader(mensaje = 'Cargando...') {
  let el = document.getElementById('loader-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'loader-overlay';
    el.innerHTML = `<div class="loader-box"><div class="loader-spinner"></div><span id="loader-msg"></span></div>`;
    document.body.appendChild(el);
  }
  document.getElementById('loader-msg').textContent = mensaje;
  el.style.display = 'flex';
}

/**
 * ocultarLoader
 * Oculta el overlay de carga.
 */
export function ocultarLoader() {
  const el = document.getElementById('loader-overlay');
  if (el) el.style.display = 'none';
}

// ── NAVEGACIÓN ──────────────────────────────────────────────
/**
 * irA
 * Cambia la pantalla activa en la SPA.
 * @param {string} nombrePantalla - coincide con id="screen-{nombre}"
 */
export function irA(nombrePantalla) {
  // Ocultar todas las pantallas
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));

  // Mostrar la pantalla solicitada
  const pantalla = document.getElementById('screen-' + nombrePantalla);
  if (pantalla) pantalla.classList.add('active');

  // Actualizar estado activo del nav inferior
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.screen === nombrePantalla);
  });

  // Mostrar/ocultar nav inferior (no aparece en login ni registro)
  const pantallasConNav = ['home', 'eventos', 'oracion', 'chat', 'perfil',
                           'predicaciones', 'diezmos', 'biblioteca', 'ubicacion'];
  const navEl = document.getElementById('bottom-nav');
  if (navEl) {
    navEl.classList.toggle('visible', pantallasConNav.includes(nombrePantalla));
  }
}

// ── FORMATO DE DATOS ────────────────────────────────────────
/**
 * tiempoRelativo
 * Convierte una fecha a texto relativo ("Hace 5 min", "Ayer", etc.)
 * @param {Date} fecha
 * @returns {string}
 */
export function tiempoRelativo(fecha) {
  if (!fecha) return 'Reciente';
  const diffSeg = (Date.now() - fecha.getTime()) / 1000;

  if (diffSeg < 60)     return 'Ahora mismo';
  if (diffSeg < 3600)   return `Hace ${Math.floor(diffSeg / 60)} min`;
  if (diffSeg < 86400)  return `Hace ${Math.floor(diffSeg / 3600)} h`;
  if (diffSeg < 604800) return `Hace ${Math.floor(diffSeg / 86400)} días`;

  return fecha.toLocaleDateString('es-DO', { day: '2-digit', month: 'short' });
}

/**
 * formatearFecha
 * Formato legible para fechas de eventos.
 * @param {Date|null} fecha
 * @returns {string}
 */
export function formatearFecha(fecha) {
  if (!fecha) return '—';
  return fecha.toLocaleDateString('es-DO', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
}

/**
 * formatearHora
 * @param {Date|null} fecha
 * @returns {string}
 */
export function formatearHora(fecha) {
  if (!fecha) return '—';
  return fecha.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
}

// ── HELPERS DE DOM ──────────────────────────────────────────
/**
 * qs
 * Shorthand para document.querySelector
 * @param {string} selector
 * @returns {Element|null}
 */
export const qs = (selector) => document.querySelector(selector);

/**
 * qsAll
 * Shorthand para document.querySelectorAll
 * @param {string} selector
 * @returns {NodeList}
 */
export const qsAll = (selector) => document.querySelectorAll(selector);

/**
 * mostrarSiTieneRol
 * Muestra u oculta un elemento según si el rol actual está permitido.
 * @param {string} selectorElemento
 * @param {string[]} rolesPermitidos
 * @param {string} rolActual
 */
export function mostrarSiTieneRol(selectorElemento, rolesPermitidos, rolActual) {
  const el = qs(selectorElemento);
  if (el) el.style.display = rolesPermitidos.includes(rolActual) ? '' : 'none';
}

/**
 * generarPuntosCargando
 * HTML de animación de carga (3 puntos pulsantes).
 * @returns {string}
 */
export function generarPuntosCargando() {
  return '<div class="loading-dots"><span></span><span></span><span></span></div>';
}
