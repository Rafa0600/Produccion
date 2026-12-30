// 🧾 Remitos: elegir taller → se cargan solos los cortes que se lleva hoy → PDF A4, imprimir e historial.
import { api, esc, numero, fechaAR, hoyISO, nCorte, leerEntero, conPuntos } from './util.js';
import { abrirModal, aviso, confirmar, cargando, icono } from './ui.js';
import { puede, titulo, acciones, nuevaNavegacion, vigente } from './nucleo.js';
import { cargarPDF, verPDF, imprimirPDF, guardarPDF, compartirPDF, puedeCompartir } from './remito-pdf.js';

const V = () => document.getElementById('vista');
const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const totalDe = (r) => r.items.reduce((s, i) => s + i.cantidad, 0);
const COPIAS = ['ORIGINAL', 'DUPLICADO'];

async function conPDF(fn) { try { await cargarPDF(); await fn(); } catch (e) { aviso(e.message, 'error'); } }

export async function vRemitos() {
  const nav = nuevaNavegacion();
  titulo('Remitos', 'Tocá <b>Hacer remito</b>, elegí el taller y se cargan solos los cortes que se lleva hoy. Quedan todos guardados acá para volver a imprimirlos.');
  let lista = [], q = '';
  const nuevo = async () => {
    const t = await elegirTaller(); if (!t) return;
    const r = await editarRemito(t.id); if (!r) return;
    cargar(); listo(r);
  };
  acciones([
    { texto: 'Hacer remito', icono: 'mas', clase: 'btn-primario', rol: 'operador', accion: nuevo },
    { texto: '⚙️ Datos del remito', rol: 'admin', accion: async () => { await datosEmisor(); } },
  ], icono);
  cargarPDF().catch(() => {});
  V().innerHTML = `<div class="tarjeta"><div class="cc-filtros"><input data-q type="search" placeholder="🔍 Buscar taller, N.º de corte o de remito…" autocomplete="off"></div><div class="rm-lista" data-lista>${cargando()}</div></div>`;
  const box = V().querySelector('[data-lista]');
  const dibujar = () => {
    const ps = norm(q).split(/\s+/).filter(Boolean);
    const l = lista.filter((r) => { const x = norm([r.nro, r.taller_nombre, r.destinatario.nombre, ...r.items.flatMap((i) => [i.codigo, i.descripcion])].join(' ')); return ps.every((p) => x.includes(p)); });
    box.innerHTML = l.map((r) => `<div class="rm-item ${r.anulado ? 'anulado' : ''}" data-id="${r.id}">
      <button type="button" class="rm-txt" data-a="ver"><b>${esc(r.taller_nombre)}</b><span>${fechaAR(r.fecha)} · ${numero(totalDe(r))} prendas</span>
        <small>${esc(r.items.map((i) => i.codigo || i.descripcion).join(', '))}</small><small>Remito ${esc(r.nro)}${r.anulado ? ' · <b>ANULADO</b>' : ''}</small></button>
      <div class="rm-bts"><button type="button" class="btn btn-primario" data-a="imprimir">🖨 Imprimir</button><button type="button" class="btn" data-a="ver">📄 Ver PDF</button><button type="button" class="btn" data-a="mas" title="Más opciones" aria-label="Más opciones">⋯</button></div>
    </div>`).join('') || `<div class="vacio">${lista.length ? 'Ningún remito coincide.' : 'Todavía no hay remitos. Tocá “Hacer remito”.'}</div>`;
  };
  async function cargar() {
    try { const d = await api('/remitos'); if (!vigente(nav)) return; lista = d.remitos; dibujar(); }
    catch (e) { box.innerHTML = `<div class="vacio">⚠️ ${esc(e.message)}</div>`; }
  }
  V().querySelector('[data-q]').addEventListener('input', (e) => { q = e.target.value; dibujar(); });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const r = lista.find((x) => x.id === +b.closest('[data-id]').dataset.id);
    if (b.dataset.a === 'ver') conPDF(() => verPDF(r));
    if (b.dataset.a === 'imprimir') conPDF(() => imprimirPDF(r));
    if (b.dataset.a === 'mas') listo(r, true);
  });
  await cargar();

  // Ventana con todo lo que se puede hacer con un remito (también sale apenas se guarda).
  function listo(r, viejo = false) {
    const m = abrirModal({
      titulo: viejo ? `Remito ${r.nro}` : `✓ Remito ${r.nro} guardado`, sinOk: true, textoCancelar: 'Cerrar',
      cuerpo: `<p style="margin-top:0"><b>${esc(r.taller_nombre)}</b> · ${fechaAR(r.fecha)} · ${numero(totalDe(r))} prendas</p>
        <div class="rm-opc">
          <button type="button" class="btn btn-primario" data-o="imprimir">🖨 Imprimir</button>
          <button type="button" class="btn" data-o="ver">📄 Ver PDF</button>
          <button type="button" class="btn" data-o="guardar">⬇ Guardar PDF</button>
          ${puedeCompartir() ? '<button type="button" class="btn btn-wa" data-o="compartir">📲 Compartir</button>' : ''}
        </div>
        <label class="rcb-plata"><input type="checkbox" name="dup"> Con duplicado (una hoja para el taller y otra para vos)</label>
        ${puede('operador') && !r.anulado ? `<div class="rm-opc"><button type="button" class="btn" data-o="editar">✏️ Modificar</button><button type="button" class="btn btn-borrar" data-o="anular">Anular</button></div>` : ''}`,
      alAbrir: (el) => el.addEventListener('click', async (e) => {
        const o = e.target.closest('[data-o]')?.dataset.o; if (!o) return;
        const op = { copias: el.querySelector('[name=dup]').checked ? COPIAS : COPIAS.slice(0, 1) };
        const f = { imprimir: imprimirPDF, ver: verPDF, guardar: guardarPDF, compartir: compartirPDF }[o];
        if (f) return conPDF(() => f(r, op));
        if (o === 'editar') { m.cerrar(); const n = await editarRemito(r.taller_id, r); if (n) { cargar(); listo(n); } return; }
        if (o === 'anular' && await confirmar({ titulo: `Anular remito ${r.nro}`, mensaje: 'Queda en el historial marcado como ANULADO y sus cortes se pueden poner en otro remito.', textoOk: 'Anular', peligro: true })) {
          try { await api(`/remitos/${r.id}/anular`, { method: 'POST', body: {} }); m.cerrar(); aviso('Remito anulado.', 'ok'); cargar(); } catch (er) { aviso(er.message, 'error'); }
        }
      }),
    });
  }
}

