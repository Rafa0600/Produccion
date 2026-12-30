// Lista de cortes con círculo de color: rojo = en el local, amarillo = en el taller, verde = ya entregado.
// Tocar despliega el detalle (sin salir de la página); tocar de nuevo lo cierra.
// Mantener apretado abre el PDF del corte (link de Drive).
import { api, esc, pesos, numero, fechaAR, nCorte, hoyISO, conPuntos, leerEntero } from './util.js';
import { aviso, icono, abrirModal, confirmar } from './ui.js';
import { puede } from './nucleo.js';
import { formCorte, formRecepcion } from './formularios.js';
import { elegirArticulos, dividirCorte } from './partes.js';

const notaChica = (c) => (c.observaciones ? `<span class="cc-nota-chica">📝 ${esc(c.observaciones)}</span>` : '');

// 📝 Nota del corte: se ve en la lista y arriba del detalle.
export function editarNota(c) {
  return new Promise((resolver) => abrirModal({
    titulo: `📝 Nota del corte ${nCorte(c.numero, c.parte)}`,
    cuerpo: `<div class="campo"><textarea name="nota" rows="5" maxlength="2000" placeholder="Ej.: le falta el elástico, viene el viernes, cobrar aparte los retazos…">${esc(c.observaciones || '')}</textarea>
      <span class="ayuda">Se ve en la lista y arriba del corte. Dejala vacía para borrarla.</span></div>`,
    alAbrir: (el) => el.querySelector('textarea').focus(),
    alEnviar: async (f) => { await api(`/cortes/${c.id}/nota`, { method: 'PUT', body: { nota: f.nota.value } }); aviso('Nota guardada.', 'ok'); resolver(true); },
    alCerrar: () => resolver(false),
  }));
}

