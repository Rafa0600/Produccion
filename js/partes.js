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

// Al asignar un corte con varios artículos: ¿todo junto o repartido en A, B, C?
// Devuelve [{ parte, articulos, cantidad }] (una sola entrada = sin dividir) o null si cancela.
export function dividirEnPartes(corte, filas) {
  const arts = [...new Set(filas.map((f) => f.articulo))];
  const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];
  return new Promise((resolver) => {
    abrirModal({
      titulo: `Corte ${corte}: ${arts.length} artículos`,
      cuerpo: `<p class="muted" style="margin-top:0">Si van a talleres distintos (o los querés por separado), elegí una letra para cada artículo.
          Los que tengan la misma letra van juntos. <b>Todo en “—”</b> = un solo corte sin dividir.</p>
        <div class="partes-lista">${arts.map((a, i) => `<div class="parte-fila">
          <span><b>${esc(a)}</b><small>${numero(unidades(filas, a))} u</small></span>
          <select name="p${i}"><option value="">—</option>${LETRAS.slice(0, Math.max(2, arts.length)).map((l) => `<option>${l}</option>`).join('')}</select></div>`).join('')}</div>
        <button type="button" class="btn-link" data-auto>Una letra para cada uno (A, B, C…)</button>`,
      textoOk: 'Seguir',
      alAbrir: (el) => {
        const f = el.querySelector('form');
        el.querySelector('[data-auto]').addEventListener('click', () => arts.forEach((a, i) => { f[`p${i}`].value = LETRAS[i] || ''; }));
      },
      alEnviar: (f) => {
        const letra = arts.map((a, i) => f[`p${i}`].value);
        if (letra.every((l) => !l)) return resolver([{ parte: '', articulos: [], cantidad: null }]);
        if (letra.some((l) => !l)) throw new Error('Poné una letra a todos los artículos (o dejalos todos en “—”).');
        const grupos = {};
        arts.forEach((a, i) => { (grupos[letra[i]] ||= []).push(a); });
        const partes = Object.keys(grupos).sort();
        if (partes.length === 1) return resolver([{ parte: '', articulos: [], cantidad: null }]);
        resolver(partes.map((p) => ({ parte: p, articulos: grupos[p], cantidad: grupos[p].reduce((s, a) => s + unidades(filas, a), 0) })));
      },
      alCerrar: () => resolver(null),
    });
  });
}
