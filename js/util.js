// Utilidades generales: API, formato ARS, fechas DD/MM/AAAA, escape HTML, CSV.

export class ErrorApi extends Error {
  constructor(mensaje, status, datos) { super(mensaje); this.status = status; this.datos = datos; }
}

// Desde la página de GitHub (rafa0600.github.io/Produccion) se entra con la clave de las apps
// (la misma de Pedidos, Cambios, Stock…) y se habla con el Worker publicado.
export const MODO_CLAVE = location.hostname.endsWith('github.io');
const API_BASE = MODO_CLAVE ? 'https://mikra-produccion.rafaelassir.workers.dev' : '';
const K_PROPIA = 'mikra_produccion_clave';
export const leerClave = () => localStorage.getItem(K_PROPIA) || localStorage.getItem('mikra_clave_stock') || localStorage.getItem('clave_hist') || '';
export const guardarClave = (c) => localStorage.setItem(K_PROPIA, c);
export const olvidarClave = () => localStorage.removeItem(K_PROPIA);

let alVencerSesion = () => {};
export function configurarSesion(fn) { alVencerSesion = fn; }

export async function api(ruta, { method = 'GET', body, query } = {}) {
  let url = API_BASE + '/api' + ruta;
  if (query) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
    const s = p.toString();
    if (s) url += '?' + s;
  }
  let resp;
  try {
    resp = await fetch(url, {
      method,
      credentials: MODO_CLAVE ? 'omit' : 'same-origin',
      headers: { 'x-mikra': '1', ...(MODO_CLAVE ? { 'x-clave': leerClave() } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ErrorApi('No hay conexión con el servidor. Revisá tu conexión a internet.', 0);
  }
  let datos = null;
  try { datos = await resp.json(); } catch { /* sin cuerpo */ }
  if (!resp.ok) {
    if (resp.status === 401 && datos?.sesion === false) alVencerSesion(datos);
    throw new ErrorApi(datos?.error || `Error ${resp.status}`, resp.status, datos);
  }
  return datos;
}

// ── Escape HTML ──
const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => (v === null || v === undefined ? '' : String(v).replace(/[&<>"']/g, (c) => MAPA[c]));

// ── Dinero (centavos ⇄ pesos) ──
const fmtARS = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtNum = new Intl.NumberFormat('es-AR');
const fmtARS0 = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 0 });
/** $ 2.000 (sin decimales si el importe es redondo; $ 2.000,50 si tiene centavos) */
export const pesos = (centavos) => ((centavos || 0) % 100 === 0 ? fmtARS0 : fmtARS).format((centavos || 0) / 100);
export const numero = (n) => fmtNum.format(n || 0);

/** Convierte lo que escribe el usuario ("2.000", "2000,50", "$ 1.500,75") a centavos. null si es inválido. */
export function aCentavos(texto) {
  if (texto === null || texto === undefined) return null;
  let s = String(texto).replace(/[$\s]/g, '').replace(/,$/, '').trim();
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}
/** Centavos a texto editable con puntos de miles ("2.000" o "2.000,50") */
export function centavosATexto(c) {
  if (c === null || c === undefined) return '';
  const p = c / 100;
  const [ent, dec] = p.toFixed(2).split('.');
  return conPuntos(ent) + (dec === '00' ? '' : ',' + dec);
}
/** "1000000" → "1.000.000" */
export const conPuntos = (digitos) => String(digitos).replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** Lee un entero escrito con puntos ("2.000" → 2000). NaN si no hay número. */
export const leerEntero = (v) => parseInt(String(v ?? '').replace(/[.\s]/g, ''), 10);

// Al escribir en un campo con data-miles (cantidades) o data-plata (montos, con coma decimal)
// se ponen solos los puntos de miles: 2000 → 2.000 · 1000000 → 1.000.000 · 2000,5 → 2.000,5
if (typeof document !== 'undefined') {
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || !(el.hasAttribute('data-miles') || el.hasAttribute('data-plata'))) return;
    const plata = el.hasAttribute('data-plata');
    const v = el.value;
    const pos = el.selectionStart ?? v.length;
    const cuenta = (t) => (t.match(plata ? /[\d,]/g : /\d/g) || []).length;   // dígitos (y coma) antes del cursor
    const antes = cuenta(v.slice(0, pos));
    let ent = v, dec = null;
    if (plata && v.includes(',')) { const i = v.indexOf(','); ent = v.slice(0, i); dec = v.slice(i + 1).replace(/\D/g, '').slice(0, 2); }
    ent = ent.replace(/\D/g, '');
    const nuevo = (ent ? conPuntos(ent) : (dec !== null ? '0' : '')) + (dec !== null ? ',' + dec : '');
    if (nuevo === v) return;
    el.value = nuevo;
    let k = 0, p = 0;
    while (p < nuevo.length && k < antes) { if (/[\d,]/.test(nuevo[p]) && (plata || nuevo[p] !== ',')) k++; p++; }
    try { el.setSelectionRange(p, p); } catch { /* algunos tipos no dejan */ }
  });
}

// ── Fechas ──
export function fechaAR(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
export function fechaHoraAR(sqlUtc) {
  if (!sqlUtc) return '';
  const d = new Date(sqlUtc.replace(' ', 'T') + (sqlUtc.endsWith('Z') ? '' : 'Z'));
  if (isNaN(d)) return sqlUtc;
  return d.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function hoyISO() {
  return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
}
export function inicioMesISO() { return hoyISO().slice(0, 8) + '01'; }
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export function mesCorto(ym) { const [y, m] = ym.split('-'); return `${MESES[+m - 1]} ${y.slice(2)}`; }

// ── CSV (Excel en español usa ;) ──
export function descargarCSV(nombre, columnas, filas) {
  const celda = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lineas = [columnas.map((c) => celda(c.titulo)).join(';')];
  for (const f of filas) lineas.push(columnas.map((c) => celda(c.csv ? c.csv(f) : f[c.campo])).join(';'));
  const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export const csvPesos = (c) => ((c || 0) / 100).toFixed(2).replace('.', ',');

export function debounce(fn, ms = 300) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** Número de corte con su parte: 210-A */
export const nCorte = (n, p) => `${n}${p ? '-' + p : ''}`;
