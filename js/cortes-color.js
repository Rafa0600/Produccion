// Lista de cortes con círculo de color: rojo = en el local, amarillo = en el taller, verde = ya entregado.
// Tocar despliega el detalle (sin salir de la página); tocar de nuevo lo cierra.
// Mantener apretado abre el PDF del corte (link de Drive).
import { esc, pesos, numero, fechaAR, nCorte } from './util.js';
import { aviso, icono } from './ui.js';
import { puede } from './nucleo.js';
import { formCorte, formRecepcion } from './formularios.js';

export const COLOR = { local: 'rojo', pendiente: 'amarillo', finalizado: 'verde', anulado: 'gris' };
export const TEXTO_ESTADO = { local: 'En el local', pendiente: 'En el taller', finalizado: 'Entregado', anulado: 'Anulado' };
export const punto = (estado) => `<span class="punto ${COLOR[estado] || 'gris'}" title="${TEXTO_ESTADO[estado] || ''}"></span>`;

/** Leyenda de los colores, para poner arriba de la lista. */
export const leyendaColores = () => `<div class="leyenda-colores">
  <span>${punto('local')} En el local</span><span>${punto('pendiente')} En el taller</span><span>${punto('finalizado')} Entregado</span></div>`;

// PDF del corte: el link pegado a mano, o el de la carpeta "PDF de Remitos" (por número, sin la letra),
// y si todavía no está en el índice, la búsqueda de ese número en Drive.
export function urlPdf(c) {
  if (c.pdf_url) return c.pdf_url;
  if (c.pdf_drive) return `https://drive.google.com/file/d/${encodeURIComponent(c.pdf_drive)}/view`;
  return `https://drive.google.com/drive/search?q=${encodeURIComponent(`#${c.numero}`)}`;
}
const tienePdf = (c) => !!(c.pdf_url || c.pdf_drive);

function detalle(c) {
  const fila = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const dias = c.fecha_envio ? Math.round((Date.now() - new Date(c.fecha_envio + 'T12:00:00')) / 864e5) : null;
  return `<dl class="det-grid">
      ${fila('Estado', `${punto(c.estado)} ${TEXTO_ESTADO[c.estado]}`)}
      ${fila('Taller', c.en_local ? '<span class="muted">Todavía en el local</span>' : `<a href="#/talleres/${c.taller_id}">${esc(c.taller_nombre)}</a>`)}
      ${fila('Modelo', esc(c.articulo_nombre))}
      ${fila('Cantidad', `${numero(c.cantidad)} prendas`)}
      ${fila('Precio x unidad', pesos(c.precio_unitario))}
      ${fila('Total', `<b>${pesos(c.total)}</b>`)}
      ${c.en_local ? '' : fila('Lo llevaron el', c.fecha_envio ? `${fechaAR(c.fecha_envio)}${c.estado === 'pendiente' && dias !== null ? ` <span class="muted">(hace ${dias} ${dias === 1 ? 'día' : 'días'})</span>` : ''}` : '<span class="muted">sin fecha</span>')}
      ${c.en_local ? '' : fila('Ya trajo', `${numero(c.recibido)} de ${numero(c.cantidad)}${c.pendiente ? ` · <b>faltan ${numero(c.pendiente)}</b>` : ''}`)}
      ${c.ultima_recepcion ? fila('Última entrega', fechaAR(c.ultima_recepcion)) : ''}
      ${c.observaciones ? `<div class="ancho"><dt>Observaciones</dt><dd>${esc(c.observaciones)}</dd></div>` : ''}
    </dl>
    <div class="det-acc">
      ${puede('operador') && c.estado === 'pendiente' ? `<button class="btn btn-ok" data-b="recibir">${icono('recepcion')} Recibir prendas</button>` : ''}
      ${puede('operador') && c.estado === 'local' ? `<button class="btn btn-primario" data-b="editar">🚚 Llevar a un taller</button>` : ''}
      <a class="btn" href="${esc(urlPdf(c))}" target="_blank" rel="noopener noreferrer">📄 ${tienePdf(c) ? 'Ver PDF' : 'Buscar PDF en Drive'}</a>
      ${puede('operador') && c.estado !== 'anulado' ? `<button class="btn" data-b="editar">${icono('editar')} Editar</button>` : ''}
      <a class="btn" href="#/cortes/${c.id}">Ver todo</a>
    </div>`;
}

