// Estado de cuenta para mandarle al taller: saldo anterior → cortes recibidos → total → abonado (por forma de pago) → queda.
// Se ve en pantalla, se manda por WhatsApp como TEXTO o como IMAGEN, y se imprime en la ticketera.
import { api, esc, pesos, numero, fechaAR, hoyISO } from './util.js';
import { abrirModal, aviso } from './ui.js';
import { hace } from './cortes-color.js';

const sal = (v) => (v < 0 ? '− ' : '') + pesos(Math.abs(v));
const corta = (f) => fechaAR(f).slice(0, 5);
const diaAntes = (f) => new Date(Date.parse(f + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
// Para "Faltan cortes" (pantalla e imagen, no el texto): 12/12 · 660 u · 3 días
const datoFalta = (c) => [c.fecha_envio ? corta(c.fecha_envio) : '', `${numero(c.faltan ?? c.cantidad)} u`, c.fecha_envio ? (hace(c.fecha_envio) === 'hoy' ? 'hoy' : hace(c.fecha_envio)) : ''].filter(Boolean).join(' · ');
const diaTxt = (e) => (e.es_hoy ? 'hoy' : 'el ' + corta(e.hasta));
const favor = (v) => (v < 0 ? ' · a favor de MIKRA' : '');
const quedaTxt = (v) => (v > 0 ? 'Queda (te debo)' : v < 0 ? 'A favor de MIKRA' : 'Queda');

// ── Texto para WhatsApp ──
export function textoWhatsApp(e) {
  const L = [];
  L.push(`*MIKRA · Cuenta de ${e.taller.nombre.toUpperCase()}*`);
  L.push(`Del ${fechaAR(e.desde)} al ${fechaAR(e.hasta)}`);
  L.push('');
  L.push(`Saldo anterior (al ${fechaAR(diaAntes(e.desde))}${favor(e.saldo_anterior)}): *${sal(e.saldo_anterior)}*`);
  L.push('');
  if (e.cortes.length) {
    L.push('*Cortes recibidos:*');
    for (const c of e.cortes) L.push(`• Corte *${c.corte}* ${c.articulo} — ${numero(c.prendas)} u × ${pesos(c.precio)} = *${pesos(c.importe)}*`);
  } else L.push('_No se recibieron cortes en este período._');
  for (const a of e.ajustes) L.push(`• Ajuste: ${a.motivo} = *${a.importe < 0 ? '− ' : '+ '}${pesos(Math.abs(a.importe))}*`);
  L.push('');
  L.push(`*TOTAL DE LA CUENTA: ${sal(e.total)}*`);
  L.push('');
  if (e.pagos.length) {
    L.push('*Abonado:*');
    for (const p of e.pagos) L.push(`• ${p.medio} (${corta(p.fecha)}): *${pesos(p.importe)}*`);
    if (e.pagos.length > 1) L.push(`Total abonado: *${pesos(e.abonado)}*`);
  } else L.push('_Sin pagos en este período._');
  L.push('');
  L.push(`*${quedaTxt(e.queda).toUpperCase()}: ${pesos(Math.abs(e.queda))}*`);
  if (e.pendientes.length) {
    L.push('');
    L.push(`*Faltan cortes (${e.pendientes.length}):*`);
    for (const c of e.pendientes) L.push(`• ${c.corte} ${c.articulo}`);
  }
  if (e.llevados_hoy.length) {
    L.push('');
    L.push(`*Cortes que te entregué ${diaTxt(e)} (${e.llevados_hoy.length}):*`);
    for (const c of e.llevados_hoy) L.push(`• ${c.corte} ${c.articulo} — ${numero(c.cantidad)} u`);
  }
  return L.join('\n');
}

// ── Vista en pantalla (misma forma que la imagen y el ticket) ──
function vistaHTML(e) {
  const fila = (izq, der, cls = '') => `<div class="ec-fila ${cls}"><span>${izq}</span><b>${der}</b></div>`;
  return `<div class="ec">
    <div class="ec-cab"><b>${esc(e.taller.nombre)}</b><small>Del ${fechaAR(e.desde)} al ${fechaAR(e.hasta)}</small></div>
    ${fila(`Saldo anterior <small>al ${fechaAR(diaAntes(e.desde))}${favor(e.saldo_anterior)}</small>`, sal(e.saldo_anterior), 'ec-ant')}
    <div class="ec-tit">Cortes recibidos</div>
    ${e.cortes.map((c) => fila(`Corte <b>${esc(c.corte)}</b> ${esc(c.articulo)}<small>${corta(c.fecha)} · ${numero(c.prendas)} u × ${pesos(c.precio)}</small>`, '+ ' + pesos(c.importe))).join('') || '<div class="ec-vacio">Ninguno en este período</div>'}
    ${e.ajustes.map((a) => fila(`Ajuste: ${esc(a.motivo)}<small>${corta(a.fecha)}</small>`, (a.importe < 0 ? '− ' : '+ ') + pesos(Math.abs(a.importe)))).join('')}
    ${fila('Total de la cuenta', sal(e.total), 'ec-total')}
    <div class="ec-tit">Abonado</div>
    ${e.pagos.map((p) => fila(`${esc(p.medio)}<small>${corta(p.fecha)}${p.obs ? ' · ' + esc(p.obs) : ''}</small>`, '− ' + pesos(p.importe), 'ec-pago')).join('') || '<div class="ec-vacio">Sin pagos en este período</div>'}
    ${e.pagos.length > 1 ? fila('Total abonado', '− ' + pesos(e.abonado), 'ec-pago') : ''}
    ${fila(quedaTxt(e.queda), pesos(Math.abs(e.queda)), 'ec-queda ' + (e.queda > 0 ? 'debo' : e.queda < 0 ? 'favor' : ''))}
    ${e.pendientes.length ? `<div class="ec-tit">Faltan cortes (${e.pendientes.length})</div>
      <div class="ec-lista">${e.pendientes.map((c) => `<div><b>${esc(c.corte)}</b> ${esc(c.articulo)} <small>${esc(datoFalta(c))}</small></div>`).join('')}</div>` : ''}
    ${e.llevados_hoy.length ? `<div class="ec-tit">Cortes que te entregué ${diaTxt(e)} (${e.llevados_hoy.length})</div>
      <div class="ec-lista hoy">${e.llevados_hoy.map((c) => `<div><b>${esc(c.corte)}</b> ${esc(c.articulo)} <small>${numero(c.cantidad)} u</small></div>`).join('')}</div>` : ''}
  </div>`;
}

// ── Imagen (PNG) dibujada a mano en un canvas: nítida y liviana para WhatsApp ──
export async function imagenPNG(e) {
  const W = 1000, P = 48, esc2 = 1;
  const filas = [];
  const add = (tipo, izq, der = '', sub = '') => filas.push({ tipo, izq, der, sub });
  add('ant', 'Saldo anterior', sal(e.saldo_anterior), `al ${fechaAR(diaAntes(e.desde))}${favor(e.saldo_anterior)}`);
  add('tit', 'CORTES RECIBIDOS');
  if (e.cortes.length) for (const c of e.cortes) add('corte', `Corte ${c.corte}  ${c.articulo}`, '+ ' + pesos(c.importe), `${corta(c.fecha)} · ${numero(c.prendas)} u × ${pesos(c.precio)}`);
  else add('vacio', 'Ninguno en este período');
  for (const a of e.ajustes) add('corte', `Ajuste: ${a.motivo}`, (a.importe < 0 ? '− ' : '+ ') + pesos(Math.abs(a.importe)), corta(a.fecha));
  add('total', 'TOTAL DE LA CUENTA', sal(e.total));
  add('tit', 'ABONADO');
  if (e.pagos.length) for (const p of e.pagos) add('pago', p.medio, '− ' + pesos(p.importe), corta(p.fecha));
  else add('vacio', 'Sin pagos en este período');
  if (e.pagos.length > 1) add('pago', 'Total abonado', '− ' + pesos(e.abonado));
  add('queda', quedaTxt(e.queda).toUpperCase(), pesos(Math.abs(e.queda)));
  if (e.pendientes.length) { add('tit', `FALTAN CORTES (${e.pendientes.length})`); for (const c of e.pendientes) add('item', `${c.corte}  ${c.articulo}`, datoFalta(c)); }
  if (e.llevados_hoy.length) { add('tit', `CORTES QUE TE ENTREGUÉ ${diaTxt(e).toUpperCase()} (${e.llevados_hoy.length})`); for (const c of e.llevados_hoy) add('itemhoy', `${c.corte}  ${c.articulo}`, `${numero(c.cantidad)} u`); }
  const alto = { ant: 96, tit: 64, corte: 92, vacio: 60, total: 104, pago: 84, queda: 140, item: 58, itemhoy: 58 };
  const H = 190 + filas.reduce((s, f) => s + alto[f.tipo] + 10, 0) + 70;
  const cv = document.createElement('canvas');
  cv.width = W * esc2; cv.height = H * esc2;
  const g = cv.getContext('2d');
  g.scale(esc2, esc2);
  const F = (peso, tam) => `${peso} ${tam}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  const rect = (x, y, w, h, r, fill, stroke) => {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
  };
  const recortar = (txt, max) => { let t = txt; while (g.measureText(t).width > max && t.length > 4) t = t.slice(0, -2); return t === txt ? t : t + '…'; };
  g.fillStyle = '#eef1f5'; g.fillRect(0, 0, W, H);
  // Encabezado
  rect(P / 2, P / 2, W - P, 140, 24, '#1e293b');
  g.fillStyle = '#fff'; g.font = F(800, 46); g.fillText(recortar(e.taller.nombre.toUpperCase(), W - 2 * P - 220), P + 10, P / 2 + 64);
  g.font = F(500, 26); g.fillStyle = '#cbd5e1'; g.fillText(`Cuenta corriente · del ${fechaAR(e.desde)} al ${fechaAR(e.hasta)}`, P + 10, P / 2 + 108);
  g.font = F(800, 34); g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText('MIKRA', W - P - 10, P / 2 + 64); g.textAlign = 'left';
  let y = 190;
  for (const f of filas) {
    const h = alto[f.tipo];
    const x = P / 2, w = W - P;
    const colores = {
      item: ['#fffbeb', '#fde68a', '#78350f'], itemhoy: ['#eff6ff', '#bfdbfe', '#1e3a8a'],
      ant: ['#ffffff', '#cbd5e1', '#0f172a'], corte: ['#ffffff', '#dbe3ec', '#0f172a'], total: ['#1d4ed8', null, '#ffffff'],
      pago: ['#ecfdf3', '#a7f3d0', '#065f46'], queda: [e.queda > 0 ? '#dc2626' : e.queda < 0 ? '#16a34a' : '#475569', null, '#ffffff'],
    }[f.tipo];
    if (f.tipo === 'tit') {
      g.font = F(800, 26); g.fillStyle = '#475569'; g.fillText(f.izq, x + 8, y + 44);
    } else if (f.tipo === 'vacio') {
      g.font = F(500, 26); g.fillStyle = '#94a3b8'; g.fillText(f.izq, x + 24, y + 38);
    } else {
      rect(x, y, w, h, 18, colores[0], colores[1]);
      if (f.tipo === 'item' || f.tipo === 'itemhoy') {
        g.fillStyle = colores[2]; g.font = F(650, 28);
        g.textAlign = 'right'; g.font = F(700, 26); const dW = f.der ? g.measureText(f.der).width : 0; if (f.der) g.fillText(f.der, x + w - 26, y + h / 2 + 10);
        g.textAlign = 'left'; g.font = F(650, 28); g.fillText(recortar(f.izq, w - dW - 80), x + 26, y + h / 2 + 10);
        y += h + 10; continue;
      }
      const grande = f.tipo === 'total' || f.tipo === 'queda';
      g.fillStyle = colores[2];
      g.font = F(800, f.tipo === 'queda' ? 52 : grande ? 42 : 34); g.textAlign = 'right';
      const derW = g.measureText(f.der).width;
      g.fillText(f.der, x + w - 26, y + h / 2 + (f.sub ? 2 : 14));
      g.textAlign = 'left';
      g.font = F(grande ? 800 : 650, f.tipo === 'queda' ? 36 : grande ? 32 : 30);
      g.fillText(recortar(f.izq, w - derW - 80), x + 26, y + (f.sub ? h / 2 - 4 : h / 2 + 12));
      if (f.sub) { g.font = F(500, 24); g.fillStyle = f.tipo === 'pago' ? '#047857' : '#64748b'; g.fillText(recortar(f.sub, w - derW - 80), x + 26, y + h / 2 + 30); }
    }
    y += h + 10;
  }
  g.font = F(500, 22); g.fillStyle = '#94a3b8'; g.textAlign = 'center';
  g.fillText(`Generado el ${fechaAR(hoyISO())}`, W / 2, H - 30);
  return new Promise((r) => cv.toBlob(r, 'image/png'));
}

// Número de WhatsApp del taller (Argentina): 11 1234-5678 → 5491112345678
function numeroWA(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('54')) return d.startsWith('549') ? d : '549' + d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  d = d.replace(/^(\d{2,4})15/, '$1');
  return d.length === 10 ? '549' + d : '';
}

async function compartirTexto(e) {
  const txt = textoWhatsApp(e);
  const n = numeroWA(e.taller.telefono);
  if (!n && navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: txt }); return; } catch (er) { if (er.name === 'AbortError') return; } }
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
}

async function compartirImagen(e) {
  const blob = await imagenPNG(e);
  const nombre = `Cuenta ${e.taller.nombre} ${fechaAR(e.hasta).replace(/\//g, '-')}.png`;
  const file = new File([blob], nombre, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nombre }); return; } catch (er) { if (er.name === 'AbortError') return; }
  }
  // PC: copiar la imagen (para pegarla con Ctrl+V en WhatsApp Web) y además descargarla.
  let copiada = false;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); copiada = true; } catch { /* sin portapapeles */ }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  aviso(copiada ? '📋 Imagen copiada: pegala con Ctrl+V en el chat de WhatsApp (también quedó descargada).' : 'Imagen descargada: adjuntala en WhatsApp.', 'ok');
  const n = numeroWA(e.taller.telefono);
  if (n) window.open(`https://wa.me/${n}`, '_blank', 'noopener');
}