function elegirTaller() {
  return new Promise((resolver) => {
    const m = abrirModal({
      titulo: '¿Para qué taller?', sinOk: true, cuerpo: `<div class="rm-talleres" data-t>${cargando()}</div>`,
      alCerrar: () => resolver(null),
      alAbrir: async (el) => {
        const box = el.querySelector('[data-t]');
        try {
          const { talleres } = await api('/remitos-talleres');
          box.innerHTML = talleres.filter((t) => !t.oculto || t.hoy || t.pendientes).map((t) => `<button type="button" class="btn" data-id="${t.id}"><b>${esc(t.nombre)}</b>
            <small class="${t.hoy ? 'rm-hoy' : ''}">${t.hoy ? `se lleva ${t.hoy} ${t.hoy === 1 ? 'corte' : 'cortes'} hoy` : t.pendientes ? `${t.pendientes} en el taller` : 'sin cortes'}</small></button>`).join('') || '<div class="vacio">No hay talleres.</div>';
          box.onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) { resolver(talleres.find((t) => t.id === +b.dataset.id)); m.cerrar(); } };
        } catch (e) { box.innerHTML = `<div class="vacio">⚠️ ${esc(e.message)}</div>`; }
      },
    });
  });
}

// Un corte → un renglón: código "C 460-A", prenda y cantidad (si ya trajo una parte, lo que le falta traer).
const renglon = (c) => ({ corte_id: c.id, codigo: `C ${nCorte(c.numero, c.parte)}`, descripcion: c.articulo_nombre, cantidad: c.sin_cantidad ? 0 : c.recibido > 0 && c.pendiente > 0 ? c.pendiente : c.cantidad });

