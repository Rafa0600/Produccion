// 📥 Cortes recibidos: todo lo que trajeron los talleres entre dos fechas, con el detalle para mandar por WhatsApp.
import { api, esc, pesos, numero, fechaAR, hoyISO, nCorte } from './util.js';
import { abrirModal, aviso, confirmar } from './ui.js';
import { puede } from './nucleo.js';
import { formCorte } from './formularios.js';

const diaMenos = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const lunes = (iso) => { const d = new Date(iso + 'T12:00:00Z'); return diaMenos(iso, (d.getUTCDay() + 6) % 7); };
const RAPIDOS = [
  ['hoy', 'Hoy', () => [hoyISO(), hoyISO()]],
  ['ayer', 'Ayer', () => [diaMenos(hoyISO(), 1), diaMenos(hoyISO(), 1)]],
  ['semana', 'Esta semana', () => [lunes(hoyISO()), hoyISO()]],
  ['7', 'Últimos 7 días', () => [diaMenos(hoyISO(), 6), hoyISO()]],
  ['mes', 'Este mes', () => [hoyISO().slice(0, 8) + '01', hoyISO()]],
];
const dm = (iso) => fechaAR(iso).slice(0, 5);

// Agrupa por taller (el que más trajo primero); adentro por fecha y corte.
function agrupar(recs) {
  const m = new Map();
  for (const r of recs) {
    if (!m.has(r.taller_nombre)) m.set(r.taller_nombre, { taller: r.taller_nombre, u: 0, $: 0, filas: [] });
    const g = m.get(r.taller_nombre); g.u += r.cantidad; g.$ += r.importe; g.filas.push(r);
  }
  const gs = [...m.values()].sort((a, b) => b.u - a.u);
  for (const g of gs) g.filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.corte_numero - b.corte_numero || String(a.corte_parte).localeCompare(String(b.corte_parte)));
  return gs;
}

function textoWA(desde, hasta, gs, conPlata) {
  const tot = gs.reduce((t, g) => ({ u: t.u + g.u, $: t.$ + g.$ }), { u: 0, $: 0 });
  const per = desde === hasta ? `del ${fechaAR(desde)}` : `del ${fechaAR(desde)} al ${fechaAR(hasta)}`;
  const l = [`📦 *Cortes recibidos* ${per}`, ''];
  if (!gs.length) l.push('No llegó nada en esas fechas.');
  for (const g of gs) {
    l.push(`🏭 *${g.taller}* — ${numero(g.u)} u${conPlata ? ` · ${pesos(g.$)}` : ''}`);
    for (const r of g.filas) l.push(`• ${desde === hasta ? '' : dm(r.fecha) + ' · '}${nCorte(r.corte_numero, r.corte_parte)} ${r.articulo_nombre} · ${numero(r.cantidad)} u${conPlata ? ` · ${pesos(r.importe)}` : ''}`);
    l.push('');
  }
  if (gs.length) l.push(`*Total: ${numero(tot.u)} prendas${conPlata ? ` · ${pesos(tot.$)}` : ''}* (${gs.length} ${gs.length === 1 ? 'taller' : 'talleres'})`);
  return l.join('\n').trim();
}