/** Ventana "Cuenta para el taller": elige período, la muestra y la manda (texto / imagen / ticket). */
export function abrirEstadoCuenta(t, { imprimir }) {
  let e = null;
  abrirModal({
    titulo: `Cuenta para ${t.nombre}`, sinOk: true, textoCancelar: 'Cerrar', ancho: true,
    cuerpo: `<p class="muted chico" style="margin-top:0">Arranca después del pago anterior: saldo anterior, los cortes que trajo, el total, lo abonado y lo que queda. Cambiá las fechas si querés otro período.</p>
      <div class="fila-campos ec-fechas">
        <div class="campo"><label>Desde</label><input type="date" name="desde"></div>
        <div class="campo"><label>Hasta</label><input type="date" name="hasta" max="${hoyISO()}"></div>
      </div>
      <div data-ec><div class="cargando">Cargando…</div></div>
      <div class="ec-botones">
        <button type="button" class="btn btn-wa" data-b="img">📷 Mandar imagen por WhatsApp</button>
        <button type="button" class="btn btn-wa claro" data-b="txt">💬 Mandar texto por WhatsApp</button>
        <button type="button" class="btn" data-b="copiar">📋 Copiar texto</button>
        <button type="button" class="btn" data-b="ticket">🖨 Imprimir ticket</button>
      </div>`,
    alAbrir: (el) => {
      const f = el.querySelector('form');
      const box = el.querySelector('[data-ec]');
      const cargar = async (q = {}) => {
        box.innerHTML = '<div class="cargando">Cargando…</div>';
        try { e = await api(`/talleres/${t.id}/estado`, { query: q }); } catch (er) { box.innerHTML = `<div class="error-form">${esc(er.message)}</div>`; return; }
        f.desde.value = e.desde; f.hasta.value = e.hasta;
        box.innerHTML = vistaHTML(e);
      };
      const cambio = () => { if (f.desde.value && f.hasta.value) cargar({ desde: f.desde.value, hasta: f.hasta.value }); };
      f.desde.addEventListener('change', cambio);
      f.hasta.addEventListener('change', cambio);
      el.querySelector('.ec-botones').addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-b]')?.dataset.b;
        if (!b || !e) return;
        try {
          if (b === 'txt') await compartirTexto(e);
          if (b === 'img') await compartirImagen(e);
          if (b === 'copiar') { await navigator.clipboard.writeText(textoWhatsApp(e)); aviso('📋 Texto copiado.', 'ok'); }
          if (b === 'ticket') await imprimir({ desde: e.desde, hasta: e.hasta });
        } catch (er) { aviso(er.message, 'error'); }
      });
      cargar();
    },
  });
}
