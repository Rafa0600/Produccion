// Estado compartido de la aplicación y cachés de catálogos.
import { api, esc } from './util.js';

const ROLES = { consulta: 1, operador: 2, admin: 3 };
export const S = { usuario: null, config: {}, cacheTalleres: null, cacheArticulos: null };

export const puede = (rol) => (ROLES[S.usuario?.rol] || 0) >= ROLES[rol];

export async function talleres(forzar = false) {
  if (!S.cacheTalleres || forzar) S.cacheTalleres = await api('/talleres');
  return S.cacheTalleres;
}
export async function articulos(forzar = false) {
  if (!S.cacheArticulos || forzar) S.cacheArticulos = await api('/articulos');
  return S.cacheArticulos;
}
export function invalidarCatalogos() { S.cacheTalleres = null; S.cacheArticulos = null; }

export async function cargarConfig() { S.config = await api('/config'); return S.config; }

export function titulo(t, ayuda = '') {
  document.getElementById('titulo').textContent = t;
  const a = document.getElementById('ayudaPantalla');
  if (a) {
    const oculta = localStorage.getItem('mikra_ayuda_oculta') === '1';
    a.innerHTML = ayuda ? `<span>${ayuda}</span><button type="button" class="ayuda-x" title="Ocultar las explicaciones" aria-label="Ocultar">✕</button>` : '';
    a.hidden = !ayuda || oculta;
    const x = a.querySelector('.ayuda-x');
    if (x) x.onclick = () => { localStorage.setItem('mikra_ayuda_oculta', '1'); a.hidden = true; };
  }
  document.title = `${t} · MIKRA – Gestión de Producción`;
}

/** Botones de la barra superior: [{ texto, icono, clase, rol, accion }] */
export function acciones(lista = [], iconoFn) {
  const visibles = lista.filter((a) => !a.rol || puede(a.rol));
  const html = visibles.map((a, i) =>
    `<button class="btn ${a.clase || ''}" data-i="${i}">${a.icono && iconoFn ? iconoFn(a.icono) : ''}<span class="txt">${esc(a.texto)}</span></button>`).join('');
  // En la PC van en la barra de arriba; en el celular, en una fila grande arriba del contenido.
  for (const id of ['barraAcciones', 'accionesMovil']) {
    const cont = document.getElementById(id);
    if (!cont) continue;
    cont.innerHTML = html;
    cont.hidden = !html;
    cont.onclick = (e) => {
      const b = e.target.closest('button[data-i]');
      if (b) visibles[+b.dataset.i].accion();
    };
  }
}

/** Token de navegación: si cambió la vista mientras se cargaba, se descarta el render. */
let navId = 0;
export const nuevaNavegacion = () => ++navId;
export const vigente = (id) => id === navId;
