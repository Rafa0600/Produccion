// Partes de un corte (A, B, C…): qué artículos del Excel le tocan a cada una.
import { esc, numero, nCorte, aCentavos, centavosATexto } from './util.js';
import { abrirModal } from './ui.js';

const unidades = (filas, art) => filas.filter((f) => f.articulo === art).reduce((s, f) => s + f.u, 0);

// Marcar con tildes qué artículos son de esta parte. Devuelve la lista, o null si cancela.
export function elegirArticulos(titulo, filas, marcados = []) {
  const arts = [...new Set(filas.map((f) => f.articulo))];
  return new Promise((resolver) => {
    abrirModal({
      titulo,
      cuerpo: `<p class="muted" style="margin-top:0">Tildá los artículos que van en esta parte. Lo demás del número queda para las otras partes.</p>
        <div class="partes-lista">${arts.map((a, i) => `<label class="check parte-art"><input type="checkbox" name="a${i}" ${marcados.includes(a) ? 'checked' : ''}>
          <span><b>${esc(a)}</b> <small>${numero(unidades(filas, a))} u</small></span></label>`).join('')}</div>`,
      textoOk: 'Guardar',
      alEnviar: (f) => {
        const sel = arts.filter((a, i) => f[`a${i}`].checked);
        if (!sel.length) throw new Error('Tildá al menos un artículo.');
        resolver(sel);
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ── Asignar un corte del Excel con varios artículos ──
// Modo "Todo junto" (un solo corte) o "Dividir": una parte por artículo, letras por cantidad (A = el que más tiene).
// Se tocan las tarjetas para elegir qué partes se asignan ahora; las otras quedan para después.
// plan (opcional): partes que ya se habían dividido y faltan asignar (letras fijas, sin "Todo junto").
// Devuelve { modo: 'todo' } | { modo: 'dividir', plan: [...todas], elegidas: [...partes] } | null.
const LETRAS = 'ABCDEFGHIJKL'.split('');
export function elegirPartes({ corte, filas, fotos = {}, plan = null }) {
  const coloresDe = (arts) => [...new Set(filas.filter((f) => arts.includes(f.articulo)).map((f) => f.color))].filter((c) => c && c !== '—');
  let partes;
  if (plan) partes = plan.map((p) => ({ ...p }));
  else {
    const arts = [...new Set(filas.map((f) => f.articulo))].map((a) => ({ a, u: unidades(filas, a) })).sort((x, y) => y.u - x.u);
    partes = arts.map((x, i) => ({ parte: LETRAS[i], articulos: [x.a], cantidad: x.u }));
  }
  const total = partes.reduce((s, p) => s + p.cantidad, 0);
  let modo = plan ? 'dividir' : 'todo';
  const sel = new Set(plan ? partes.map((p) => p.parte) : partes.map((p) => p.parte));
  return new Promise((resolver) => {
    abrirModal({
      titulo: plan ? `Corte ${corte} · partes que faltan` : `Asignar corte ${corte}`,
      cuerpo: `<div class="ap">
        ${plan ? `<p class="muted" style="margin-top:0">Este corte ya está dividido. Tocá las partes que asignás ahora.</p>` : `
        <div class="ap-modo" role="tablist">
          <button type="button" data-modo="todo"><span>📦</span><b>Todo junto</b><small>un solo corte · ${numero(total)} u</small></button>
          <button type="button" data-modo="dividir"><span>✂️</span><b>Dividir</b><small>${partes.map((p) => p.parte).join(' · ')} por cantidad</small></button>
        </div>`}
        <div class="ap-tools" data-tools><span data-cuenta></span><button type="button" class="btn-link" data-todas>Todas</button><button type="button" class="btn-link" data-ninguna>Ninguna</button></div>
        <div class="ap-lista">${partes.map((p, i) => {
          const foto = p.articulos.map((a) => fotos[a]).find(Boolean);
          const cols = coloresDe(p.articulos);
          return `<button type="button" class="ap-card" data-i="${i}">
            <span class="ap-foto">${foto ? `<img src="${esc(foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '✂️'}</span>
            <span class="ap-info">
              <span class="ap-nom"><span class="ap-letra">${corte}-${p.parte}</span>${p.articulos.map(esc).join(' + ')}</span>
              ${cols.length ? `<span class="ap-col">${cols.map(esc).join(' · ')}</span>` : ''}
            </span>
            <span class="ap-u">${numero(p.cantidad)}<small>u</small></span>
            <span class="ap-check">✓</span></button>`;
        }).join('')}</div>
        <div class="ap-resumen" data-resumen></div></div>`,
      textoOk: 'Asignar',
      claseOk: 'btn-primario',
      ancho: true,
      alAbrir: (el) => {
        const pintar = () => {
          el.querySelector('.ap').dataset.vista = modo;
          el.querySelectorAll('[data-modo]').forEach((b) => b.classList.toggle('activo', b.dataset.modo === modo));
          el.querySelectorAll('.ap-card').forEach((c) => c.classList.toggle('sel', modo === 'todo' || sel.has(partes[+c.dataset.i].parte)));
          el.querySelector('[data-tools]').hidden = modo === 'todo';
          const elegidas = partes.filter((p) => sel.has(p.parte));
          const quedan = partes.filter((p) => !sel.has(p.parte));
          el.querySelector('[data-cuenta]').textContent = `${elegidas.length} de ${partes.length} elegidas`;
          const btn = el.querySelector('button[type=submit]');
          if (modo === 'todo') {
            el.querySelector('[data-resumen]').innerHTML = `Se carga <b>un solo corte ${esc(String(corte))}</b> con todo: <b>${numero(total)} u</b>.`;
            btn.textContent = 'Asignar todo junto';
          } else {
            const u = elegidas.reduce((s, p) => s + p.cantidad, 0);
            el.querySelector('[data-resumen]').innerHTML = elegidas.length
              ? `Asignás <b>${elegidas.map((p) => corte + '-' + p.parte).join(', ')}</b> · ${numero(u)} u${quedan.length ? `<br><span class="muted">Quedan para después: ${quedan.map((p) => corte + '-' + p.parte).join(', ')}</span>` : ''}`
              : '<span class="muted">Tocá las partes que querés asignar ahora.</span>';
            btn.textContent = elegidas.length > 1 ? `Asignar ${elegidas.length} partes` : 'Asignar';
          }
        };
        el.addEventListener('click', (e) => {
          const m = e.target.closest('[data-modo]');
          if (m) { modo = m.dataset.modo; pintar(); return; }
          if (e.target.closest('[data-todas]')) { partes.forEach((p) => sel.add(p.parte)); pintar(); return; }
          if (e.target.closest('[data-ninguna]')) { sel.clear(); pintar(); return; }
          const c = e.target.closest('.ap-card');
          if (c) {
            if (modo === 'todo') { modo = 'dividir'; sel.clear(); }
            const p = partes[+c.dataset.i].parte;
            sel.has(p) ? sel.delete(p) : sel.add(p);
            pintar();
          }
        });
        pintar();
      },
      alEnviar: () => {
        if (modo === 'todo') return resolver({ modo: 'todo' });
        const elegidas = partes.filter((p) => sel.has(p.parte));
        if (!elegidas.length) throw new Error('Tocá al menos una parte.');
        resolver({ modo: 'dividir', plan: partes, elegidas });
      },
      alCerrar: () => resolver(null),
    });
  });
}

// ── Dividir un corte que ya está cargado (en un taller o sin asignar) ──
// Por artículo (según el Excel) o por cantidad (ej.: trajo una parte y lo que falta queda en otra letra).
// Devuelve [{ parte, articulo, cantidad, articulos_excel }] (la primera es el mismo corte) o null.
export function dividirCorte(c, filas, usadas = []) {
  const primera = c.parte || 'A';
  const libres = LETRAS.filter((l) => l !== primera && !usadas.includes(l));
  const letra = (i) => (i === 0 ? primera : libres[i - 1]);
  const arts = [...new Set(filas.map((f) => f.articulo))].map((a) => ({ a, u: unidades(filas, a) })).sort((x, y) => y.u - x.u);
  // Agrupar las filas del Excel (artículo, color o talle) → una parte por grupo, la más grande primero.
  const grupos = (clave) => {
    const g = new Map();
    for (const f of filas) { const k = clave(f); if (!g.has(k)) g.set(k, { k, u: 0, arts: new Set() }); const x = g.get(k); x.u += f.u; x.arts.add(f.articulo); }
    return [...g.values()].sort((a, b) => b.u - a.u);
  };
  const GR = {
    art: { g: grupos((f) => f.articulo), nombre: (x) => x.k },
    color: { g: grupos((f) => f.color), nombre: (x) => `${c.articulo_nombre} ${x.k}` },
    talle: { g: grupos((f) => f.talle), nombre: (x) => `${c.articulo_nombre} T. ${x.k}` },
  };
  const porGrupo = (m) => {
    const ps = GR[m].g.slice(0, 1 + libres.length).map((x, i) => ({ parte: letra(i), articulo: GR[m].nombre(x), cantidad: x.u, articulos_excel: [...x.arts] }));
    const dif = sinCant ? 0 : c.cantidad - ps.reduce((s, p) => s + p.cantidad, 0);   // si el Excel no da justo, la diferencia va a la primera
    if (ps.length) ps[0].cantidad = Math.max(1, ps[0].cantidad + dif);
    return ps;
  };
  const porArticulo = () => porGrupo('art');
  // Corte ya entregado: se le SUMA una parte nueva (la original queda como está).
  const entregado = c.recibido >= c.cantidad;
  const sinCant = !!c.sin_cantidad;   // asignado desde la tizada: todavía no se sabe la cantidad
  const porCantidad = () => {
    if (sinCant) return [0, 1].map((i) => ({ parte: letra(i), articulo: c.articulo_nombre.split(/\s+y\s+/i)[i] || c.articulo_nombre, cantidad: 0, articulos_excel: [] }));
    if (entregado) return [{ parte: letra(0), articulo: c.articulo_nombre, cantidad: c.cantidad, articulos_excel: [] },
      { parte: letra(1), articulo: c.articulo_nombre, cantidad: 0, articulos_excel: [] }];
    const ya = c.recibido > 0 && c.recibido < c.cantidad ? c.recibido : Math.ceil(c.cantidad / 2);
    return [{ parte: letra(0), articulo: c.articulo_nombre, cantidad: ya, articulos_excel: [] },
      { parte: letra(1), articulo: c.articulo_nombre, cantidad: c.cantidad - ya, articulos_excel: [] }];
  };
  // Si el Excel no tiene datos para ese modo, igual se puede: arranca con dos partes a mano.
  const puede = (m) => m === 'cant' || GR[m].g.length > 1;
  const info = (m, que) => (puede(m) ? `${GR[m].g.length} ${que}` : 'a mano');
  let modo = puede('art') && !entregado ? 'art' : 'cant';
  const armar = () => (modo === 'cant' || !puede(modo) ? porCantidad() : porGrupo(modo));
  const precioIni = c.precio_unitario ? centavosATexto(c.precio_unitario) : '';
  const armar0 = armar;
  const armarP = () => armar0().map((p) => ({ ...p, precio: precioIni }));
  let partes = armarP();
  return new Promise((resolver) => {
    abrirModal({
      titulo: `${entregado ? '➕ Agregar parte al' : '✂️ Dividir'} corte ${nCorte(c.numero, c.parte)}`,
      ancho: true,
      textoOk: entregado ? 'Agregar' : 'Dividir',
      cuerpo: `<div class="dv">
        ${entregado ? `<p class="dv-aviso">Este corte ya está entregado: queda igual y se agrega <b>${c.numero}-${letra(1)}</b> en el mismo taller. Escribí cuántas prendas lleva la parte nueva.</p>` : ''}
        <p class="muted" style="margin-top:0">${sinCant ? 'Todavía no se cortó: podés dejar las cantidades vacías' : `Tiene <b>${numero(c.cantidad)} u</b>`}${c.recibido ? ` y ya trajo <b>${numero(c.recibido)}</b> (se reparte en orden: primero llena la ${c.numero}-${primera}, lo que sobra pasa a la siguiente)` : ''}. Las partes nuevas quedan en el mismo taller y con la misma fecha. Podés cambiar artículo, cantidad y precio de cada parte (después también con ✏️ Editar).</p>
        <div class="ap-modo dv-modos">
          <button type="button" data-dv="art"><span>👕</span><b>Por artículo</b><small>${info('art', 'artículos')}</small></button>
          <button type="button" data-dv="color"><span>🎨</span><b>Por color</b><small>${info('color', 'colores')}</small></button>
          <button type="button" data-dv="talle"><span>📏</span><b>Por talle</b><small>${info('talle', 'talles')}</small></button>
          <button type="button" data-dv="cant"><span>🔢</span><b>Por cantidad</b><small>a mano, las que quieras</small></button>
        </div>
        <p class="muted chico" style="margin:0 0 8px">Podés cambiar el nombre y la cantidad de cada parte, sacar partes o agregar más.</p>
        <div class="dv-lista" data-lista></div>
        <button type="button" class="btn-link" data-mas>＋ Otra parte</button>
        <div class="ap-resumen" data-suma></div></div>`,
      alAbrir: (el) => {
        const pintar = () => {
          el.querySelectorAll('[data-dv]').forEach((b) => b.classList.toggle('activo', b.dataset.dv === modo));
          el.querySelector('[data-lista]').innerHTML = partes.map((p, i) => `<div class="dv-fila">
            <span class="ap-letra">${c.numero}-${p.parte}</span>
            <input data-nom="${i}" value="${esc(p.articulo)}" placeholder="Artículo" autocomplete="off">
            <span class="dv-cant"><input data-cant="${i}" data-miles inputmode="numeric" value="${sinCant && !p.cantidad ? '' : numero(p.cantidad)}" autocomplete="off"><small>u</small></span>
            <span class="dv-precio"><small>$</small><input data-precio="${i}" data-plata inputmode="decimal" value="${esc(p.precio)}" placeholder="precio x u" autocomplete="off"></span>
            ${i === 0 ? `<span class="dv-nota" title="Es el mismo corte: se queda con lo que ya trajo">●</span>` : `<button type="button" class="dv-x" data-x="${i}" title="Quitar">✕</button>`}
            ${p.articulos_excel.length ? `<div class="dv-ex">Excel: ${p.articulos_excel.map(esc).join(' + ')}</div>` : ''}</div>`).join('');
          el.querySelector('[data-mas]').hidden = partes.length >= 1 + libres.length;
          sumar();
        };
        const sumar = () => {
          if (sinCant) { el.querySelector('[data-suma]').innerHTML = partes.map((p) => `<b>${c.numero}-${p.parte}</b> ${p.cantidad ? numero(p.cantidad) + ' u' : 'a confirmar'}`).join(' · '); return; }
          const s = partes.reduce((t, p) => t + (p.cantidad || 0), 0);
          const ok = s === c.cantidad || (entregado && s > c.cantidad);
          el.querySelector('[data-suma]').innerHTML = `${partes.map((p) => `<b>${c.numero}-${p.parte}</b> ${numero(p.cantidad || 0)} u`).join(' · ')}<br>
            <span class="${ok ? 'dv-ok' : 'dv-mal'}">${entregado && s > c.cantidad ? `Se agregan ${numero(s - c.cantidad)} u ✓` : `Suman ${numero(s)} de ${numero(c.cantidad)}`}${ok ? (entregado && s > c.cantidad ? '' : ' ✓') : ` — el corte queda con ${numero(s)} (${s < c.cantidad ? 'menos' : 'más'} ${numero(Math.abs(c.cantidad - s))})`}</span>`;
        };
        el.addEventListener('click', (e) => {
          const m = e.target.closest('[data-dv]');
          if (m) { modo = m.dataset.dv; partes = armarP(); pintar(); return; }
          if (e.target.closest('[data-mas]')) { partes.push({ parte: letra(partes.length), articulo: c.articulo_nombre, cantidad: 0, articulos_excel: [], precio: precioIni }); pintar(); return; }
          const x = e.target.closest('[data-x]');
          if (x) { partes.splice(+x.dataset.x, 1); partes.forEach((p, i) => { p.parte = letra(i); }); pintar(); }
        });
        el.addEventListener('input', (e) => {
          const n = e.target.dataset.nom, k = e.target.dataset.cant, pr = e.target.dataset.precio;
          if (pr !== undefined) { partes[+pr].precio = e.target.value; return; }
          if (n !== undefined) partes[+n].articulo = e.target.value;
          if (k !== undefined) {
            partes[+k].cantidad = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0;
            // Con dos partes, la otra se ajusta sola para que sume el total.
            if (partes.length === 2 && !entregado && !sinCant) { const o = +k === 0 ? 1 : 0; partes[o].cantidad = Math.max(0, c.cantidad - partes[+k].cantidad); el.querySelector(`[data-cant="${o}"]`).value = numero(partes[o].cantidad); }
            sumar();
          }
        });
        pintar();
      },
      alEnviar: () => {
        if (!sinCant && partes.some((p) => !(p.cantidad > 0))) throw new Error('Cada parte tiene que tener prendas.');
        if (partes.some((p) => !p.articulo.trim())) throw new Error('Escribí el artículo de cada parte.');
        const s = partes.reduce((t, p) => t + p.cantidad, 0);
        resolver(partes.map(({ precio, ...p }) => ({ ...p, articulo: p.articulo.trim(), precio_unitario: precio.trim() ? aCentavos(precio) : 0 })));
      },
      alCerrar: () => resolver(null),
    });
  });
}
