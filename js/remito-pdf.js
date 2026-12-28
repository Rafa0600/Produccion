// Dibuja el remito en una hoja A4 (PDF de verdad, con texto). Usa jsPDF, que se carga solo al entrar a Remitos.
let carga = null, logo = null;
export function cargarPDF() {
  if (window.jspdf && logo) return Promise.resolve();
  return (carga ||= Promise.all([
    new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = new URL('./vendor/jspdf.umd.min.js', import.meta.url).href;
      s.onload = ok; s.onerror = () => { s.remove(); mal(); };
      document.head.appendChild(s);
    }),
    fetch(new URL('../logo-mikra.png', import.meta.url)).then((r) => { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then((b) => { logo = new Uint8Array(b); }),
  ]).catch(() => { carga = null; throw new Error('No se pudo preparar el PDF. Revisá internet y probá de nuevo.'); }));
}
const fAR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const LOGO = 0.7597;   // alto / ancho del logo
const mil = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const numeroRemito = (r) => `${String(r.punto_venta).padStart(4, '0')}-${String(r.numero).padStart(8, '0')}`;
export const archivoRemito = (r) => `Remito ${numeroRemito(r)} ${r.taller_nombre}.pdf`.replace(/[\\/:*?"<>|]/g, ' ');

export function pdfRemito(r, { copias = ['ORIGINAL'] } = {}) {
  const { jsPDF, GState } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `Remito ${numeroRemito(r)}` });
  const X = 10, W = 190, XF = X + W, CD = 128;
  const AZUL = [68, 114, 196], CELESTE = [215, 228, 254];
  const e = r.emisor, d = r.destinatario;
  const tinta = (b) => doc.setTextColor(...(b ? [15, 23, 42] : [51, 60, 82]));
  const t = (txt, x, y, { n = 9.5, b = false, al = 'left', max } = {}) => {
    doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(n);
    let s = String(txt ?? '');
    if (max && doc.getTextWidth(s) > max) { while (s.length > 1 && doc.getTextWidth(s + '...') > max) s = s.slice(0, -1); s += '...'; }
    doc.text(s, x, y, { align: al });
  };
  const dato = (k, v, x, y, n = 9.5, max = 70) => { t(k, x, y, { n, b: true }); const w = doc.getTextWidth(k + ' '); t(v, x + w, y, { n, max: max - w }); };
  const partir = (txt, ancho, n, b = false) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(n); return doc.splitTextToSize(String(txt || ''), ancho); };

  // Renglones: la prenda con nombre largo ocupa más de una línea. La última hoja deja lugar para total y firmas.
  const Y0 = 113, CAB = 7, TOPE = 270, PIE = 72;
  const domic = partir(d.domicilio, 165, 9.5).slice(0, 2);
  const filas = r.items.map((i) => { const l = partir(i.descripcion, 112, 10.5); return { i, l, h: 8.5 + (l.length - 1) * 4.6 }; });
  const alto = (h) => h.reduce((s, f) => s + f.h, 0);
  const hojas = [[]];
  for (const f of filas) { if (Y0 + CAB + alto(hojas.at(-1)) + f.h > TOPE) hojas.push([]); hojas.at(-1).push(f); }
  const obs = r.observaciones ? partir(`Observaciones: ${r.observaciones}`, W, 9.5).slice(0, 6) : [];
  if (Y0 + CAB + alto(hojas.at(-1)) + PIE + obs.length * 4.6 > 285) hojas.push([]);   // total y firmas en hoja aparte
  const total = r.items.reduce((s, i) => s + i.cantidad, 0);

  copias.forEach((copia, nc) => hojas.forEach((hoja, nh) => {
    if (nc || nh) doc.addPage();
    // Marca de agua
    doc.saveGraphicsState(); doc.setGState(new GState({ opacity: 0.07 }));
    doc.addImage(logo, 'PNG', 35, 135, 140, 140 * LOGO, 'logo', 'FAST');
    doc.restoreGraphicsState();
    // Encabezado
    doc.setFillColor(...CELESTE); doc.roundedRect(X, 10, W, 62, 1.5, 1.5, 'F');
    doc.addImage(logo, 'PNG', X + 9, 13, 36, 36 * LOGO, 'logo', 'FAST');
    doc.setFillColor(255, 255, 255); doc.roundedRect(97, 12, 16, 16, 1.5, 1.5, 'F');
    tinta(true);
    t(r.letra, 105, 21.5, { n: 24, b: true, al: 'center' }); t('COD. 00', 105, 25.8, { n: 6.5, al: 'center' });
    t(e.nombre || 'MIKRA', X + 3, 48, { n: 14, b: true, max: 108 });
    tinta();
    let y = 53.5;
    for (const v of [e.domicilio, e.email, e.web, e.telefono && `Teléfono: ${e.telefono}`]) if (v) { t(v, X + 3, y, { max: 108 }); y += 4.4; }
    tinta(true); t('Remito', CD, 20, { n: 20, b: true }); t(copia, XF - 4, 19.5, { n: 8, b: true, al: 'right' });
    tinta();
    y = 30;
    if (e.condicion_iva) { t(e.condicion_iva, CD, y, { n: 10.5, b: true }); y += 6.4; }
    dato('Nro:', numeroRemito(r), CD, y, 11); y += 6.4;
    dato('Fecha Emisión:', fAR(r.fecha), CD, y); y += 6.4;
    for (const [k, v] of [['CUIT:', e.cuit], ['Ing. Brutos:', e.iibb], ['Inicio de Actividad:', e.inicio]]) if (v) { dato(k, v, CD, y); y += 6.4; }
    // Destinatario
    tinta(true); t(`Nombre: ${d.nombre}`, X + 3, 79, { n: 10.5, b: true, max: 180 }); tinta();
    y = 84.5;
    for (const [k, v] of [['Documento:', d.cuit && `${d.cuit.replace(/\D/g, '').length === 11 ? 'CUIT' : 'DNI'} ${d.cuit}`], ['Condición de IVA:', d.condicion_iva]]) if (v) { dato(k, v, X + 3, y, 9.5, 180); y += 5; }
    if (d.domicilio) { dato('Domicilio:', domic[0], X + 3, y, 9.5, 186); if (domic[1]) { y += 5; t(domic[1], X + 3, y); } y += 5; }
    if (r.transporte) dato('Transporte:', r.transporte, X + 3, y, 9.5, 180);
    // Tabla
    const C1 = X + 34, C2 = XF - 34, fin = Y0 + CAB + alto(hoja);
    if (hoja.length) {
      doc.setFillColor(...AZUL); doc.rect(X, Y0, W, CAB, 'F');
      doc.setTextColor(255); 
      t('Código', (X + C1) / 2, Y0 + 4.9, { n: 10, al: 'center' }); t('Prenda', (C1 + C2) / 2, Y0 + 4.9, { n: 10, al: 'center' }); t('Cantidad', (C2 + XF) / 2, Y0 + 4.9, { n: 10, al: 'center' });
      doc.setDrawColor(...AZUL); doc.setLineWidth(0.4); tinta(true);
      let yy = Y0 + CAB;
      for (const { i, l, h } of hoja) {
        t(i.codigo, (X + C1) / 2, yy + 5.6, { n: 11, b: true, al: 'center', max: 32 });
        l.forEach((x, k) => t(x, C1 + 3, yy + 5.6 + k * 4.6, { n: 10.5 }));
        t(mil(i.cantidad), (C2 + XF) / 2, yy + 5.6, { n: 11, al: 'center' });
        yy += h; doc.line(X, yy, XF, yy);
      }
      for (const x of [X, C1, C2, XF]) doc.line(x, Y0, x, fin);
    }
    if (nh === hojas.length - 1) {
      let p = (hoja.length ? fin : Y0) + 5;
      doc.setFillColor(...CELESTE); doc.roundedRect(XF - 72, p, 72, 8, 1, 1, 'F'); tinta(true);
      t('Total unidades:', XF - 31, p + 5.6, { n: 11.5, b: true, al: 'right' }); t(mil(total), XF - 3, p + 5.7, { n: 12.5, b: true, al: 'right' });
      p += 15; tinta();
      obs.forEach((l) => { t(l, X, p); p += 4.6; });
      p += 9; doc.setDrawColor(130); doc.setLineWidth(0.2); doc.setLineDashPattern([1, 0.8], 0);
      for (const k of ['Recibí conforme:', 'Aclaración:', 'DNI:', 'Hora:']) { t(k, 97, p, { n: 11 }); const w = doc.getTextWidth(k); doc.line(97 + w + 2, p + 0.6, XF, p + 0.6); p += 10; }
      doc.setLineDashPattern([], 0);
    }
    tinta(); t(`Pág. ${nh + 1} / ${hojas.length}`, 105, 291, { n: 9, b: true, al: 'center' });
    if (r.anulado) { doc.setTextColor(200, 30, 30); doc.setFont('helvetica', 'bold'); doc.setFontSize(70); doc.text('ANULADO', 60, 220, { angle: 35 }); }
  }));
  return doc.output('blob');
}

