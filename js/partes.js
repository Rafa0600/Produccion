// Partes de un corte (A, B, C…): qué artículos del Excel le tocan a cada una.
import { esc, numero } from './util.js';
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