export function abrirRecibidos() {
  let [desde, hasta] = RAPIDOS[0][2]();
  let rapido = 'hoy';
  let gs = [];
  abrirModal({
    titulo: '📥 Cortes recibidos', ancho: true, sinOk: true, textoCancelar: 'Cerrar',
    cuerpo: `<div class="rcb">
      <div class="chips" data-rap>${RAPIDOS.map(([k, t]) => `<button type="button" class="chip" data-r="${k}">${t}</button>`).join('')}</div>
      <div class="fila-campos">
        <div class="campo"><label>Desde</label><input type="date" name="desde" max="${hoyISO()}"></div>
        <div class="campo"><label>Hasta</label><input type="date" name="hasta" max="${hoyISO()}"></div>
      </div>
      <label class="rcb-plata"><input type="checkbox" name="plata"> Incluir la plata ($)</label>
      <div class="rcb-acc"><button type="button" class="btn btn-wa" data-wa>📲 Mandar por WhatsApp</button><button type="button" class="btn" data-copiar>📋 Copiar</button></div>
      <div data-res><p class="muted">Cargando…</p></div></div>`,
    alAbrir: (el) => {
      const f = el.querySelector('form');
      const res = el.querySelector('[data-res]');
      const pintarChips = () => el.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('activo', b.dataset.r === rapido));
      const cargar = async () => {
        f.desde.value = desde; f.hasta.value = hasta; pintarChips();
        res.innerHTML = '<p class="muted">Cargando…</p>';
        try {
          const r = await api('/recepciones', { query: { desde, hasta } });
          gs = agrupar(r.recepciones);
          const tot = r.totales;
          res.innerHTML = !gs.length ? '<div class="vacio">No llegó nada en esas fechas.</div>' : `
            <div class="rcb-tot"><b>${numero(tot.prendas)}</b> prendas · <b>${pesos(tot.importe)}</b> · ${gs.length} ${gs.length === 1 ? 'taller' : 'talleres'}</div>
            ${gs.map((g) => `<div class="rcb-taller"><div class="rcb-tcab"><b>🏭 ${esc(g.taller)}</b><span>${numero(g.u)} u · ${pesos(g.$)}</span></div>
              ${g.filas.map((x) => `<div class="rcb-fila"><span class="rcb-f">${dm(x.fecha)}</span><span class="rcb-n">${esc(nCorte(x.corte_numero, x.corte_parte))}</span><span class="rcb-a">${esc(x.articulo_nombre)}</span><b>${numero(x.cantidad)} u</b></div>`).join('')}</div>`).join('')}`;
        } catch (e) { res.innerHTML = `<p class="error-form">${esc(e.message)}</p>`; }
      };
      el.querySelector('[data-rap]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]'); if (!b) return;
        rapido = b.dataset.r; [desde, hasta] = RAPIDOS.find((x) => x[0] === rapido)[2](); cargar();
      });
      const cambioFecha = () => {
        if (!f.desde.value || !f.hasta.value) return;
        desde = f.desde.value; hasta = f.hasta.value;
        if (desde > hasta) [desde, hasta] = [hasta, desde];
        rapido = ''; cargar();
      };
      f.desde.addEventListener('change', cambioFecha);
      f.hasta.addEventListener('change', cambioFecha);
      const txt = () => textoWA(desde, hasta, gs, f.plata.checked);
      el.querySelector('[data-wa]').addEventListener('click', async () => {
        const t = txt();
        if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: t }); return; } catch (er) { if (er.name === 'AbortError') return; } }
        window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
      });
      el.querySelector('[data-copiar]').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(txt()); aviso('Copiado: pegalo en WhatsApp.', 'ok'); } catch { aviso('No se pudo copiar.', 'error'); }
      });
      cargar();
    },
  });
}

// Recientes = tizada de los últimos 3 meses (las más viejas van aparte, plegadas).
export const esReciente = (t) => !t.fecha || Date.parse(hoyISO()) - Date.parse(t.fecha) <= 92 * 864e5;