const abrir = (blob) => { const u = URL.createObjectURL(blob); setTimeout(() => URL.revokeObjectURL(u), 10 * 60e3); return u; };
const esCelu = () => matchMedia('(pointer:coarse)').matches;
export function guardarPDF(r, op) {
  const a = document.createElement('a');
  a.href = abrir(pdfRemito(r, op)); a.download = archivoRemito(r);
  document.body.appendChild(a); a.click(); a.remove();
}
export function verPDF(r, op) {
  if (!window.open(abrir(pdfRemito(r, op)), '_blank')) guardarPDF(r, op);
}
export const puedeCompartir = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch { return false; } };
export async function compartirPDF(r, op) {
  try { await navigator.share({ files: [new File([pdfRemito(r, op)], archivoRemito(r), { type: 'application/pdf' })], title: `Remito ${numeroRemito(r)}` }); }
  catch (e) { if (e.name !== 'AbortError') guardarPDF(r, op); }
}
// PC: abre directo la ventana de impresión. Celular: abre el PDF en el menú de compartir (ahí está Imprimir).
export function imprimirPDF(r, op) {
  if (esCelu()) return puedeCompartir() ? compartirPDF(r, op) : verPDF(r, op);
  document.getElementById('marco-remito')?.remove();
  const f = document.createElement('iframe');
  f.id = 'marco-remito';
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
  const u = abrir(pdfRemito(r, op));
  f.onload = () => setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { window.open(u, '_blank'); } }, 300);
  f.src = u;
  document.body.appendChild(f);
}
