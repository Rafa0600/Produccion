// Componentes de interfaz: avisos, modales, confirmaciones, tablas, íconos.
import { esc, numero } from './util.js';

// ── Íconos (SVG trazo) ──
const P = {
  panel: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  taller: 'M3 21V9l6-4v4l6-4v4l6-4v16H3zM7 17h2m4 0h2',
  articulo: 'M8 3 4 6v4l3-1v12h10V9l3 1V6l-4-3a4 4 0 0 1-8 0z',
  corte: 'M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8.6 7.6 20 19M8.6 16.4 20 5',
  recepcion: 'M21 8 12 3 3 8v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8',
  cuenta: 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h5',
  pago: 'M2 7h20v12H2zM2 11h20M6 15h4',
  usuarios: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm13 10v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  config: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  auditoria: 'M12 8v4l3 3M3.05 11a9 9 0 1 1 .5 4M3 4v5h5',
  mas: 'M12 5v14M5 12h14',
  descargar: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  imprimir: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  editar: 'M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  borrar: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  cerrar: 'M18 6 6 18M6 6l12 12',
  volver: 'M15 18l-6-6 6-6',
  ayuda: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
};
export function icono(nombre) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[nombre] || ''}"/></svg>`;
}

// ── Avisos ──
export function aviso(texto, tipo = '') {
  const el = document.createElement('div');
  el.className = 'aviso ' + tipo;
  el.textContent = texto;
  document.getElementById('avisos').appendChild(el);
  setTimeout(() => el.remove(), tipo === 'error' ? 6000 : 3200);
}

// ── Modal ──
/**
 * abrirModal({ titulo, cuerpo, ancho, textoOk, claseOk, sinOk, alAbrir(el), alEnviar(form, el) })
 * alEnviar puede lanzar Error → se muestra en el modal. Si devuelve false, el modal no se cierra.
 */
export function abrirModal({ titulo, cuerpo, ancho = false, textoOk = 'Guardar', claseOk = 'btn-primario', sinOk = false, textoCancelar = 'Cancelar', alAbrir, alEnviar, alCerrar }) {
  const fondo = document.createElement('div');
  fondo.className = 'modal-fondo';
  fondo.innerHTML = `
    <form class="modal ${ancho ? 'ancho' : ''}" novalidate>
      <div class="modal-cab"><h3>${esc(titulo)}</h3>
        <button type="button" class="btn-icono" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button></div>
      <div class="modal-cuerpo"><div class="error-form" hidden></div>${cuerpo}</div>
      <div class="modal-pie">
        <button type="button" class="btn" data-cerrar>${esc(textoCancelar)}</button>
        ${sinOk ? '' : `<button type="submit" class="btn ${claseOk}">${esc(textoOk)}</button>`}
      </div>
    </form>`;
  document.getElementById('modales').appendChild(fondo);
  const form = fondo.querySelector('form');
  const errEl = fondo.querySelector('.error-form');
  const cerrar = () => { fondo.remove(); document.removeEventListener('keydown', tecla); alCerrar?.(); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  document.addEventListener('keydown', tecla);
  fondo.addEventListener('mousedown', (e) => { if (e.target === fondo) fondo.dataset.down = '1'; });
  fondo.addEventListener('mouseup', (e) => { if (e.target === fondo && fondo.dataset.down) cerrar(); delete fondo.dataset.down; });
  fondo.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!alEnviar) return cerrar();
    const btn = form.querySelector('button[type=submit]');
    errEl.hidden = true;
    btn.disabled = true;
    try {
      const r = await alEnviar(form, fondo);
      if (r !== false) cerrar();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
      errEl.scrollIntoView({ block: 'nearest' });
    } finally {
      btn.disabled = false;
    }
  });
  alAbrir?.(fondo);
  const primero = form.querySelector('input:not([type=hidden]):not([readonly]), select, textarea');
  if (primero && window.matchMedia('(min-width: 641px)').matches) setTimeout(() => primero.focus(), 30);
  return { cerrar, el: fondo };
}