// 🕘 Historial de cambios de ese corte (quién, qué y cuándo).
export async function verHistorial(c) {
  let filas = [];
  try { filas = (await api(`/cortes/${c.id}/historial`)).filas; } catch (e) { aviso(e.message, 'error'); return; }
  const cuando = (f) => { const d = new Date(f.replace(' ', 'T') + 'Z'); return isNaN(d) ? f : d.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  abrirModal({
    titulo: `🕘 Historial del corte ${nCorte(c.numero, c.parte)}`, ancho: true, sinOk: true, textoCancelar: 'Cerrar',
    cuerpo: filas.length ? `<ol class="hist">${filas.map((f) => `<li><span class="hist-cuando">${esc(cuando(f.fecha))} · <b>${esc(f.usuario || '—')}</b></span>${esc(f.accion)}</li>`).join('')}</ol>`
      : '<p class="muted">Todavía no hay cambios registrados de este corte.</p>',
  });
}

// ✂️ Dividir: trae los artículos del Excel de ese corte y las letras ya usadas, abre la ventana y guarda.
export async function accionDividir(c) {
  let filas = [];
  try { filas = (await api(`/cortes/${c.id}/talles`)).filas; } catch { filas = []; }
  let usadas = [];
  try { usadas = (await api('/cortes', { query: { q: String(c.numero), estado: 'todos' } })).cortes.filter((x) => x.numero === c.numero && x.id !== c.id).map((x) => x.parte); } catch { usadas = []; }
  const partes = await dividirCorte(c, filas, usadas);
  if (!partes) return false;
  try {
    const r = await api(`/cortes/${c.id}/dividir`, { method: 'POST', body: { partes } });
    cacheTalles.delete(c.id);
    aviso(`Listo: ${r.partes.join(', ')}.`, 'ok');
    return true;
  } catch (e) { aviso(e.message, 'error'); return false; }
}

// Asignado = ya tiene taller pero todavía no se lo llevaron (previo 1: falta cortar · 2: ya cortado).
export const textoAsignado = (c) => (c.previo === 2 ? '✂️ Cortado · falta llevarlo' : '📐 Falta cortar');
export const cantidadTxt = (c) => (c.sin_cantidad ? 'cantidad a confirmar' : `${numero(c.cantidad)} prendas`);

// 🚚 Se lo llevó: fecha + cantidad real. Si el Excel trae varios artículos, se tildan los que se lleva y suma solo.
export function seLoLlevo(c) {
  return new Promise((resolver) => abrirModal({
    titulo: `🚚 ${c.taller_nombre} se lleva el ${nCorte(c.numero, c.parte)}`, textoOk: 'Listo, se lo llevó',
    cuerpo: `<p style="margin-top:0"><b>${esc(c.articulo_nombre)}</b></p>
      <div class="campo"><label>¿Qué día?</label><input type="date" name="fecha" required value="${hoyISO()}" max="${hoyISO()}"></div>
      <div data-arts></div>
      <div class="campo"><label>Cantidad de prendas</label><input name="cantidad" inputmode="numeric" data-miles autocomplete="off" required value="${c.sin_cantidad ? '' : conPuntos(c.cantidad)}" placeholder="Ej: 1.500"></div>`,
    alAbrir: async (el) => {
      if (!c.sin_cantidad) return;
      try {
        const d = await api(`/cortes/${c.id}/talles`);
        const m = new Map(); for (const f of d.filas) m.set(f.articulo, (m.get(f.articulo) || 0) + f.u);
        if (!m.size) return;
        const box = el.querySelector('[data-arts]'), cant = el.querySelector('[name=cantidad]');
        box.innerHTML = `<div class="campo"><label>Según el Excel, ¿qué se lleva?</label>${[...m].map(([a, u]) => `<label class="check"><input type="checkbox" data-u="${u}" ${m.size === 1 ? 'checked' : ''}> ${esc(a)} · <b>${numero(u)}</b></label>`).join('')}</div>`;
        const sumar = () => { const s = [...box.querySelectorAll(':checked')].reduce((t, x) => t + Number(x.dataset.u), 0); cant.value = s ? conPuntos(s) : ''; };
        box.addEventListener('change', sumar); if (!cant.value) sumar();
      } catch { /* sin Excel todavía: se escribe a mano */ }
    },
    alEnviar: async (f) => {
      const cantidad = leerEntero(f.cantidad.value);
      if (!(cantidad > 0)) throw new Error('Escribí cuántas prendas se lleva.');
      await api(`/cortes/${c.id}/llevado`, { method: 'POST', body: { fecha: f.fecha.value, cantidad } });
      aviso(`El ${nCorte(c.numero, c.parte)} ya está en lo de ${c.taller_nombre}.`, 'ok'); resolver(true);
    },
    alCerrar: () => resolver(false),
  }));
}
// ↩️ Quitar la asignación (vuelve a Tizadas / Cortes a asignar).
export async function quitarAsignacion(c) {
  if (!(await confirmar({ titulo: `Quitar la asignación del ${nCorte(c.numero, c.parte)}`, mensaje: `Sale de lo de ${esc(c.taller_nombre)} y vuelve a la lista para asignarlo de nuevo.`, textoOk: 'Quitar' }))) return false;
  try { await api(`/cortes/${c.id}/desasignar`, { method: 'POST', body: {} }); aviso('Listo, quedó sin asignar.', 'ok'); return true; } catch (e) { aviso(e.message, 'error'); return false; }
}

export const COLOR = { local: 'rojo', asignado: 'azul', pendiente: 'amarillo', finalizado: 'verde', anulado: 'gris' };
export const TEXTO_ESTADO = { local: 'Sin asignar', asignado: 'Asignado', pendiente: 'En el taller', finalizado: 'Entregado', anulado: 'Anulado' };
// Días desde una fecha YYYY-MM-DD hasta hoy (hora Argentina): "hoy", "1 día", "8 días".
export function hace(iso) {
  const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const d = Math.round((Date.parse(hoy) - Date.parse(String(iso).slice(0, 10))) / 864e5);
  return d <= 0 ? 'hoy' : d === 1 ? '1 día' : `${d} días`;
}
export const punto = (estado) => `<span class="punto ${COLOR[estado] || 'gris'}" title="${TEXTO_ESTADO[estado] || ''}"></span>`;

/** Leyenda de los colores, para poner arriba de la lista. */
export const leyendaColores = () => `<div class="leyenda-colores">
  <span>${punto('local')} Sin asignar</span><span>${punto('asignado')} Asignado</span><span>${punto('pendiente')} En el taller</span><span>${punto('finalizado')} Entregado</span></div>`;

// PDF del corte: el link pegado a mano, o el de la carpeta "PDF de Remitos" (por número, sin la letra),
// y si todavía no está en el índice, la búsqueda de ese número en Drive.
export function urlPdf(c) {
  if (c.pdf_url) return c.pdf_url;
  if (c.pdf_drive) return `https://drive.google.com/file/d/${encodeURIComponent(c.pdf_drive)}/view`;
  return `https://drive.google.com/drive/search?q=${encodeURIComponent(`#${c.numero}`)}`;
}
const tienePdf = (c) => !!(c.pdf_url || c.pdf_drive);

// ── Tabla colores × talles (del Excel) ──
const ORDEN_TALLES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL', '5XL', '6XL'];
const ordenTalle = (t) => {
  const i = ORDEN_TALLES.indexOf(String(t).toUpperCase());
  if (i >= 0) return 1000 + i;
  const n = parseFloat(String(t).replace(',', '.'));
  return Number.isFinite(n) ? n : 5000;
};
export function tablaTalles(filas) {
  if (!filas.length) return '<p class="muted chico">No encontré este corte en la hoja “ingresos” del Excel.</p>';
  const porArt = new Map();
  for (const f of filas) { if (!porArt.has(f.articulo)) porArt.set(f.articulo, []); porArt.get(f.articulo).push(f); }
  return [...porArt].map(([art, fs]) => {
    const talles = [...new Set(fs.map((f) => f.talle))].sort((a, b) => ordenTalle(a) - ordenTalle(b) || String(a).localeCompare(b));
    const colores = [...new Set(fs.map((f) => f.color))].sort((a, b) => a.localeCompare(b));
    const u = (col, t) => fs.filter((f) => f.color === col && f.talle === t).reduce((s, f) => s + f.u, 0);
    const totCol = (t) => fs.filter((f) => f.talle === t).reduce((s, f) => s + f.u, 0);
    const tot = fs.reduce((s, f) => s + f.u, 0);
    return `<div class="tt-art"><b>${esc(art)}</b> <span class="muted">${numero(tot)} u</span></div>
      <div class="tt-scroll"><table class="tt">
        <thead><tr><th>Color</th>${talles.map((t) => `<th>${esc(t)}</th>`).join('')}<th>Total</th></tr></thead>
        <tbody>${colores.map((col) => `<tr><th>${esc(col)}</th>${talles.map((t) => { const n = u(col, t); return `<td>${n ? numero(n) : '<span class="tt-0">·</span>'}</td>`; }).join('')}<td class="tt-tot">${numero(talles.reduce((s, t) => s + u(col, t), 0))}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th>Total</th>${talles.map((t) => `<td>${numero(totCol(t))}</td>`).join('')}<td class="tt-tot">${numero(tot)}</td></tr></tfoot>
      </table></div>`;
  }).join('');
}
const cacheTalles = new Map();
async function cargarTalles(c, box) {
  try {
    if (!cacheTalles.has(c.id)) cacheTalles.set(c.id, api(`/cortes/${c.id}/talles`));
    const d = await cacheTalles.get(c.id);
    const corte = nCorte(c.numero, c.parte);
    const varios = d.todos && d.todos.length > 1;
    let aviso = '';
    if (c.parte && !d.filtro && varios) aviso = `<div class="tt-aviso">El Excel tiene el ${d.numero} entero (${d.todos.length} artículos). <button type="button" class="btn-link" data-elegir>Elegí cuáles son del ${esc(corte)}</button> y se va a ver solo esa parte.</div>`;
    const sub = d.filtro ? `solo el ${esc(corte)}` : `corte ${d.numero} completo`;
    box.innerHTML = `<div class="tt-tit">Colores y talles <span class="muted chico">· ${sub}, del Excel${d.filtro === 'elegidos' && puede('operador') ? ' · <button type="button" class="btn-link" data-elegir>cambiar artículos</button>' : ''}</span></div>${aviso}${tablaTalles(d.filas)}`;
    box.querySelectorAll('[data-elegir]').forEach((b) => b.addEventListener('click', async (e) => {
      e.stopPropagation();
      const todas = await api(`/talles/${d.numero}`);
      const sel = await elegirArticulos(`¿Qué artículos son del ${corte}?`, todas.filas, d.elegidos || []);
      if (!sel) return;
      try { await api(`/cortes/${c.id}/articulos`, { method: 'PUT', body: { articulos: sel } }); cacheTalles.delete(c.id); cargarTalles(c, box); }
      catch (er) { aviso(er.message, 'error'); }
    }));
  } catch (e) { cacheTalles.delete(c.id); box.innerHTML = `<p class="muted chico">No se pudo cargar colores y talles (${esc(e.message)}).</p>`; }
}

function detalle(c) {
  const fila = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const dias = c.fecha_envio ? Math.round((Date.now() - new Date(c.fecha_envio + 'T12:00:00')) / 864e5) : null;
  return `<dl class="det-grid">
      ${fila('Estado', `${punto(c.estado)} ${c.estado === 'asignado' ? textoAsignado(c) : TEXTO_ESTADO[c.estado]}`)}
      ${fila('Taller', c.en_local ? '<span class="muted">Sin asignar todavía</span>' : `<a href="#/talleres/${c.taller_id}">${esc(c.taller_nombre)}</a>`)}
      ${fila('Modelo', esc(c.articulo_nombre))}
      ${fila('Cantidad', cantidadTxt(c))}
      ${fila('Precio x unidad', pesos(c.precio_unitario))}
      ${c.sin_cantidad ? '' : fila('Total', `<b>${pesos(c.total)}</b>`)}
      ${c.en_local || c.estado === 'asignado' ? '' : fila('Lo llevaron el', c.fecha_envio ? `${fechaAR(c.fecha_envio)}${c.estado === 'pendiente' && dias !== null ? ` <span class="muted">(hace ${dias} ${dias === 1 ? 'día' : 'días'})</span>` : ''}` : '<span class="muted">sin fecha</span>')}
      ${c.en_local || c.estado === 'asignado' ? '' : fila('Ya trajo', `${numero(c.recibido)} de ${numero(c.cantidad)}${c.pendiente ? ` · <b>faltan ${numero(c.pendiente)}</b>` : ''}`)}
      ${c.ultima_recepcion ? fila('Última entrega', fechaAR(c.ultima_recepcion)) : ''}

    </dl>
    ${c.observaciones ? `<div class="cc-nota" ${puede('operador') ? 'data-b="nota" role="button" title="Tocá para cambiarla"' : ''}>📝 ${esc(c.observaciones)}</div>` : ''}
    <div class="tt-box" data-talles><p class="muted chico">Cargando colores y talles…</p></div>
    <div class="det-acc">
      ${puede('operador') && c.estado === 'pendiente' ? `<button class="btn btn-ok" data-b="recibir">${icono('recepcion')} Recibir prendas</button>` : ''}
      ${puede('operador') && c.estado === 'asignado' ? '<button class="btn btn-ok" data-b="llevado">🚚 Se lo llevó</button>' : ''}
      ${puede('operador') && c.estado === 'local' ? `<button class="btn btn-primario" data-b="editar">🚚 Llevar a un taller</button>` : ''}
      <a class="btn" href="${esc(urlPdf(c))}" target="_blank" rel="noopener noreferrer">📄 ${tienePdf(c) ? 'Ver PDF' : 'Buscar PDF en Drive'}</a>
      ${puede('operador') && c.estado !== 'anulado' ? `<button class="btn" data-b="editar">${icono('editar')} Editar</button>` : ''}
      ${puede('operador') && c.estado !== 'anulado' ? `<button class="btn" data-b="dividir">${c.recibido >= c.cantidad ? '➕ Agregar parte' : '✂️ Dividir'}</button>` : ''}
      ${puede('operador') ? `<button class="btn" data-b="nota">📝 ${c.observaciones ? 'Cambiar nota' : 'Nota'}</button>` : ''}
      ${puede('operador') && c.estado === 'asignado' ? '<button class="btn" data-b="desasignar">↩️ Quitar asignación</button>' : ''}
      <button class="btn" data-b="historial">🕘 Historial de cambios</button>
      <a class="btn" href="#/cortes/${c.id}">Ver todo</a>
    </div>`;
}

/**
 * Dibuja la lista. op: { conTaller (muestra el taller a la derecha), estilo: 'renglon' | 'tarjeta', alCambiar() }
 */
export function montarCortesColor(cont, cortes, op = {}) {
  const estilo = op.estilo || 'renglon';
  if (!cortes.length) { cont.innerHTML = `<div class="vacio">${op.vacio || 'No hay cortes para mostrar.'}</div>`; return; }
  const estadoTxt = (c) => c.estado === 'asignado' ? textoAsignado(c) : `${TEXTO_ESTADO[c.estado]}${c.estado === 'pendiente' && c.fecha_envio ? ` <span class="cc-dias">${hace(c.fecha_envio) === 'hoy' ? 'desde hoy' : 'hace ' + hace(c.fecha_envio)}</span>` : ''}${c.estado === 'pendiente' && c.recibido ? ` · faltan ${numero(c.pendiente)}` : ''}`;
  cont.innerHTML = `<div class="cc-lista ${estilo === 'tarjeta' ? 'tarj' : 'renglon'}">${cortes.map((c, i) => estilo === 'tarjeta' ? `
    <div class="cc-item ${COLOR[c.estado]}" data-i="${i}">
      <button type="button" class="cc-cab">
        <span class="cc-num">${nCorte(c.numero, c.parte)}</span>
        <span class="cc-medio"><span class="cc-art">${esc(c.articulo_nombre)}</span>
          <span class="cc-nums">${c.sin_cantidad ? `Cantidad a confirmar${c.precio_unitario ? ` · ${pesos(c.precio_unitario)} c/u` : ''}` : `${numero(c.cantidad)} u. × ${pesos(c.precio_unitario)} = <b>${pesos(c.total)}</b>`}</span>
          <span class="cc-estado">${punto(c.estado)} ${estadoTxt(c)}</span>${notaChica(c)}</span>
        <span class="cc-chev">›</span>
      </button>
      <div class="cc-det" hidden></div>
    </div>` : `
    <div class="cc-item ${COLOR[c.estado]}" data-i="${i}">
      <button type="button" class="cc-cab">
        <span class="cc-num">${nCorte(c.numero, c.parte)}</span>
        <span class="cc-medio"><span class="cc-art">${esc(c.articulo_nombre)}</span>
          <span class="cc-estado">${punto(c.estado)} ${estadoTxt(c)}${op.conTaller && !c.en_local ? ` · <b>${esc(c.taller_nombre)}</b>` : ''}</span>${notaChica(c)}</span>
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
    if (b === 'dividir') { if (await accionDividir(c)) op.alCambiar?.(); return; }
    if (b === 'llevado') { if (await seLoLlevo(c)) op.alCambiar?.(); return; }
    if (b === 'desasignar') { if (await quitarAsignacion(c)) op.alCambiar?.(); return; }
    if (b === 'nota') { if (await editarNota(c)) op.alCambiar?.(); return; }
    if (b === 'historial') { verHistorial(c); return; }
    if (b === 'editar') { if (await formCorte(c)) op.alCambiar?.(); return; }
    if (!e.target.closest('.cc-cab')) return;
    if (largo) { largo = false; return; } // fue un apretón largo: no abrir/cerrar
    const det = it.querySelector('.cc-det');
    const abrir = det.hidden;
    if (!op.variosAbiertos) cont.querySelectorAll('.cc-item.abierto').forEach((x) => { x.classList.remove('abierto'); x.querySelector('.cc-det').hidden = true; });
    if (abrir) { det.innerHTML = detalle(c); det.hidden = false; it.classList.add('abierto'); cargarTalles(c, det.querySelector('[data-talles]')); }
  };
}