function pedirDatos(d) {
  const x = d.destinatario;
  return new Promise((resolver) => {
    abrirModal({
      titulo: `Datos de ${d.taller.nombre}`, textoOk: 'Guardar y seguir',
      cuerpo: `<p class="muted" style="margin-top:0">Se piden una sola vez. Después salen solos en todos sus remitos.</p>
        <div class="campo"><label>Nombre completo</label><input name="nombre" required maxlength="120" value="${esc(x.nombre === d.taller.nombre ? '' : x.nombre)}" placeholder="Nombre y apellido" autocomplete="off"></div>
        <div class="campo"><label>DNI o CUIT</label><input name="cuit" required maxlength="20" inputmode="numeric" value="${esc(x.cuit)}" autocomplete="off"></div>
        <div class="campo"><label>Dirección</label><input name="domicilio" required maxlength="200" value="${esc(x.domicilio)}" placeholder="Calle, número, localidad" autocomplete="off"></div>`,
      alEnviar: async (f) => {
        const v = (k) => f[k].value.trim();
        if (!v('nombre') || !v('cuit') || !v('domicilio')) throw new Error('Completá nombre, DNI y dirección.');
        resolver(await api(`/remitos-taller/${d.taller.id}`, { method: 'PUT', body: { nombre: v('nombre'), cuit: v('cuit'), domicilio: v('domicilio'), condicion_iva: x.condicion_iva } }));
      },
      alCerrar: () => resolver(null),
    });
  });
}