/**
 * Dibuja la lista. op: { conTaller (muestra el taller a la derecha), estilo: 'renglon' | 'tarjeta', alCambiar() }
 */
export function montarCortesColor(cont, cortes, op = {}) {
  const estilo = op.estilo || 'renglon';
  if (!cortes.length) { cont.innerHTML = `<div class="vacio">${op.vacio || 'No hay cortes para mostrar.'}</div>`; return; }
  const estadoTxt = (c) => `${TEXTO_ESTADO[c.estado]}${c.estado === 'pendiente' && c.recibido ? ` · faltan ${numero(c.pendiente)}` : ''}`;
  cont.innerHTML = `<div class="cc-lista ${estilo === 'tarjeta' ? 'tarj' : 'renglon'}">${cortes.map((c, i) => estilo === 'tarjeta' ? `
    <div class="cc-item ${COLOR[c.estado]}" data-i="${i}">
      <button type="button" class="cc-cab">
        <span class="cc-num">${nCorte(c.numero, c.parte)}</span>
        <span class="cc-medio"><span class="cc-art">${esc(c.articulo_nombre)}</span>
          <span class="cc-nums">${numero(c.cantidad)} u. × ${pesos(c.precio_unitario)} = <b>${pesos(c.total)}</b></span>
          <span class="cc-estado">${punto(c.estado)} ${estadoTxt(c)}</span></span>
        <span class="cc-chev">›</span>
      </button>
      <div class="cc-det" hidden></div>
    </div>` : `
    <div class="cc-item ${COLOR[c.estado]}" data-i="${i}">
      <button type="button" class="cc-cab">
        <span class="cc-num">${nCorte(c.numero, c.parte)}</span>
        <span class="cc-medio"><span class="cc-art">${esc(c.articulo_nombre)}</span>
          <span class="cc-estado">${punto(c.estado)} ${estadoTxt(c)}${op.conTaller && !c.en_local ? ` · <b>${esc(c.taller_nombre)}</b>` : ''}</span></span>
        <span class="cc-chev">›</span>
      </button>
      <div class="cc-det" hidden></div>
    </div>`).join('')}</div>`;

  // Tocar = abrir/cerrar · mantener apretado = PDF
  let timer = null, largo = false, x0 = 0, y0 = 0;
  const item = (e) => e.target.closest('.cc-item');
  cont.onpointerdown = (e) => {
    const it = item(e);
    if (!it || !e.target.closest('.cc-cab')) return;
    largo = false; x0 = e.clientX; y0 = e.clientY;
    clearTimeout(timer);
    timer = setTimeout(() => { largo = true; it.classList.add('apretado'); navigator.vibrate?.(30); }, 500);
  };
  const cancelar = () => { clearTimeout(timer); cont.querySelectorAll('.apretado').forEach((x) => x.classList.remove('apretado')); };
  cont.onpointermove = (e) => { if (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10) { cancelar(); largo = false; } };
  cont.onpointercancel = () => { cancelar(); largo = false; };
  cont.onpointerup = (e) => {
    clearTimeout(timer);
    if (!largo) return;
    cancelar();
    const c = cortes[+item(e)?.dataset.i];
    if (!c) return;
    if (!tienePdf(c)) aviso(`Buscando el PDF del corte ${c.numero} en Drive…`);
    window.open(urlPdf(c), '_blank', 'noopener');
  };
  cont.oncontextmenu = (e) => { if (e.target.closest('.cc-cab')) e.preventDefault(); };
  cont.onclick = async (e) => {
    const it = item(e);
    if (!it) return;
    const c = cortes[+it.dataset.i];
    const b = e.target.closest('[data-b]')?.dataset.b;
    if (b === 'recibir') { if (await formRecepcion(c)) op.alCambiar?.(); return; }
    if (b === 'editar') { if (await formCorte(c)) op.alCambiar?.(); return; }
    if (!e.target.closest('.cc-cab')) return;
    if (largo) { largo = false; return; } // fue un apretón largo: no abrir/cerrar
    const det = it.querySelector('.cc-det');
    const abrir = det.hidden;
    if (!op.variosAbiertos) cont.querySelectorAll('.cc-item.abierto').forEach((x) => { x.classList.remove('abierto'); x.querySelector('.cc-det').hidden = true; });
    if (abrir) { det.innerHTML = detalle(c); det.hidden = false; it.classList.add('abierto'); }
  };
}