// 📐 Tizadas sin ingresar: números que tienen tizada en Z:\Moldes Audaces\Tizadas pero no están en la app ni en el Excel.
const lindo = (t) => (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()) : t);
const nombresDe = (t) => t.archivos.map((a) => lindo(a.replace(new RegExp('^' + t.numero + '\\s*-?\\s*'), '').replace(/\s+/g, ' ').trim())).filter(Boolean);
// La tizada tiene más de una prenda ("Biker Liso y Short Con Bolsillo"): ¿todo a un taller o una parte a cada uno?
function enteroOPartes(t, prendas) {
  return new Promise((resolver) => {
    const m = abrirModal({
      titulo: `Asignar el ${t.numero}`, sinOk: true,
      cuerpo: `<p style="margin-top:0">Tiene <b>${prendas.map(esc).join('</b> y <b>')}</b>. ¿Cómo lo asignás?</p>
        <div class="rm-opc"><button type="button" class="btn btn-primario" data-r="entero">Todo a un taller</button>
        <button type="button" class="btn" data-r="partes">✂️ En partes (A, B…)</button></div>`,
      alAbrir: (el) => el.addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r) { resolver(r); m.cerrar(); } }),
      alCerrar: () => resolver(null),
    });
  });
}
// Asignar un corte que está solo en tizadas. Devuelve true si se asignó algo.
async function asignarTizada(t) {
  const nombre = nombresDe(t).join(' + ');
  const prendas = nombre.split(/\s+y\s+|\s*\+\s*/i).filter((x) => x.length > 2);
  let partes = [{ parte: '', articulo: nombre }];
  if (prendas.length > 1) {
    const r = await enteroOPartes(t, prendas); if (!r) return false;
    if (r === 'partes') partes = prendas.slice(0, 12).map((articulo, i) => ({ parte: String.fromCharCode(65 + i), articulo: lindo(articulo) }));
  }
  let hechos = 0;
  for (const [i, p] of partes.entries()) {
    const c = await formCorte(null, { ...p, numero: t.numero, previo: true,
      arriba: `<div class="aviso-form">📐 De la tizada: <b>${t.numero}${p.parte ? '-' + p.parte : ''}</b>${partes.length > 1 ? ` · ${i + 1} de ${partes.length}` : ''}<br><span class="chico">Cuando se corte y entre al Excel, la cantidad se completa sola.</span></div>` });
    if (!c) break;
    hechos++;
  }
  return hechos > 0;
}