async function editarRemito(tallerId, r = null) {
  let d;
  try { d = await api(`/remitos-preparar/${tallerId}`); } catch (e) { aviso(e.message, 'error'); return null; }
  const deHoy = () => d.cortes.filter((c) => c.fecha_envio === d.hoy && !c.remito).sort((a, b) => a.numero - b.numero || a.parte.localeCompare(b.parte)).map(renglon);
  let items = r ? r.items.map((i) => ({ ...i })) : deHoy();
  if (!r && d.faltan_datos) {   // la primera vez: nombre completo, DNI y dirección del taller
    const g = await pedirDatos(d); if (!g) return null;
    d.destinatario = g;
  }
  const dest = r ? r.destinatario : d.destinatario;
  return new Promise((resolver) => {
    abrirModal({
      titulo: r ? `Modificar remito ${r.nro}` : `Remito para ${d.taller.nombre}`, ancho: true, textoOk: r ? 'Guardar cambios' : 'Guardar remito',
      cuerpo: `<div class="campo" style="max-width:220px"><label>Fecha</label><input type="date" name="fecha" required value="${esc(r?.fecha || d.hoy || hoyISO())}"></div>
        <div class="rm-tit"><b data-cuenta></b><button type="button" class="btn btn-primario btn-chico" data-agregar>＋ Agregar cortes</button></div>
        <div class="rm-filas" data-filas></div>
        <button type="button" class="btn-link" data-libre>＋ Renglón a mano</button>
        <details class="rm-mas" ${r ? 'open' : ''}><summary>Nombre, DNI, dirección y observaciones</summary>
          <div class="campo"><label>Nombre completo</label><input name="nombre" maxlength="120" value="${esc(dest.nombre)}"></div>
          <div class="fila-campos"><div class="campo"><label>DNI o CUIT</label><input name="cuit" maxlength="20" inputmode="numeric" value="${esc(dest.cuit)}"></div>
            <div class="campo"><label>Condición de IVA</label><input name="condicion_iva" maxlength="60" list="dl-iva" value="${esc(dest.condicion_iva)}"><datalist id="dl-iva"><option>Consumidor Final</option><option>Responsable Monotributo</option><option>Resp. Inscripto</option><option>Exento</option></datalist></div></div>
          <div class="campo"><label>Dirección</label><input name="domicilio" maxlength="200" value="${esc(dest.domicilio)}"><span class="ayuda">Estos datos quedan guardados para el próximo remito de este taller.</span></div>
          <div class="campo"><label>Transporte</label><input name="transporte" maxlength="120" value="${esc(r?.transporte)}" placeholder="Quién lo lleva (opcional)"></div>
          <div class="campo"><label>Observaciones</label><textarea name="observaciones" rows="2" maxlength="500">${esc(r?.observaciones)}</textarea></div></details>`,
      alAbrir: (el) => {
        const box = el.querySelector('[data-filas]');
        const contar = () => { el.querySelector('[data-cuenta]').textContent = items.length ? `${items.length} ${items.length === 1 ? 'renglón' : 'renglones'} · ${numero(items.reduce((s, i) => s + (i.cantidad || 0), 0))} prendas` : 'Sin cortes'; };
        const pintar = () => {
          box.innerHTML = items.map((i, k) => `<div class="rm-fila"><input data-c="codigo" data-k="${k}" maxlength="20" value="${esc(i.codigo)}" aria-label="Código" placeholder="Código">
            <input data-c="descripcion" data-k="${k}" maxlength="200" value="${esc(i.descripcion)}" aria-label="Descripción" placeholder="Prenda">
            <input data-c="cantidad" data-k="${k}" data-miles inputmode="numeric" value="${esc(i.cantidad ? conPuntos(i.cantidad) : '')}" aria-label="Cantidad" placeholder="Cant.">
            <button type="button" class="dv-x" data-x="${k}" title="Quitar" aria-label="Quitar">✕</button></div>`).join('') || '<div class="vacio">Hoy no se lleva ningún corte. Tocá “Agregar cortes” y elegí cuáles van.</div>';
          contar();
        };
        const agregar = async () => {
          const sel = await elegirCortes(d, items.map((i) => i.corte_id).filter(Boolean));
          if (sel?.length) { items.push(...sel.map(renglon)); pintar(); }
        };
        box.addEventListener('input', (e) => { const { c, k } = e.target.dataset; if (!c) return; items[k][c] = c === 'cantidad' ? leerEntero(e.target.value) || 0 : e.target.value; contar(); });
        box.addEventListener('click', (e) => { const x = e.target.closest('[data-x]'); if (x) { items.splice(+x.dataset.x, 1); pintar(); } });
        el.querySelector('[data-agregar]').addEventListener('click', agregar);
        el.querySelector('[data-libre]').addEventListener('click', () => { items.push({ corte_id: null, codigo: '', descripcion: '', cantidad: 0 }); pintar(); box.querySelector('.rm-fila:last-child input')?.focus(); });
        pintar();
        if (!items.length) setTimeout(agregar, 0);   // no se lleva nada hoy → pregunta qué cortes van
      },
      alEnviar: async (f) => {
        if (!items.length) throw new Error('Agregá al menos un corte.');
        for (const i of items) {
          if (!i.descripcion.trim()) throw new Error('Falta escribir la prenda en un renglón.');
          if (!(i.cantidad > 0)) throw new Error(`Falta la cantidad de ${i.codigo || i.descripcion}.`);
        }
        const body = { taller_id: tallerId, fecha: f.fecha.value, items, destinatario: { nombre: f.nombre.value, domicilio: f.domicilio.value, cuit: f.cuit.value, condicion_iva: f.condicion_iva.value }, transporte: f.transporte.value, observaciones: f.observaciones.value };
        resolver(r ? await api(`/remitos/${r.id}`, { method: 'PUT', body }) : await api('/remitos', { method: 'POST', body }));
      },
      alCerrar: () => resolver(null),
    });
  });
}

