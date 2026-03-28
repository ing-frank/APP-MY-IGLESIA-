/**
 * predicaciones.js
 * ─────────────────────────────────────────────
 * Módulo de predicaciones y sermones:
 *  - Cargar predicaciones desde Firestore
 *  - Reproducir enlace externo (YouTube, Vimeo, etc.)
 *  - Contador de vistas
 *  - Compartir predicación
 *  - Admin puede subir desde su panel
 * ─────────────────────────────────────────────
 */

import {
  collection, getDocs, doc, updateDoc,
  query, orderBy, limit, increment,
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { db, COLECCIONES }                             from './firebase.js';
import { mostrarToast, generarPuntosCargando }         from './ui.js';

// Predicaciones estáticas de demostración
// Se muestran si Firestore no tiene datos todavía
const PREDICACIONES_DEMO = [
  {
    id:         null,
    titulo:     'Fe que Mueve Montañas',
    pastor:     'Pastor Juan Rodríguez',
    fecha:      '13 Jul 2025',
    cat:        'Domingo',
    badgeColor: '#F9A825',
    duracion:   '45:32',
    vistas:     '1.2K',
    emoji:      '🎙️',
    color:      'linear-gradient(135deg,#0D2137,#1565C0)',
    url:        '',
  },
  {
    id:         null,
    titulo:     'Generación de Propósito',
    pastor:     'Líder Carlos Ruiz',
    fecha:      '10 Jul 2025',
    cat:        'Jóvenes',
    badgeColor: '#4CAF50',
    duracion:   '38:15',
    vistas:     '856',
    emoji:      '🌿',
    color:      'linear-gradient(135deg,#1a3a1a,#2E7D32)',
    url:        '',
  },
  {
    id:         null,
    titulo:     'El Poder de la Oración',
    pastor:     'Invitado Especial',
    fecha:      '06 Jul 2025',
    cat:        'Especial',
    badgeColor: '#FF8F00',
    duracion:   '1:02:44',
    vistas:     '3.4K',
    emoji:      '🕯️',
    color:      'linear-gradient(135deg,#4a1a0a,#F9A825)',
    url:        '',
  },
  {
    id:         null,
    titulo:     'Gracia Inmerecida',
    pastor:     'Pastor Juan Rodríguez',
    fecha:      '06 Jul 2025',
    cat:        'Domingo',
    badgeColor: '#9C27B0',
    duracion:   '29:50',
    vistas:     '720',
    emoji:      '✨',
    color:      'linear-gradient(135deg,#1a0a4a,#7B1FA2)',
    url:        '',
  },
];

/**
 * cargarPredicaciones
 * Carga las predicaciones desde Firestore y las renderiza.
 * Si no hay datos, usa las de demostración.
 */
export async function cargarPredicaciones() {
  const contenedor = document.getElementById('pred-container');
  if (!contenedor) return;

  contenedor.innerHTML = generarPuntosCargando();

  try {
    const consulta = query(
      collection(db, COLECCIONES.PREDICACIONES),
      orderBy('fecha', 'desc'),
      limit(20),
    );

    const snapshot = await getDocs(consulta);

    if (snapshot.empty) {
      contenedor.innerHTML = PREDICACIONES_DEMO
        .map(p => _renderizarTarjetaPredicacion(p))
        .join('');
      return;
    }

    contenedor.innerHTML = snapshot.docs.map(d => {
      const datos = d.data();
      const fechaStr = datos.fecha?.toDate?.()?.toLocaleDateString('es-DO', {
        day: 'numeric', month: 'short', year: 'numeric',
      }) || datos.fechaTxt || '';

      return _renderizarTarjetaPredicacion({
        id:         d.id,
        titulo:     datos.titulo,
        pastor:     datos.pastor,
        fecha:      fechaStr,
        cat:        datos.cat || 'Sermón',
        badgeColor: datos.badgeColor || '#F9A825',
        duracion:   datos.duracion || '--:--',
        vistas:     datos.vistas || 0,
        emoji:      datos.emoji || '🎙️',
        color:      datos.color || 'linear-gradient(135deg,#0D2137,#1565C0)',
        url:        datos.url || '',
        descripcion:datos.descripcion || '',
      });
    }).join('');

  } catch (e) {
    console.error('[predicaciones] Error cargando:', e);
    // Fallback a demo si hay error
    contenedor.innerHTML = PREDICACIONES_DEMO
      .map(p => _renderizarTarjetaPredicacion(p))
      .join('');
  }
}

/**
 * abrirPredicacion
 * Abre el enlace de la predicación y registra la vista.
 * @param {string|null} predicacionId - null para las de demostración
 * @param {string} url
 * @param {string} titulo
 */
export async function abrirPredicacion(predicacionId, url, titulo) {
  if (url && url.startsWith('http')) {
    // Registrar vista en Firestore (solo si tiene ID real)
    if (predicacionId) {
      try {
        await updateDoc(doc(db, COLECCIONES.PREDICACIONES, predicacionId), {
          vistas: increment(1),
        });
      } catch (e) {
        // No bloquear la apertura si falla el contador
        console.warn('[predicaciones] No se pudo registrar la vista');
      }
    }
    window.open(url, '_blank');
  } else {
    mostrarToast('🎧 "' + titulo + '" — Enlace no disponible todavía', 'aviso');
  }
}

/**
 * compartirPredicacion
 * Abre el diálogo nativo de compartir o copia el link.
 * @param {string} titulo
 * @param {string} pastor
 * @param {string} url
 */
export async function compartirPredicacion(titulo, pastor, url) {
  const texto = `🎧 "${titulo}" — ${pastor}\n${url || 'Mi Iglesia App'}`;

  if (navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url: url || window.location.href });
    } catch (e) {
      // El usuario canceló
    }
  } else {
    await navigator.clipboard.writeText(texto);
    mostrarToast('📋 Link copiado al portapapeles', 'exito');
  }
}

// ── Renderizado ──────────────────────────────────────────────

function _renderizarTarjetaPredicacion(p) {
  const idAttr  = p.id || 'null';
  const urlAttr = (p.url || '').replace(/'/g, "\\'");

  return `
    <div class="pred-full-card">
      <div
        class="pred-thumb-full"
        style="background:${p.color}"
        onclick="window._abrirPred('${idAttr}','${urlAttr}','${p.titulo}')">
        ${p.emoji}
        <div class="pred-play-overlay">▶</div>
        <div class="pred-duration">${p.duracion}</div>
      </div>
      <div class="pred-body">
        <div class="pred-cat-row">
          <span class="pred-cat-badge" style="background:${p.badgeColor}">${p.cat}</span>
          <span class="pred-views">${p.vistas} vistas</span>
        </div>
        <div class="pred-full-title">${p.titulo}</div>
        <div class="pred-full-pastor">${p.pastor} • ${p.fecha}</div>
        ${p.descripcion ? `<div style="font-size:11px;color:var(--gray);margin-top:6px;line-height:1.4">${p.descripcion}</div>` : ''}
        <div style="display:flex;gap:8px;margin-top:10px">
          <button
            class="btn-submit"
            style="flex:1;padding:10px;font-size:12px"
            onclick="window._abrirPred('${idAttr}','${urlAttr}','${p.titulo}')">
            ▶ Ver predicación
          </button>
          <button
            class="btn-pray"
            style="padding:8px 12px"
            onclick="window._compartirPred('${p.titulo}','${p.pastor}','${urlAttr}')">
            📤 Compartir
          </button>
        </div>
      </div>
    </div>`;
}

// Exponer al HTML
window._abrirPred      = abrirPredicacion;
window._compartirPred  = compartirPredicacion;
