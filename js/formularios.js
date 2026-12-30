// Formularios (modales) reutilizados en varias pantallas.
import { api, esc, pesos, numero, aCentavos, centavosATexto, conPuntos, leerEntero, hoyISO, fechaAR, nCorte } from './util.js';
import { abrirModal, aviso, opciones } from './ui.js';
import { S, puede, talleres, articulos, invalidarCatalogos } from './nucleo.js';

const valor = (form, n) => (form.elements[n]?.value ?? '').trim();

// ───────── Taller ─────────
export function formTaller(t = null) {
  return new Promise((resolver) => {
    abrirModal({
      titulo: t ? `Editar taller #${t.id}` : 'Nuevo taller',
      cuerpo: `
        <div class="campo"><label>Nombre del taller *</label><input name="nombre" maxlength="100" required value="${esc(t?.nombre)}"></div>
        <div class="fila-campos">
          <div class="campo"><label>Responsable</label><input name="responsable" maxlength="100" value="${esc(t?.responsable)}"></div>
          <div class="campo"><label>Teléfono</label><input name="telefono" type="tel" maxlength="50" value="${esc(t?.telefono)}"></div>
        </div>
        <div class="campo"><label>Dirección</label><input name="direccion" maxlength="200" value="${esc(t?.direccion)}"></div>
        <div class="campo"><label>Observaciones</label><textarea name="observaciones" maxlength="2000">${esc(t?.observaciones)}</textarea></div>
        <label class="check"><input type="checkbox" name="activo" ${!t || t.activo ? 'checked' : ''}> Taller activo</label>`,
      alEnviar: async (f) => {
        const datos = {
          nombre: valor(f, 'nombre'), responsable: valor(f, 'responsable'), telefono: valor(f, 'telefono'),
          direccion: valor(f, 'direccion'), observaciones: valor(f, 'observaciones'), activo: f.activo.checked,
        };
        if (!datos.nombre) throw new Error('Ingresá el nombre del taller.');
        const r = t ? await api(`/talleres/${t.id}`, { method: 'PUT', body: datos }) : await api('/talleres', { method: 'POST', body: datos });
        invalidarCatalogos();
        aviso(t ? 'Taller actualizado.' : 'Taller creado.', 'ok');
        resolver(r.id);
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ───────── Artículo ─────────
export function formArticulo(a = null) {
  const tipos = S.config.tipos_prenda || [];
  return new Promise((resolver) => {
    abrirModal({
      titulo: a ? `Editar artículo ${a.codigo}` : 'Nuevo artículo',
      cuerpo: `
        <div class="fila-campos">
          <div class="campo"><label>Código *</label><input name="codigo" maxlength="40" required value="${esc(a?.codigo)}" autocapitalize="characters"></div>
          <div class="campo"><label>Tipo de prenda</label>
            <select name="tipo_prenda">${opciones(tipos.map((x) => ({ id: x, nombre: x })), a?.tipo_prenda, { vacio: '— Seleccionar —' })}
              ${a?.tipo_prenda && !tipos.includes(a.tipo_prenda) ? `<option selected>${esc(a.tipo_prenda)}</option>` : ''}</select></div>
        </div>
        <div class="campo"><label>Nombre *</label><input name="nombre" maxlength="120" required value="${esc(a?.nombre)}"></div>
        <div class="campo"><label>Descripción</label><textarea name="descripcion" maxlength="1000">${esc(a?.descripcion)}</textarea></div>
        <div class="campo"><label>Observaciones</label><textarea name="observaciones" maxlength="2000">${esc(a?.observaciones)}</textarea></div>
        <label class="check"><input type="checkbox" name="activo" ${!a || a.activo ? 'checked' : ''}> Artículo activo</label>`,
      alEnviar: async (f) => {
        const datos = {
          codigo: valor(f, 'codigo').toUpperCase(), nombre: valor(f, 'nombre'), tipo_prenda: valor(f, 'tipo_prenda'),
          descripcion: valor(f, 'descripcion'), observaciones: valor(f, 'observaciones'), activo: f.activo.checked,
        };
        if (!datos.codigo) throw new Error('Ingresá el código.');
        if (!datos.nombre) throw new Error('Ingresá el nombre.');
        const r = a ? await api(`/articulos/${a.id}`, { method: 'PUT', body: datos }) : await api('/articulos', { method: 'POST', body: datos });
        invalidarCatalogos();
        aviso(a ? 'Artículo actualizado.' : 'Artículo creado.', 'ok');
        resolver(r.id);
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ───────── Corte ─────────
const txtArticulo = (a) => `${a.codigo} – ${a.nombre}`;
// Artículo nuevo escrito a mano en el corte: código automático (A001, A002…).
async function crearArticulo(nombre, lista) {
  const max = lista.reduce((m, a) => { const k = /^A(\d+)$/i.exec(a.codigo || ''); return k ? Math.max(m, +k[1]) : m; }, 0);
  for (let i = 1; i <= 5; i++) {
    const codigo = 'A' + String(max + i).padStart(3, '0');
    try {
      const r = await api('/articulos', { method: 'POST', body: { codigo, nombre } });
      invalidarCatalogos();
      const a = { id: r.id, codigo, nombre, activo: 1 };
      lista.push(a);
      return a;
    } catch (e) { if (!/código/i.test(e.message)) throw e; }
  }
  throw new Error('No se pudo crear el artículo nuevo.');
}

export async function formCorte(c = null, preset = {}) {
  const [ts, as] = await Promise.all([talleres(), articulos()]);
  const tActivos = ts.filter((t) => t.activo || t.id === c?.taller_id);
  const aActivos = as.filter((a) => a.activo || a.id === c?.articulo_id);
  if (!tActivos.length) { aviso('Primero cargá al menos un taller activo.', 'error'); return null; }
  const artSel = aActivos.find((a) => a.id === (c?.articulo_id ?? preset.articulo_id));
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  // Se busca por nombre (o "A007 – Nombre" / código); si no está, al guardar se crea.
  const buscarArt = (t) => {
    const n = norm(t);
    return as.find((a) => norm(a.nombre) === n && a.activo) || as.find((a) => norm(a.nombre) === n)
      || as.find((a) => norm(txtArticulo(a)) === n || norm(a.codigo) === n);
  };
  const bloqueado = false; // se puede corregir todo, siempre
  const conRecibidas = c && c.recepciones > 0;

  return new Promise((resolver) => {
    abrirModal({
      titulo: c ? `${preset.asignar ? 'Asignar' : 'Editar'} corte N.º ${nCorte(c.numero, c.parte)}` : preset.previo ? `Asignar el ${nCorte(preset.numero, preset.parte)}` : 'Nuevo corte',
      cuerpo: `
        ${conRecibidas ? `<div class="aviso-form">Este corte ya trajo ${numero(c.recibido)} prendas. Podés corregir todo: si cambiás el <b>precio</b>, se recalcula lo que ya se le acreditó en la cuenta; si cambiás el <b>taller</b>, esas prendas pasan a la cuenta del taller nuevo.</div>` : ''}
        ${preset.arriba || ''}
        ${!c ? `<p class="muted chico" style="margin-top:0">Registrar el corte no genera movimientos en la cuenta corriente: se acredita recién al recibir las prendas.</p>
        <div class="fila-campos">
          <div class="campo"><label>Número de corte</label><input name="numero" type="number" inputmode="numeric" min="1" step="1" placeholder="Automático" value="${esc(preset.numero ?? '')}"><span class="ayuda">Vacío = el siguiente. Poné uno existente para agregarle otra parte.</span></div>
          <div class="campo"><label>Parte</label><input name="parte" maxlength="2" autocapitalize="characters" placeholder="Ej: A, B (opcional)" value="${esc(preset.parte ?? '')}"></div>
        </div>` : ''}
        <div class="campo"><label>¿A qué taller va?</label>
          <select name="taller_id" ${bloqueado ? 'disabled' : ''}>${opciones(tActivos.filter((t) => !t.oculto || t.id === c?.taller_id), c?.en_local ? '' : (c?.taller_id ?? preset.taller_id), { vacio: preset.previo ? '— Elegí el taller' : '— Sin asignar todavía (queda en “Cortes a asignar”)' })}</select>
          <span class="ayuda">Elegí el taller al que se lo llevás.</span></div>
        <div class="campo"><label>Artículo *</label>
          <input name="articulo" list="dl-articulos" autocomplete="off" required value="${esc(artSel ? artSel.nombre : (preset.articulo || ''))}" placeholder="Ej: Short Dama Cey">
          <datalist id="dl-articulos">${aActivos.map((a) => `<option value="${esc(a.nombre)}"></option>`).join('')}</datalist>
          <span class="ayuda">${preset.previo ? 'Viene de la tizada. ' : preset.articulo ? 'Viene del Excel. ' : ''}Escribí lo que quieras (ej: “Short Dama Cey + retazos”): si no existe, se crea solo.</span></div>
        ${preset.previo ? `<div class="campo"><label>¿Ya se lo llevó?</label>
          <div class="seg-estado">
            <label><input type="radio" name="estado" value="asignado" checked><span>📐 No, falta cortar</span></label>
            <label><input type="radio" name="estado" value="taller"><span>🟡 Sí, ya lo tiene</span></label>
          </div></div>` : ''}
        ${c && !c.en_local && c.estado !== 'anulado' ? `<div class="campo" data-estado-campo><label>Estado</label>
          <div class="seg-estado ${c.recepciones ? '' : 'tres'}">
            ${c.recepciones ? '' : `<label><input type="radio" name="estado" value="asignado" ${c.estado === 'asignado' ? 'checked' : ''}><span>📐 No se lo llevó</span></label>`}
            <label><input type="radio" name="estado" value="taller" ${c.estado === 'pendiente' ? 'checked' : ''}><span>🟡 En el taller</span></label>
            <label><input type="radio" name="estado" value="entregado" ${c.estado === 'finalizado' ? 'checked' : ''}><span>🟢 Entregado</span></label>
          </div>
          <div class="volver-taller" data-faltan hidden>
            <p class="vt-tit">Figura que ya trajo ${numero(c.recibido)}. ¿Qué pasó?</p>
            <label class="vt-op"><input type="radio" name="vt" value="error" checked><span><b>Me equivoqué, no lo trajo</b><small>Borro las entregas que marqué y vuelve al taller como estaba.</small></span></label>
            <div class="vt-recs" data-recs><p class="muted chico">Cargando entregas…</p></div>
            <label class="vt-op"><input type="radio" name="vt" value="faltan"><span><b>Lo trajo, pero le faltan prendas</b><small>Dejo lo que trajo y escribo cuántas faltan.</small></span></label>
            <div class="campo" data-faltan-campo hidden><input name="faltan" inputmode="numeric" data-miles autocomplete="off" placeholder="¿Cuántas faltan? Ej: 50"></div>
          </div>
          <span class="ayuda" data-estado-ayuda></span></div>` : ''}
        <div class="campo" data-fecha-envio style="max-width:260px"><label>¿Qué día se lo llevaron al taller?</label><input name="fecha_envio" type="date" value="${esc(c ? c.fecha_envio || (c.en_local ? hoyISO() : '') : hoyISO())}" max="${hoyISO()}"><span class="ayuda">Queda en la cuenta del taller como “corte mandado”, sin plata.</span></div>
        <div class="fila-campos">
          <div class="campo"><label data-cant-lbl>Cantidad de prendas *</label><input name="cantidad" inputmode="numeric" data-miles autocomplete="off" required value="${esc(c?.sin_cantidad ? '' : conPuntos(c?.cantidad ?? preset.cantidad ?? ''))}"></div>
          <div class="campo"><label>Precio de confección por unidad (ARS)</label><input name="precio" inputmode="decimal" data-plata autocomplete="off" ${bloqueado ? 'disabled' : ''} value="${esc(c && c.precio_unitario ? centavosATexto(c.precio_unitario) : '')}" placeholder="Ej: 2.000 (lo podés poner después)"><span class="ayuda" data-sugerencia></span></div>
        </div>
        <div class="calculo"><span>Total del corte <span class="muted chico">(cantidad × precio unitario)</span></span><strong data-total>$ 0,00</strong></div>
        <div class="campo"><label>📄 Link del PDF (Drive)</label><input name="pdf_url" type="url" inputmode="url" placeholder="https://drive.google.com/…" value="${esc(c?.pdf_url || '')}"><span class="ayuda">En Drive: tocá el PDF → Compartir → Copiar vínculo, y pegalo acá. Después, manteniendo apretado el corte se abre al toque.</span></div>
        <div class="campo"><label>Observaciones</label><textarea name="observaciones" maxlength="2000">${esc(c ? c.observaciones : preset.observaciones)}</textarea></div>`,
      alAbrir: (el) => {
        const f = el.querySelector('form');
        if (!artSel && preset.articulo) setTimeout(() => f.articulo.dispatchEvent(new Event('change')), 0);
        const recalcular = () => {
          const cant = leerEntero(f.cantidad.value) || 0;
          const pr = aCentavos(f.precio.value) || 0;
          el.querySelector('[data-total]').textContent = pesos(cant * pr);
        };
        // Asignado (falta cortar o llevar): no tiene fecha y la cantidad puede quedar vacía.
        const verFecha = () => {
          const a = f.querySelector('[name=estado]:checked')?.value === 'asignado';
          el.querySelector('[data-fecha-envio]').hidden = a || !f.taller_id.value;
          if (!a && !f.fecha_envio.value && c?.estado === 'asignado') f.fecha_envio.value = hoyISO();
          f.cantidad.required = !a;
          el.querySelector('[data-cant-lbl]').textContent = a ? 'Cantidad (si no la sabés, dejala vacía)' : 'Cantidad de prendas *';
        };
        f.querySelectorAll('[name=estado]').forEach((r) => r.addEventListener('change', verFecha));
        f.taller_id.addEventListener('change', verFecha);
        verFecha();
        f.cantidad.addEventListener('input', recalcular);
        // Estado: volver al taller un corte entregado pide cuántas faltan; marcar entregado lo da por terminado.
        if (c && f.estado) {
          const ayE = el.querySelector('[data-estado-ayuda]'), boxF = el.querySelector('[data-faltan]');
          let recs = null;
          const cargarRecs = async () => {
            if (recs) return;
            recs = [];
            try { recs = (await api(`/cortes/${c.id}`)).lista_recepciones || []; } catch { recs = []; }
            const ult = recs.reduce((m, r) => (!m || r.id > m.id ? r : m), null);
            el.querySelector('[data-recs]').innerHTML = recs.length ? recs.map((r) => `<label class="vt-rec"><input type="checkbox" data-rec="${r.id}" ${recs.length === 1 || r === ult ? 'checked' : ''}> ${fechaAR(r.fecha)} · <b>${numero(r.cantidad)} prendas</b></label>`).join('')
              + '<span class="ayuda">Tildá las entregas que no eran.</span>' : '<p class="muted chico">No hay entregas para borrar.</p>';
          };
          const verVt = () => {
            const vt = f.querySelector('[name=vt]:checked')?.value;
            el.querySelector('[data-recs]').hidden = vt !== 'error';
            el.querySelector('[data-faltan-campo]').hidden = vt !== 'faltan';
          };
          f.querySelectorAll('[name=vt]').forEach((r) => r.addEventListener('change', verVt));
          verVt();
          const verEstado = () => {
            const est = f.querySelector('[name=estado]:checked')?.value;
            const cant = leerEntero(f.cantidad.value) || 0;
            boxF.hidden = !(est === 'taller' && c.recibido > 0 && (cant <= c.recibido || boxF.dataset.abierto));
            if (!boxF.hidden) { boxF.dataset.abierto = '1'; cargarRecs(); }
            ayE.textContent = est === 'entregado' && cant > c.recibido ? `Queda entregado con ${numero(c.recibido)} de ${numero(cant)} (faltan ${numero(cant - c.recibido)} que no va a traer).` : '';
          };
          f.querySelectorAll('[name=estado]').forEach((r) => r.addEventListener('change', verEstado));
          f.faltan.addEventListener('input', () => { const n = leerEntero(f.faltan.value) || 0; if (n > 0) { f.cantidad.value = conPuntos(c.recibido + n); recalcular(); } verEstado(); });
          f.cantidad.addEventListener('input', verEstado);
          verEstado();
        }
        f.precio.addEventListener('input', recalcular);
        // Sugerir el último precio usado para ese artículo
        const sugerir = async () => {
          const art = buscarArt(f.articulo.value);
          const ayuda = el.querySelector('[data-sugerencia]');
          ayuda.textContent = '';
          if (!art || bloqueado) return;
          try {
            const r = await api('/cortes', { query: { articulo_id: art.id } });
            const tid = Number(f.taller_id.value);
            const previo = r.cortes.find((x) => x.taller_id === tid) || r.cortes[0];
            if (previo) {
              ayuda.textContent = `Último precio: ${pesos(previo.precio_unitario)} (corte N.º ${nCorte(previo.numero, previo.parte)}, ${previo.taller_nombre})`;
              if (!f.precio.value) { f.precio.value = centavosATexto(previo.precio_unitario); recalcular(); }
            }
          } catch { /* sin sugerencia */ }
        };
        f.articulo.addEventListener('change', sugerir);
        // Número existente → mostrar sus partes y proponer la letra siguiente
        if (!c) {
          const ayN = f.numero.nextElementSibling;
          const txtN = ayN.textContent;
          f.numero.addEventListener('change', async () => {
            const n = parseInt(f.numero.value, 10);
            ayN.textContent = txtN;
            if (!n) return;
            try {
              const ex = (await api('/cortes', { query: { q: String(n), estado: 'todos' } })).cortes.filter((x) => x.numero === n);
              if (!ex.length) { ayN.textContent = `El N.º ${n} está libre.`; return; }
              const usadas = ex.map((x) => x.parte);
              let sig = 'A';
              while (usadas.includes(sig)) sig = String.fromCharCode(sig.charCodeAt(0) + 1);
              ayN.textContent = `Ya existe: ${ex.map((x) => nCorte(x.numero, x.parte)).join(', ')}. Esta sería la parte ${sig}.`;
              if (!f.parte.value) f.parte.value = sig;
            } catch { /* sin ayuda */ }
          });
          if (preset.numero) f.numero.dispatchEvent(new Event('change'));
        }
        recalcular();
      },
      alEnviar: async (f) => {
        const nombreArt = f.articulo.value.trim().replace(/\s+/g, ' ');
        if (!nombreArt) throw new Error('Escribí el artículo.');
        let art = buscarArt(nombreArt);
        if (!art) art = await crearArticulo(nombreArt, as);
        const cantidad = leerEntero(f.cantidad.value);
        const asignado = f.querySelector('[name=estado]:checked')?.value === 'asignado';
        if (asignado && !f.taller_id.value) throw new Error('Elegí a qué taller va.');
        if (!(asignado && !f.cantidad.value.trim()) && (!cantidad || cantidad < 1)) throw new Error('Ingresá una cantidad válida.');
        const precio = bloqueado ? c.precio_unitario : (f.precio.value.trim() ? aCentavos(f.precio.value) : 0);
        if (precio === null) throw new Error('El precio no es válido (ej: 2.000 o 2.000,50). Si no lo sabés, dejalo vacío.');
        const datos = {
          taller_id: bloqueado ? c.taller_id : (Number(f.taller_id.value) || null),
          pdf_url: f.pdf_url.value.trim() || null,
          articulo_id: art.id, cantidad: cantidad || null, precio_unitario: precio, observaciones: valor(f, 'observaciones'),
          fecha_envio: f.fecha_envio.value || null,
        };
        if (f.estado) {
          datos.estado = f.querySelector('[name=estado]:checked')?.value;
          const box = f.querySelector('[data-faltan]');
          if (datos.estado === 'taller' && box && !box.hidden) {
            if (f.querySelector('[name=vt]:checked')?.value === 'error') {
              datos.borrar_recepciones = [...f.querySelectorAll('[data-rec]:checked')].map((x) => Number(x.dataset.rec));
              if (!datos.borrar_recepciones.length) throw new Error('Tildá la entrega que marcaste por error.');
              if (c && datos.cantidad <= c.recibido && f.faltan.value) datos.cantidad = c.cantidad;
            } else if (cantidad <= c.recibido) throw new Error(`Ya trajo ${numero(c.recibido)}. Escribí cuántas prendas faltan que traiga.`);
          }
        }
        if (!c) { datos.numero = f.numero.value || null; datos.parte = f.parte.value.trim(); }
        const r = c ? await api(`/cortes/${c.id}`, { method: 'PUT', body: datos }) : await api('/cortes', { method: 'POST', body: datos });
        aviso(c ? `Corte N.º ${nCorte(r.numero, r.parte)} actualizado.` : `Corte N.º ${nCorte(r.numero, r.parte)} registrado.`, 'ok');
        resolver(r);
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ───────── Recepción de prendas ─────────
export function formRecepcion(c) {
  const pendiente = Math.max(0, c.cantidad - c.recibido);
  const esAdmin = puede('admin');
  return new Promise((resolver) => {
    abrirModal({
      titulo: `Recibir prendas · Corte N.º ${nCorte(c.numero, c.parte)}`,
      cuerpo: `
        <dl class="ficha" style="margin:0 0 16px">
          <div><dt>Taller</dt><dd>${esc(c.taller_nombre)}</dd></div>
          <div><dt>Artículo</dt><dd>${esc(c.articulo_nombre)}</dd></div>
          <div><dt>Mandado al taller</dt><dd>${c.fecha_envio ? fechaAR(c.fecha_envio) : 'sin fecha'}</dd></div>
          <div><dt>Mandadas / Recibidas</dt><dd>${numero(c.cantidad)} / ${numero(c.recibido)}</dd></div>
          <div><dt>Faltan recibir</dt><dd><strong>${numero(pendiente)}</strong></dd></div>
          <div><dt>Precio unitario</dt><dd>${pesos(c.precio_unitario)}</dd></div>
        </dl>
        <div class="fila-campos">
          <div class="campo"><label>¿Qué día lo recibiste? *</label><input name="fecha" type="date" required value="${hoyISO()}" min="${esc(c.fecha_envio || '')}" max="${hoyISO()}"></div>
          <div class="campo"><label>¿Cuántas prendas trajo? *</label>
            <input name="cantidad" inputmode="numeric" data-miles autocomplete="off" required value="${pendiente > 0 ? conPuntos(pendiente) : ''}">
            <span class="ayuda">Viene puesto el total que falta. Si trajo menos, cambialo.</span></div>
        </div>
        <div class="calculo"><span>Esto se suma a lo que le debés al taller</span><strong data-importe>$ 0,00</strong></div>
        <p class="muted chico" data-quedan style="margin:-6px 0 14px"></p>
        <div data-excedente hidden>
          ${esAdmin ? `
            <div class="aviso-form">La cantidad supera las prendas pendientes. Como administrador podés autorizar el excedente.</div>
            <label class="check"><input type="checkbox" name="autorizar"> Autorizar recepción por encima de lo pendiente</label>
            <div class="campo"><label>Motivo de la autorización *</label><input name="motivo_autorizacion" maxlength="500"></div>`
          : `<div class="error-form" style="display:block">La cantidad supera las prendas pendientes. Solo un administrador puede autorizar un excedente.</div>`}
        </div>
        <div class="campo"><label>Observaciones</label><textarea name="observaciones" maxlength="1000" placeholder="Ej: remito N.º, fallas, etc."></textarea></div>`,
      textoOk: 'Registrar recepción',
      claseOk: 'btn-ok',
      alAbrir: (el) => {
        const f = el.querySelector('form');
        const act = () => {
          const n = leerEntero(f.cantidad.value) || 0;
          el.querySelector('[data-importe]').textContent = pesos(n * c.precio_unitario);
          el.querySelector('[data-excedente]').hidden = !(n > pendiente);
          el.querySelector('[data-quedan]').textContent = n > 0
            ? (n <= pendiente ? `Quedarán ${numero(pendiente - n)} prendas pendientes${pendiente - n === 0 ? ' → el corte se finaliza.' : '.'}` : `Excedente: ${numero(n - pendiente)} prendas por encima de lo pendiente.`)
            : '';
        };
        f.cantidad.addEventListener('input', act);
        f.cantidad.addEventListener('focus', () => f.cantidad.select());
        act();
      },
      alEnviar: async (f) => {
        const cantidad = leerEntero(f.cantidad.value);
        if (!f.fecha.value) throw new Error('Ingresá la fecha de recepción.');
        if (f.fecha.value > hoyISO()) throw new Error('La fecha no puede ser futura.');
        if (!cantidad || cantidad < 1) throw new Error('Ingresá la cantidad recibida.');
        const excede = cantidad > pendiente;
        if (excede) {
          if (!esAdmin) throw new Error(`Solo quedan ${pendiente} prendas pendientes.`);
          if (!f.autorizar.checked) throw new Error('Marcá la autorización del excedente o corregí la cantidad.');
          if (!f.motivo_autorizacion.value.trim()) throw new Error('Ingresá el motivo de la autorización.');
        }
        const r = await api(`/cortes/${c.id}/recepciones`, {
          method: 'POST',
          body: {
            fecha: f.fecha.value, cantidad, observaciones: valor(f, 'observaciones'),
            autorizar_excedente: excede, motivo_autorizacion: excede ? f.motivo_autorizacion.value.trim() : null,
          },
        });
        aviso(`Recepción registrada: ${numero(cantidad)} prendas · ${pesos(cantidad * c.precio_unitario)} acreditados.`, 'ok');
        resolver(r);
      },
      alCerrar: () => resolver(null),
    });
  });
}

export function formEditarRecepcion(r) {
  return new Promise((resolver) => {
    abrirModal({
      titulo: `Editar recepción del ${fechaAR(r.fecha)}`,
      cuerpo: `
        <div class="campo"><label>¿Qué día lo recibiste? *</label><input name="fecha" type="date" required value="${esc(r.fecha)}" max="${hoyISO()}"></div>
        <div class="campo"><label>¿Cuántas prendas trajo? *</label><input name="cantidad" inputmode="numeric" data-miles autocomplete="off" required value="${esc(conPuntos(r.cantidad))}"><span class="ayuda">Se recalcula lo acreditado en la cuenta (prendas × precio del corte).</span></div>
        <div class="campo"><label>Observaciones</label><textarea name="observaciones" maxlength="1000">${esc(r.observaciones)}</textarea></div>`,
      alEnviar: async (f) => {
        const cantidad = leerEntero(f.cantidad.value);
        if (!cantidad || cantidad < 1) throw new Error('Ingresá una cantidad válida.');
        await api(`/recepciones/${r.id}`, { method: 'PUT', body: { fecha: f.fecha.value, cantidad, observaciones: valor(f, 'observaciones') } });
        aviso('Recepción actualizada.', 'ok');
        resolver(true);
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ───────── Pagos y ajustes ─────────
const TITULOS_MOV = { pago: 'Registrar pago', ajuste_pos: 'Ajuste positivo', ajuste_neg: 'Ajuste negativo' };

export async function formMovimiento(tipo = 'pago', preset = {}, mov = null) {
  const ts = await talleres();
  const lista = ts.filter((t) => t.activo || t.id === (mov?.taller_id ?? preset.taller_id));
  const medios = S.config.medios_pago || [];
  tipo = mov?.tipo || tipo;
  return new Promise((resolver) => {
    abrirModal({
      titulo: mov ? 'Editar movimiento' : TITULOS_MOV[tipo],
      cuerpo: `
        <div class="campo"><label>Tipo de movimiento *</label>
          <select name="tipo">
            <option value="pago" ${tipo === 'pago' ? 'selected' : ''}>Pago al taller (resta del saldo)</option>
            <option value="ajuste_pos" ${tipo === 'ajuste_pos' ? 'selected' : ''}>Ajuste positivo (suma al saldo del taller)</option>
            <option value="ajuste_neg" ${tipo === 'ajuste_neg' ? 'selected' : ''}>Ajuste negativo (resta del saldo del taller)</option>
          </select></div>
        <div class="campo"><label>Taller *</label>
          <select name="taller_id" required>${opciones(lista, mov?.taller_id ?? preset.taller_id, { vacio: '— Seleccionar taller —' })}</select>
          <span class="ayuda" data-saldo></span></div>
        <div class="fila-campos">
          <div class="campo"><label>Fecha *</label><input name="fecha" type="date" required value="${esc(mov?.fecha || hoyISO())}"></div>
          <div class="campo"><label>Importe (ARS) *</label><input name="importe" inputmode="decimal" data-plata autocomplete="off" required value="${esc(centavosATexto(mov?.importe))}" placeholder="Ej: 100000"></div>
        </div>
        <div class="campo" data-solo="pago"><label>Medio de pago *</label>
          <select name="medio_pago">${opciones(medios.map((m) => ({ id: m, nombre: m })), mov?.medio_pago, { vacio: '— Seleccionar —' })}
          ${mov?.medio_pago && !medios.includes(mov.medio_pago) ? `<option selected>${esc(mov.medio_pago)}</option>` : ''}</select></div>
        <div class="campo" data-solo="ajuste"><label>Motivo *</label><input name="motivo" maxlength="500" value="${esc(mov?.motivo)}" placeholder="Ej: prendas con fallas, diferencia de precio…"></div>
        <div class="campo"><label>Observaciones</label><textarea name="observaciones" maxlength="1000">${esc(mov?.observaciones)}</textarea></div>
        <div class="calculo" data-resultado hidden></div>`,
      textoOk: mov ? 'Guardar cambios' : 'Registrar',
      alAbrir: (el) => {
        const f = el.querySelector('form');
        let saldo = null;
        const visibilidad = () => {
          const t = f.tipo.value;
          el.querySelector('[data-solo="pago"]').hidden = t !== 'pago';
          el.querySelector('[data-solo="ajuste"]').hidden = t === 'pago';
          el.querySelector('.modal-cab h3').textContent = mov ? 'Editar movimiento' : TITULOS_MOV[t];
        };
        const resultado = () => {
          const box = el.querySelector('[data-resultado]');
          const imp = aCentavos(f.importe.value);
          if (saldo === null || !imp) { box.hidden = true; return; }
          const signo = f.tipo.value === 'ajuste_pos' ? 1 : -1;
          const previo = mov && mov.taller_id === Number(f.taller_id.value) ? saldo - (mov.tipo === 'ajuste_pos' ? 1 : -1) * mov.importe : saldo;
          box.hidden = false;
          box.innerHTML = `<span>Saldo luego del movimiento</span><strong class="${previo + signo * imp < 0 ? 'negativo' : ''}">${pesos(previo + signo * imp)}</strong>`;
        };
        const cargarSaldo = async () => {
          const ayuda = el.querySelector('[data-saldo]');
          saldo = null; ayuda.textContent = '';
          if (!f.taller_id.value) return resultado();
          try {
            const t = await api(`/talleres/${f.taller_id.value}`);
            saldo = t.saldo;
            ayuda.innerHTML = `Saldo actual: <strong class="${saldo < 0 ? 'negativo' : ''}">${pesos(saldo)}</strong>`;
          } catch { /* ignorar */ }
          resultado();
        };
        f.tipo.addEventListener('change', () => { visibilidad(); resultado(); });
        f.importe.addEventListener('input', resultado);
        f.taller_id.addEventListener('change', cargarSaldo);
        visibilidad();
        cargarSaldo();
      },
      alEnviar: async (f) => {
        const t = f.tipo.value;
        const importe = aCentavos(f.importe.value);
        if (!f.taller_id.value) throw new Error('Seleccioná el taller.');
        if (!f.fecha.value) throw new Error('Ingresá la fecha.');
        if (!importe || importe <= 0) throw new Error('Ingresá un importe válido mayor a cero.');
        if (t === 'pago' && !f.medio_pago.value) throw new Error('Seleccioná el medio de pago.');
        if (t !== 'pago' && !f.motivo.value.trim()) throw new Error('Ingresá el motivo del ajuste.');
        const datos = {
          tipo: t, taller_id: Number(f.taller_id.value), fecha: f.fecha.value, importe,
          medio_pago: t === 'pago' ? f.medio_pago.value : null, motivo: t !== 'pago' ? valor(f, 'motivo') : valor(f, 'motivo') || null,
          observaciones: valor(f, 'observaciones'),
        };
        if (mov) await api(`/movimientos/${mov.id}`, { method: 'PUT', body: datos });
        else await api('/movimientos', { method: 'POST', body: datos });
        aviso(mov ? 'Movimiento actualizado.' : `${TITULOS_MOV[t].replace('Registrar p', 'P')} registrado: ${pesos(importe)}.`, 'ok');
        resolver(true);
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ───────── Documentos (Google Drive) ─────────
export function formDocumento(entidad, entidadId) {
  return new Promise((resolver) => {
    abrirModal({
      titulo: 'Vincular documento',
      cuerpo: `
        <p class="muted chico" style="margin-top:0">Pegá el enlace de un archivo de Google Drive (remito, factura, ficha técnica, foto, etc.). Asegurate de que el archivo esté compartido con quienes deban verlo.</p>
        <div class="campo"><label>Nombre *</label><input name="nombre" maxlength="150" required placeholder="Ej: Remito 0001-00012345"></div>
        <div class="campo"><label>Enlace *</label><input name="url" type="url" maxlength="1000" required placeholder="https://drive.google.com/…"></div>`,
      textoOk: 'Vincular',
      alEnviar: async (f) => {
        const url = valor(f, 'url');
        if (!valor(f, 'nombre')) throw new Error('Ingresá un nombre.');
        if (!/^https:\/\//i.test(url)) throw new Error('El enlace debe comenzar con https://');
        await api('/documentos', { method: 'POST', body: { entidad, entidad_id: entidadId, nombre: valor(f, 'nombre'), url } });
        aviso('Documento vinculado.', 'ok');
        resolver(true);
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ───────── Usuarios ─────────
export function formUsuario(u = null) {
  return new Promise((resolver) => {
    abrirModal({
      titulo: u ? `Editar usuario ${u.usuario}` : 'Nuevo usuario',
      cuerpo: `
        <div class="fila-campos">
          <div class="campo"><label>Usuario *</label><input name="usuario" maxlength="40" required value="${esc(u?.usuario)}" ${u ? 'readonly' : ''} autocapitalize="none" autocomplete="off"></div>
          <div class="campo"><label>Nombre completo *</label><input name="nombre" maxlength="80" required value="${esc(u?.nombre)}"></div>
        </div>
        <div class="campo"><label>Rol *</label>
          <select name="rol">
            <option value="operador" ${u?.rol === 'operador' ? 'selected' : ''}>Operador – carga cortes, recepciones, pagos y ajustes</option>
            <option value="consulta" ${u?.rol === 'consulta' ? 'selected' : ''}>Consulta – solo puede ver</option>
            <option value="admin" ${u?.rol === 'admin' ? 'selected' : ''}>Administrador – todo, incluye eliminar, autorizar excedentes y usuarios</option>
          </select></div>
        <div class="campo"><label>${u ? 'Nueva contraseña (dejar vacío para no cambiarla)' : 'Contraseña *'}</label>
          <input name="clave" type="password" minlength="8" autocomplete="new-password" ${u ? '' : 'required'}><span class="ayuda">Mínimo 8 caracteres.</span></div>
        ${u ? `<label class="check"><input type="checkbox" name="activo" ${u.activo ? 'checked' : ''}> Usuario activo</label>` : ''}`,
      alEnviar: async (f) => {
        const datos = { usuario: valor(f, 'usuario'), nombre: valor(f, 'nombre'), rol: f.rol.value, clave: f.clave.value };
        if (!datos.usuario || !datos.nombre) throw new Error('Completá usuario y nombre.');
        if ((!u || datos.clave) && datos.clave.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
        if (u) { datos.activo = f.activo.checked; if (!datos.clave) delete datos.clave; await api(`/usuarios/${u.id}`, { method: 'PUT', body: datos }); }
        else await api('/usuarios', { method: 'POST', body: datos });
        aviso(u ? 'Usuario actualizado.' : 'Usuario creado.', 'ok');
        resolver(true);
      },
      alCerrar: () => resolver(null),
    });
  });
}

export function formClave() {
  abrirModal({
    titulo: 'Cambiar mi contraseña',
    cuerpo: `
      <div class="campo"><label>Contraseña actual *</label><input name="actual" type="password" required autocomplete="current-password"></div>
      <div class="campo"><label>Nueva contraseña *</label><input name="nueva" type="password" minlength="8" required autocomplete="new-password"></div>
      <div class="campo"><label>Repetir nueva contraseña *</label><input name="repetir" type="password" minlength="8" required autocomplete="new-password"></div>`,
    alEnviar: async (f) => {
      if (f.nueva.value.length < 8) throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
      if (f.nueva.value !== f.repetir.value) throw new Error('Las contraseñas nuevas no coinciden.');
      await api('/auth/clave', { method: 'POST', body: { actual: f.actual.value, nueva: f.nueva.value } });
      aviso('Contraseña actualizada.', 'ok');
    },
  });
}