function elegirCortes(d, puestos) {
  const marcados = new Set();
  const libres = d.cortes.filter((c) => !puestos.includes(c.id));
  const grupos = [['Se los lleva hoy', (c) => c.fecha_envio === d.hoy], ['En el taller', (c) => c.fecha_envio !== d.hoy && c.estado === 'pendiente'], ['Asignados, todavía no se los llevó', (c) => c.estado === 'asignado'], ['Ya entregados', (c) => c.fecha_envio !== d.hoy && c.estado === 'finalizado']];
  return new Promise((resolver) => {
    abrirModal({
      titulo: `¿Qué cortes van? · ${d.taller.nombre}`, ancho: true, textoOk: 'Agregar',
      cuerpo: `<input type="search" data-b placeholder="🔍 N.º de corte o prenda…" autocomplete="off" class="rm-busca"><div data-l></div>`,
      alAbrir: (el) => {
        const box = el.querySelector('[data-l]'), ok = el.querySelector('button[type=submit]');
        const pintar = () => {
          const ps = norm(el.querySelector('[data-b]').value).split(/\s+/).filter(Boolean);
          const l = libres.filter((c) => { const x = norm(`${nCorte(c.numero, c.parte)} ${c.articulo_nombre}`); return ps.every((p) => x.includes(p)); });
          box.innerHTML = grupos.map(([n, f], g) => {
            const todos = l.filter(f), ver = g === 3 && !ps.length ? todos.slice(0, 10) : todos.slice(0, 100);
            return !ver.length ? '' : `<div class="rm-grupo">${n}</div>${ver.map((c) => `<label class="rm-corte"><input type="checkbox" value="${c.id}" ${marcados.has(c.id) ? 'checked' : ''}><b>${esc(nCorte(c.numero, c.parte))}</b>
              <span>${esc(c.articulo_nombre)}${c.remito ? `<small>ya está en el remito ${esc(c.remito)}</small>` : ''}</span><i>${c.sin_cantidad ? 'a confirmar' : `${numero(renglon(c).cantidad)} u`}</i></label>`).join('')}${todos.length > ver.length ? '<p class="muted chico">Buscá por número para ver los más viejos.</p>' : ''}`;
          }).join('') || '<div class="vacio">No hay cortes para agregar.</div>';
          ok.textContent = marcados.size ? `Agregar ${marcados.size}` : 'Agregar';
        };
        el.querySelector('[data-b]').addEventListener('input', pintar);
        box.addEventListener('change', (e) => { const id = +e.target.value; e.target.checked ? marcados.add(id) : marcados.delete(id); ok.textContent = marcados.size ? `Agregar ${marcados.size}` : 'Agregar'; });
        pintar();
      },
      alEnviar: () => { if (!marcados.size) throw new Error('Tildá al menos un corte.'); resolver([...marcados].map((id) => d.cortes.find((c) => c.id === id))); },
      alCerrar: () => resolver(null),
    });
  });
}

// ⚙️ Tus datos, los que salen arriba del remito.
async function datosEmisor() {
  let c;
  try { c = await api('/remitos-config'); } catch (e) { return aviso(e.message, 'error'); }
  const campo = (k, t, ph = '', max = 120) => `<div class="campo"><label>${t}</label><input name="${k}" maxlength="${max}" value="${esc(c[k])}" placeholder="${esc(ph)}" autocomplete="off"></div>`;
  abrirModal({
    titulo: '⚙️ Datos del remito', ancho: true,
    cuerpo: `<p class="muted" style="margin-top:0">Salen arriba de cada remito nuevo. Los que ya hiciste no cambian.</p>
      ${campo('nombre', 'Nombre', 'MIKRA', 80)}
      <div class="fila-campos">${campo('cuit', 'CUIT', '', 20)}${campo('condicion_iva', 'Condición de IVA', 'Ej: Responsable Inscripto', 60)}</div>
      <div class="fila-campos">${campo('domicilio', 'Domicilio', '', 200)}${campo('telefono', 'Teléfono', '', 60)}</div>
      <div class="fila-campos">${campo('email', 'Mail', '', 100)}${campo('web', 'Página web', '', 100)}</div>
      <div class="fila-campos">${campo('iibb', 'Ingresos Brutos', '', 40)}${campo('inicio', 'Inicio de actividades', 'dd/mm/aaaa', 20)}</div>
      <div class="fila-campos"><div class="campo"><label>Punto de venta</label><input name="punto_venta" type="number" min="1" max="99999" value="${esc(c.punto_venta)}"></div>
        <div class="campo"><label>Empezar en el número</label><input name="proximo" type="number" min="1" max="99999999" value="${esc(c.proximo)}"><span class="ayuda">Después sigue solo.</span></div></div>`,
    alEnviar: async (f) => {
      await api('/remitos-config', { method: 'PUT', body: Object.fromEntries(new FormData(f)) });
      aviso('Datos guardados.', 'ok');
    },
  });
}