export async function verTizadas(alCambiar) {
  let verOc = false, d;
  const dias = (iso) => { if (!iso) return ''; const n = Math.round((Date.parse(hoyISO()) - Date.parse(iso)) / 864e5); return n <= 0 ? 'hoy' : n === 1 ? 'hace 1 día' : `hace ${n} días`; };
  abrirModal({
    titulo: '📐 Tizadas sin ingresar', ancho: true, sinOk: true, textoCancelar: 'Cerrar',
    cuerpo: '<div data-tz><p class="muted">Cargando…</p></div>',
    alAbrir: (el) => {
      const box = el.querySelector('[data-tz]');
      const pintar = () => {
        const oc = d.faltantes.filter((t) => t.oculto).length;
        const todos = d.faltantes.filter((t) => (verOc ? t.oculto : !t.oculto));
        const l = todos.filter((t) => verOc || esReciente(t));
        const viejas = verOc ? [] : todos.filter((t) => !esReciente(t));
        box.innerHTML = `<p class="muted chico" style="margin-top:0">Números que tienen tizada en la carpeta <b>Moldes Audaces\\Tizadas</b> pero todavía no están ni en la app ni en el Excel. Tocá <b>Asignar</b> para dárselo a un taller aunque no esté cortado. Se actualiza solo a las 10, 13 y 19 h.</p>
          ${oc || verOc ? `<button type="button" class="btn-link" data-voc>${verOc ? '‹ Volver' : `🙈 Ver ocultos (${oc})`}</button>` : ''}
          ${!l.length ? `<div class="vacio">${verOc ? 'No hay ocultos.' : '✓ No falta ingresar ninguno.'}</div>` : `<div class="tz-lista">${l.map((t) => `<div class="tz-fila">
            <span class="cc-num">${t.numero}</span>
            <span class="tz-txt">${t.archivos.map((a) => `<span>${esc(a.replace(new RegExp('^' + t.numero + '\\s*-?\\s*'), ''))}</span>`).join('')}<small>${t.fecha ? `tizada del ${fechaAR(t.fecha)} · ${dias(t.fecha)}` : ''}</small></span>
            <span class="tz-bts">${puede('operador') ? `<button type="button" class="btn btn-chico btn-primario" data-asig="${t.numero}">Asignar</button>` : ''}<button type="button" class="btn btn-chico btn-secundario" data-oc="${t.numero}">${t.oculto ? '👁 Mostrar' : '🙈 Ocultar'}</button>
            <button type="button" class="btn btn-chico btn-borrar" data-del="${t.numero}">🗑 Eliminar</button></span></div>`).join('')}</div>`}
          ${viejas.length ? `<details class="tz-viejas"><summary>Tizadas viejas, de hace más de 3 meses (${viejas.length})</summary><div class="tz-lista">${viejas.map((t) => `<div class="tz-fila">
            <span class="cc-num">${t.numero}</span>
            <span class="tz-txt">${t.archivos.map((a) => `<span>${esc(a.replace(new RegExp('^' + t.numero + '\\s*-?\\s*'), ''))}</span>`).join('')}<small>${t.fecha ? `tizada del ${fechaAR(t.fecha)}` : ''}</small></span>
            <span class="tz-bts">${puede('operador') ? `<button type="button" class="btn btn-chico btn-primario" data-asig="${t.numero}">Asignar</button>` : ''}<button type="button" class="btn btn-chico btn-secundario" data-oc="${t.numero}">🙈 Ocultar</button>
            <button type="button" class="btn btn-chico btn-borrar" data-del="${t.numero}">🗑 Eliminar</button></span></div>`).join('')}</div></details>` : ''}`;
      };
      box.addEventListener('click', async (e) => {
        if (e.target.closest('[data-voc]')) { verOc = !verOc; pintar(); return; }
        const as = e.target.closest('[data-asig]');
        if (as) {
          if (await asignarTizada(d.faltantes.find((x) => x.numero === +as.dataset.asig))) { try { d = await api('/tizadas/faltantes'); pintar(); } catch (er) { aviso(er.message, 'error'); } alCambiar?.(); }
          return;
        }
        const del = e.target.closest('[data-del]');
        if (del) {
          const n = +del.dataset.del;
          if (!(await confirmar({ titulo: `Eliminar la tizada ${n}`, mensaje: `El ${n} sale de esta lista para siempre y no te avisa más (ej.: lo unificaste con otro corte). No borra el archivo de la carpeta.`, textoOk: 'Eliminar', peligro: true }))) return;
          try { await api(`/tizadas/${n}/eliminar`, { method: 'POST', body: {} }); d.faltantes = d.faltantes.filter((x) => x.numero !== n); pintar(); alCambiar?.(); aviso(`Tizada ${n} eliminada.`, 'ok'); } catch (er) { aviso(er.message, 'error'); }
          return;
        }
        const b = e.target.closest('[data-oc]'); if (!b) return;
        const t = d.faltantes.find((x) => x.numero === +b.dataset.oc);
        try { await api('/asignar/ocultar', { method: 'POST', body: { clave: 't:' + t.numero, oculto: !t.oculto } }); t.oculto = !t.oculto; pintar(); alCambiar?.(); } catch (er) { aviso(er.message, 'error'); }
      });
      api('/tizadas/faltantes').then((r) => { d = r; pintar(); }).catch((er) => { box.innerHTML = `<p class="error-form">${esc(er.message)}</p>`; });
    },
  });
}