export function confirmar({ titulo, mensaje, textoOk = 'Confirmar', peligro = false, pedirMotivo = false, etiquetaMotivo = 'Motivo' }) {
  return new Promise((resolver) => {
    let resuelto = false;
    abrirModal({
      titulo,
      cuerpo: `<p>${mensaje}</p>${pedirMotivo ? `<div class="campo"><label>${esc(etiquetaMotivo)} *</label><textarea name="motivo" required maxlength="500"></textarea></div>` : ''}`,
      textoOk,
      claseOk: peligro ? 'btn-peligro-lleno' : 'btn-primario',
      alEnviar: (form) => {
        if (pedirMotivo) {
          const m = form.motivo.value.trim();
          if (!m) throw new Error(`Ingresá el ${etiquetaMotivo.toLowerCase()}.`);
          resuelto = true; resolver(m);
        } else { resuelto = true; resolver(true); }
      },
      alCerrar: () => { if (!resuelto) resolver(null); },
    });
  });
}

// ── Estados ──
export const cargando = (txt = 'Cargando…') => `<div class="cargando"><div class="spinner"></div>${esc(txt)}</div>`;
const NOMBRES_ESTADO = { local: 'Sin asignar', asignado: 'Asignado, no se lo llevó', pendiente: 'En el taller', finalizado: 'Entregado', anulado: 'Anulado' };
export const etqEstado = (e) => `<span class="etq etq-${e}">${NOMBRES_ESTADO[e] || esc(e)}</span>`;
export const etqActivo = (a) => (a ? '<span class="etq etq-activo">Activo</span>' : '<span class="etq etq-inactivo">Inactivo</span>');
export const NOMBRE_TIPO = { envio: 'Corte mandado', recepcion: 'Prendas recibidas', pago: 'Pago', ajuste_pos: 'Ajuste que suma', ajuste_neg: 'Ajuste que resta' };
/** Qué significa un saldo, en palabras. */
export const queSaldo = (s) => (s > 0 ? 'Le debés al taller' : s < 0 ? 'El taller le debe a MIKRA' : 'Al día, no se debe nada');
export const etqTipo = (t) => `<span class="etq etq-${t}">${NOMBRE_TIPO[t] || esc(t)}</span>`;

export function progreso(recibido, cantidad) {
  const pct = cantidad ? Math.min(100, Math.round((recibido / cantidad) * 100)) : 0;
  return `<div class="progreso ${pct >= 100 ? 'completo' : ''}"><span style="width:${pct}%"></span></div>
    <div class="progreso-txt">${numero(recibido)} / ${numero(cantidad)} (${pct}%)</div>`;
}

// ── Tabla ordenable ──
/**
 * montarTabla(contenedor, columnas, filas, opciones)
 * columna: { titulo, campo, render(f), clase, orden: (f)=>valor | false, ancho }
 * opciones: { vacio, href(f), pie (html), acciones: { nombre: (fila) => {} }, claseFila(f), orden: {col, dir} }
 */