// 💵 Ver pagos: todos los pagos hechos a un taller, con su fecha, del más nuevo al más viejo y separados por mes.
const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const mesesAtras = (n) => { const [y, m, d] = hoyISO().split('-').map(Number); const f = new Date(Date.UTC(y, m - 1 - n, 1)); const ult = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate(); f.setUTCDate(Math.min(d, ult)); return f.toISOString().slice(0, 10); };
const PERIODOS = [
  ['3', 'Últimos 3 meses', () => mesesAtras(3)],
  ['6', 'Últimos 6 meses', () => mesesAtras(6)],
  ['12', 'Último año', () => mesesAtras(12)],
  ['anio', 'Este año', () => hoyISO().slice(0, 4) + '-01-01'],
  ['todo', 'Todos', () => ''],
];
export function verPagos(t, { editar, alCambiar } = {}) {
  let pagos = [], cambio = false, per = '3', desde = mesesAtras(3), hasta = '', turno = 0;
  abrirModal({
    titulo: `💵 Pagos a ${t.nombre}`, ancho: true, sinOk: true, textoCancelar: 'Cerrar',
    cuerpo: `<div class="pg-cab"><b data-per></b><button type="button" class="btn btn-chico" data-mas aria-expanded="false">Ver más pagos ▾</button></div>
      <div class="pg-mas" data-opc hidden>
        <div class="chips">${PERIODOS.map(([k, x]) => `<button type="button" class="chip" data-p="${k}">${x}</button>`).join('')}</div>
        <div class="fila-campos"><div class="campo"><label>Desde</label><input type="date" name="desde" max="${hoyISO()}"></div>
          <div class="campo"><label>Hasta</label><input type="date" name="hasta"></div></div></div>
      <div data-pg><p class="muted">Cargando…</p></div>`,
    alCerrar: () => { if (cambio) alCambiar?.(); },
    alAbrir: (el) => {
      const box = el.querySelector('[data-pg]');
      const f = el.querySelector('form'), opc = el.querySelector('[data-opc]'), mas = el.querySelector('[data-mas]');
      const cargar = async () => {
        const yo = ++turno;
        f.desde.value = desde; f.hasta.value = hasta;
        el.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('activo', b.dataset.p === per));
        el.querySelector('[data-per]').textContent = PERIODOS.find((x) => x[0] === per)?.[1]
          || [desde && `desde ${fechaAR(desde)}`, hasta && `hasta ${fechaAR(hasta)}`].filter(Boolean).join(' ').replace(/^./, (x) => x.toUpperCase());
        try {
          const r = await api('/movimientos', { query: { taller_id: t.id, tipo: 'pago', desde, hasta } });
          if (yo !== turno) return;
          pagos = r.movimientos;
          const meses = new Map();
          for (const p of pagos) { const k = p.fecha.slice(0, 7); if (!meses.has(k)) meses.set(k, []); meses.get(k).push(p); }
          box.innerHTML = !pagos.length ? '<div class="vacio">No hay pagos en ese período. Tocá “Ver más pagos” para buscar más atrás.</div>' : `
            <div class="pg-tot"><span>${numero(pagos.length)} ${pagos.length === 1 ? 'pago' : 'pagos'}</span><b>${pesos(r.totales.pagos)}</b></div>
            ${[...meses].map(([k, l]) => `<div class="rcb-taller"><div class="rcb-tcab"><b>${MES[+k.slice(5) - 1]} ${k.slice(0, 4)}</b><span>${pesos(l.reduce((s, p) => s + p.importe, 0))}</span></div>
              ${l.map((p) => `<${editar ? 'button type="button"' : 'div'} class="pg-fila" data-pago="${p.id}"><span class="pg-f">${fechaAR(p.fecha)}</span>
                <span class="pg-m">${esc(p.medio_pago || '')}${p.observaciones ? `<small>${esc(p.observaciones)}</small>` : ''}</span><b>${pesos(p.importe)}</b></${editar ? 'button' : 'div'}>`).join('')}</div>`).join('')}
            ${editar ? '<p class="muted chico">Tocá un pago para corregirlo.</p>' : ''}`;
        } catch (e) { box.innerHTML = `<p class="error-form">${esc(e.message)}</p>`; }
      };
      mas.addEventListener('click', () => { opc.hidden = !opc.hidden; mas.textContent = opc.hidden ? 'Ver más pagos ▾' : 'Cerrar ▴'; mas.setAttribute('aria-expanded', String(!opc.hidden)); });
      opc.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; per = b.dataset.p; desde = PERIODOS.find((x) => x[0] === per)[2](); hasta = ''; cargar(); });
      opc.addEventListener('change', () => { desde = f.desde.value; hasta = f.hasta.value; if (desde && hasta && desde > hasta) [desde, hasta] = [hasta, desde]; per = desde || hasta ? '' : 'todo'; cargar(); });
      box.addEventListener('click', async (e) => {
        const b = editar && e.target.closest('[data-pago]'); if (!b) return;
        const p = pagos.find((x) => x.id === +b.dataset.pago);
        if (p && await editar(p)) { cambio = true; cargar(); }
      });
      cargar();
    },
  });
}