export function montarTabla(cont, columnas, filas, op = {}) {
  let orden = op.orden || null;
  const dibujar = () => {
    let lista = filas;
    if (orden) {
      const col = columnas[orden.col];
      const val = typeof col.orden === 'function' ? col.orden : (f) => f[col.campo];
      lista = [...filas].sort((a, b) => {
        const x = val(a), y = val(b);
        const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'es', { numeric: true });
        return orden.dir === 'asc' ? r : -r;
      });
    }
    if (!lista.length) { cont.innerHTML = `<div class="vacio">${op.vacio || 'No hay datos para mostrar.'}</div>`; return; }
    if (op.tarjeta && esCelular()) {
      // Celular: cada fila es una tarjeta simple (título, detalle y monto).
      cont.innerHTML = `<div class="tjs">${lista.map((f) => {
        const href = op.href ? op.href(f) : null;
        const clic = href || op.alTocar;
        return `<div class="tj ${clic ? 'clic' : ''} ${op.claseFila ? op.claseFila(f) : ''}" ${href ? `data-href="${esc(href)}"` : ''} data-idx="${filas.indexOf(f)}">${op.tarjeta(f)}${clic && !op.sinFlecha ? '<span class="tj-flecha">›</span>' : ''}</div>`;
      }).join('')}</div>${op.pieTarjeta ? `<div class="tj-pie">${op.pieTarjeta}</div>` : ''}`;
      return;
    }
    cont.innerHTML = `<div class="tabla-envoltura"><table class="tabla responsive">
      <thead><tr>${columnas.map((c, i) => {
        const ord = c.orden !== false;
        const fl = orden && orden.col === i ? `<span class="flecha">${orden.dir === 'asc' ? '▲' : '▼'}</span>` : '';
        return `<th class="${c.clase || ''} ${ord ? 'ordenable' : ''}" ${ord ? `data-col="${i}"` : ''}>${esc(c.titulo)}${fl}</th>`;
      }).join('')}</tr></thead>
      <tbody>${lista.map((f, idx) => {
        const href = op.href ? op.href(f) : null;
        return `<tr class="${href || op.alTocar ? 'clic' : ''} ${op.claseFila ? op.claseFila(f) : ''}" ${href ? `data-href="${esc(href)}"` : ''} data-idx="${filas.indexOf(f)}">
          ${columnas.map((c) => `<td class="${c.clase || ''}" data-label="${esc(c.titulo)}">${c.render ? c.render(f, idx) : esc(f[c.campo])}</td>`).join('')}</tr>`;
      }).join('')}</tbody>
      ${op.pie ? `<tfoot>${op.pie}</tfoot>` : ''}
    </table></div>`;
  };
  dibujar();
  cont.onclick = (e) => {
    const th = e.target.closest('th[data-col]');
    if (th) {
      const col = +th.dataset.col;
      orden = orden && orden.col === col ? { col, dir: orden.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'asc' };
      return dibujar();
    }
    const btn = e.target.closest('[data-accion]');
    if (btn) {
      e.stopPropagation();
      const tr = btn.closest('[data-idx]');
      const f = filas[+tr.dataset.idx];
      op.acciones?.[btn.dataset.accion]?.(f, btn);
      return;
    }
    if (e.target.closest('a, button, input, select')) return;
    if (op.alTocar) { const r = e.target.closest('[data-idx]'); if (r) return op.alTocar(filas[+r.dataset.idx]); }
    const tr = e.target.closest('[data-href]');
    if (tr) location.hash = tr.dataset.href;
  };
  // Si se gira el celular o se agranda la ventana, se vuelve a dibujar (tabla ↔ tarjetas).
  if (op.tarjeta) {
    const mq = matchMedia(MQ_CELULAR);
    const cambio = () => { if (!cont.isConnected) return mq.removeEventListener('change', cambio); dibujar(); };
    mq.addEventListener('change', cambio);
  }
}

/** Contenido de una tarjeta de lista (celular): título, detalle, monto a la derecha. */
export function tj({ tit, sub = '', extra = '', der, derSub = '', claseDer = '', ico = '' }) {
  return `${ico}<div class="tj-ppal"><div class="tj-tit">${tit}</div>${sub ? `<div class="tj-sub">${sub}</div>` : ''}${extra}</div>` +
    (der !== undefined && der !== '' ? `<div class="tj-der"><div class="tj-monto ${claseDer}">${der}</div>${derSub ? `<div class="tj-chico">${derSub}</div>` : ''}</div>` : '');
}

const MQ_CELULAR = '(max-width: 860px)';
export const esCelular = () => matchMedia(MQ_CELULAR).matches;

/** Construye <option> a partir de una lista */
export function opciones(lista, valor, { vacio, val = (x) => x.id, txt = (x) => x.nombre } = {}) {
  return (vacio !== undefined ? `<option value="">${esc(vacio)}</option>` : '') +
    lista.map((x) => `<option value="${esc(val(x))}" ${String(val(x)) === String(valor ?? '') ? 'selected' : ''}>${esc(txt(x))}</option>`).join('');
}
