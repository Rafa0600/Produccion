// Pantallas del sistema.
import { api, esc, pesos, numero, fechaAR, fechaHoraAR, hoyISO, inicioMesISO, mesCorto, descargarCSV, csvPesos, debounce, nCorte } from './util.js';
import { icono, aviso, abrirModal, confirmar, cargando, etqEstado, etqActivo, etqTipo, NOMBRE_TIPO, queSaldo, progreso, montarTabla, opciones, tj } from './ui.js';
import { S, puede, talleres, articulos, invalidarCatalogos, titulo, acciones, nuevaNavegacion, vigente } from './nucleo.js';
import { montarCortesColor, punto, tablaTalles, accionDividir, editarNota, verHistorial, seLoLlevo, quitarAsignacion, textoAsignado } from './cortes-color.js';
import { abrirEstadoCuenta } from './estado-cuenta.js';
import { abrirRecibidos, verTizadas, esReciente, verPagos } from './recibidos.js';
import { elegirPartes } from './partes.js';
import { formTaller, formArticulo, formCorte, formRecepcion, formEditarRecepcion, formMovimiento, formDocumento, formUsuario } from './formularios.js';

const V = () => document.getElementById('vista');
const claseSaldo = (s) => (s < 0 ? 'negativo' : '');
const ICO = { envio: '✂️', recepcion: '📦', pago: '💵', ajuste_pos: '➕', ajuste_neg: '➖' };
const icoTipo = (t) => `<span class="icono-tipo ${t}">${ICO[t] || '•'}</span>`;
// Tarjeta de un taller con su saldo (Inicio, Talleres, Cuánto le debo).
const tjSaldo = (t) => tj({
  tit: esc(t.nombre) + (t.activo === 0 ? ' <span class="etq etq-inactivo">Inactivo</span>' : ''),
  sub: t.prendas_pendientes ? `${t.cortes_pendientes ? numero(t.cortes_pendientes) + ' cortes · ' : ''}faltan ${numero(t.prendas_pendientes)} prendas` : 'No tiene cortes pendientes',
  der: pesos(Math.abs(t.saldo)), claseDer: claseSaldo(t.saldo), derSub: t.saldo > 0 ? 'le debés' : t.saldo < 0 ? 'te debe' : 'al día',
});
const err = (cont, e) => { cont.innerHTML = `<div class="tarjeta"><div class="vacio">⚠️ ${esc(e.message)}</div></div>`; };

// ═══════════════════════════ INICIO ═══════════════════════════
export async function vPanel() {
  const nav = nuevaNavegacion();
  titulo('MIKRA');
  acciones([]);
  V().innerHTML = `<div class="inicio">
    <a class="boton-grande cortes" href="#/cortes"><span class="bg-ico">✂️</span><span class="bg-txt"><b>Cortes</b><small data-k="cortes">&nbsp;</small></span><span class="bg-flecha">›</span></a>
    <a class="boton-grande talleres" href="#/talleres"><span class="bg-ico">🏭</span><span class="bg-txt"><b>Talleres</b><small data-k="talleres">&nbsp;</small></span><span class="bg-flecha">›</span></a>
    <button type="button" class="boton-grande recibidos" data-recibidos><span class="bg-ico">📥</span><span class="bg-txt"><b>Cortes recibidos</b><small>Lo que trajeron, de qué fecha a qué fecha → WhatsApp</small></span><span class="bg-flecha">›</span></button>
    <a class="boton-grande remitos" href="#/remitos"><span class="bg-ico">🧾</span><span class="bg-txt"><b>Remitos</b><small>Hacer un remito, ver los anteriores e imprimir</small></span><span class="bg-flecha">›</span></a>
    <a class="boton-grande resumen" href="#/resumen"><span class="bg-ico">📊</span><span class="bg-txt"><b>Resumen y estadísticas</b><small>Totales, cada taller y gráficos</small></span><span class="bg-flecha">›</span></a>
    ${puede('operador') ? `<div class="inicio-chicos"><a href="#/recepciones" class="btn">📦 Recibir prendas</a><a href="#/pagos" class="btn">💵 Pagos</a></div>` : ''}
    <a class="inicio-ayuda" href="#/ayuda">${icono('ayuda')} ¿Cómo funciona?</a>
  </div>`;
  V().querySelector('[data-recibidos]').addEventListener('click', abrirRecibidos);
  try {
    const d = await api('/dashboard');
    if (!vigente(nav)) return;
    const k = d.kpi;
    V().querySelector('[data-k=cortes]').innerHTML = `${punto('pendiente')} ${numero(k.cortes_pendientes)} en talleres${k.para_asignar ? ` &nbsp;🆕 ${numero(k.para_asignar)} para asignar` : ''}`;
    V().querySelector('[data-k=talleres]').textContent = `Les debés ${pesos(k.saldo_total)}`;
  } catch { /* los botones igual funcionan */ }
}

// ═══════════════════════════ ¿CÓMO FUNCIONA? ═══════════════════════════
export function vAyuda() {
  nuevaNavegacion();
  titulo('¿Cómo funciona?', 'Todo lo que hace falta saber para usar el sistema, en 2 minutos.');
  acciones([]);
  localStorage.removeItem('mikra_pasos_oculto');
  localStorage.removeItem('mikra_ayuda_oculta');
  V().innerHTML = `<div class="ayuda-doc">
    <div class="tarjeta"><div class="tarjeta-cuerpo">
      <h2>La idea en una frase</h2>
      <p>Mandás cortes a los talleres, ellos te devuelven las prendas cosidas y vos les pagás. El sistema lleva la cuenta de <b>qué tiene cada taller</b> y <b>cuánto le debés</b>.</p>
    </div></div>

    <div class="tarjeta"><div class="tarjeta-cuerpo">
      <h2><span class="paso-n">1</span> Mandar un corte al taller</h2>
      <p>Menú <b>1 · Cortes</b> → botón <b>Nuevo corte</b>. Elegís el taller, el modelo, cuántas prendas y cuánto le pagás por cada una, y el día que se lo mandaste.</p>
      <p class="nota">Mandar un corte <b>no suma plata</b> a la cuenta del taller: solo queda anotado que lo tiene.</p>
      <p><b>Cortes con letra:</b> si un mismo número se reparte en varios modelos o talleres, cada parte lleva una letra: <b>433-A</b>, <b>433-B</b>, <b>433-C</b>… Al escribir el número, el sistema te muestra las partes para que elijas.</p>
    </div></div>

    <div class="tarjeta"><div class="tarjeta-cuerpo">
      <h2><span class="paso-n">2</span> Recibir las prendas</h2>
      <p>Menú <b>2 · Recibir prendas</b>. Escribís el número de corte, ponés el día y cuántas prendas trajo.</p>
      <p>Se puede recibir <b>de a partes</b>. Ejemplo: corte de 500 prendas a $ 2.000. Trae 150, después 200, después 100 → recibiste 450, faltan 50. Ya le debés $ 900.000 (450 × $ 2.000) y los $ 100.000 restantes se suman cuando traiga las 50 que faltan.</p>
      <p class="nota">No se puede recibir más de lo que falta. Si de verdad pasó, solo el administrador lo puede autorizar, escribiendo el motivo.</p>
    </div></div>

    <div class="tarjeta"><div class="tarjeta-cuerpo">
      <h2><span class="paso-n">3</span> Pagarle al taller</h2>
      <p>Menú <b>3 · Pagos</b> → <b>Registrar pago</b>. Cada pago <b>resta</b> de lo que le debés.</p>
      <p><b>Ajustes:</b> para corregir la cuenta por otra cosa. <i>Ajuste que suma</i> = le debés más (por ejemplo, una compra que pagó el taller). <i>Ajuste que resta</i> = le debés menos (por ejemplo, un descuento por préstamo). Siempre con un motivo.</p>
    </div></div>

    <div class="tarjeta"><div class="tarjeta-cuerpo">
      <h2>¿Cuánto le debo a cada taller?</h2>
      <p><b>Lo que le debés = prendas que recibiste − lo que ya le pagaste.</b></p>
      <p>Entrando a un taller ves arriba lo que le debés y <b>los cortes que todavía tiene</b> (cuándo se los mandaste y cuántas prendas faltan). En la pestaña <b>Cuenta corriente</b> está todo en orden de fecha: corte mandado, prendas recibidas, pagos… con el saldo después de cada uno.</p>
      <p>Con <b>🧾 Cuenta para el taller</b> armás su cuenta (saldo anterior, cortes, total, abonado y lo que queda) y la mandás por WhatsApp como imagen o texto, o la imprimís en la ticketera.</p>
      <p class="nota">Si un número aparece <span class="negativo"><b>en rojo</b></span>, es al revés: el taller le debe a MIKRA (por ejemplo, si le pagaste por adelantado).</p>
    </div></div>

    <div class="tarjeta"><div class="tarjeta-cuerpo">
      <h2>Quién puede hacer qué</h2>
      <p><b>Administrador:</b> todo, incluso borrar, autorizar excedentes y crear usuarios. <b>Operador:</b> carga cortes, prendas recibidas y pagos. <b>Consulta:</b> solo mira e imprime.</p>
      <p class="nota">Todo lo que se carga queda registrado con quién lo hizo y cuándo (menú Historial de cambios).</p>
    </div></div>
  </div>`;
}

// ═══════════════════════════ TALLERES ═══════════════════════════
let verOcultos = false;
const saldoTxt = (s) => (s > 0 ? `Le debés ${pesos(s)}` : s < 0 ? `A tu favor ${pesos(-s)}` : 'Al día');
const saldoClase = (s) => (s > 0 ? 'debo' : s < 0 ? 'favor' : 'cero');

export async function vTalleres() {
  const nav = nuevaNavegacion();
  titulo('Talleres', 'Tocá un taller para ver sus cortes y cuánto le debés.');
  acciones([{ texto: 'Nuevo taller', icono: 'mas', clase: 'btn-primario', rol: 'operador', accion: async () => { const id = await formTaller(); if (id) location.hash = `#/talleres/${id}`; } }], icono);
  V().innerHTML = cargando();
  let lista;
  try { lista = await talleres(true); } catch (e) { return err(V(), e); }
  if (!vigente(nav)) return;
  lista = [...lista].sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999) || a.nombre.localeCompare(b.nombre));
  const escondido = (t) => t.oculto || !t.activo;
  const dibujar = () => {
    const ocultos = lista.filter(escondido).length;
    const visibles = lista.filter((t) => verOcultos || !escondido(t));
    V().innerHTML = `
      <div class="talleres-cab">${puede('operador') ? `<button type="button" class="btn btn-chico" data-ordenar title="Ordenar u ocultar talleres">✏️ Ordenar / ocultar</button>` : ''}</div>
      <div class="talleres-grilla">${visibles.map((t) => `
        <a class="taller-btn ${escondido(t) ? 'escondido' : ''}" href="#/talleres/${t.id}">
          <b>${esc(t.nombre)}</b>
          <small class="saldo-${saldoClase(t.saldo)}">${saldoTxt(t.saldo)}</small>
          ${t.cortes_pendientes ? `<small class="muted">${punto('pendiente')} ${numero(t.cortes_pendientes)} ${t.cortes_pendientes === 1 ? 'corte' : 'cortes'}</small>` : ''}
          ${escondido(t) ? '<span class="etq etq-inactivo">oculto</span>' : ''}
        </a>`).join('') || '<div class="vacio">No hay talleres. Tocá “Nuevo taller”.</div>'}</div>
      ${ocultos ? `<button type="button" class="ver-ocultos" data-ver>${verOcultos ? 'Esconder los ocultos' : `Ver ocultos (${ocultos})`}</button>` : ''}`;
    V().querySelector('[data-ver]')?.addEventListener('click', () => { verOcultos = !verOcultos; dibujar(); });
    V().querySelector('[data-ordenar]')?.addEventListener('click', editarOrden);
  };
  const editarOrden = () => {
    const orden = lista.map((t) => ({ id: t.id, nombre: t.nombre, oculto: !!t.oculto }));
    abrirModal({
      titulo: 'Ordenar y ocultar talleres', textoOk: 'Guardar',
      cuerpo: `<p class="muted" style="margin-top:0">Con las flechas cambiás el orden. Con el ojo lo ocultás (no se borra: queda en “Ver ocultos”).</p><div class="orden-lista" data-ol></div>`,
      alAbrir: (el) => {
        const ol = el.querySelector('[data-ol]');
        const pintar = () => {
          ol.innerHTML = orden.map((t, i) => `<div class="orden-fila ${t.oculto ? 'oculto' : ''}">
            <span class="orden-n">${i + 1}</span><b>${esc(t.nombre)}</b>
            <button type="button" class="btn btn-chico" data-sube="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button>
            <button type="button" class="btn btn-chico" data-baja="${i}" ${i === orden.length - 1 ? 'disabled' : ''} aria-label="Bajar">▼</button>
            <button type="button" class="btn btn-chico" data-ojo="${i}" title="${t.oculto ? 'Mostrar' : 'Ocultar'}">${t.oculto ? '🙈' : '👁'}</button></div>`).join('');
        };
        ol.addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.sube) { const i = +b.dataset.sube; [orden[i - 1], orden[i]] = [orden[i], orden[i - 1]]; }
          if (b.dataset.baja) { const i = +b.dataset.baja; [orden[i + 1], orden[i]] = [orden[i], orden[i + 1]]; }
          if (b.dataset.ojo) orden[+b.dataset.ojo].oculto = !orden[+b.dataset.ojo].oculto;
          pintar();
        });
        pintar();
      },
      alEnviar: async () => {
        await api('/talleres-orden', { method: 'PUT', body: { orden: orden.map((t) => t.id), ocultos: orden.filter((t) => t.oculto).map((t) => t.id) } });
        aviso('Orden guardado.', 'ok');
        invalidarCatalogos();
        vTalleres();
      },
    });
  };
  dibujar();
}

const fTaller = { estado: '', articulo_id: '', q: '' };
// Buscador de cortes: número (441, 441-b, 441b), modelo, código, taller, nota, artículos del Excel o cantidad.
function coincideCorte(c, texto) {
  const nrm = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const palabras = nrm(texto).trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const num = nrm(nCorte(c.numero, c.parte));
  const todo = nrm([num, num.replace('-', ''), c.articulo_nombre, c.articulo_codigo, c.taller_nombre, c.observaciones, c.articulos_excel, c.cantidad].join(' '));
  return palabras.every((p) => (/^\d+(-?[a-z]{1,2})?$/.test(p) ? num.startsWith(p.replace(/^(\d+)([a-z])/, '$1-$2')) || num.replace('-', '').startsWith(p) || todo.includes(' ' + p) : todo.includes(p)));
}
let tallerFiltrado = null;

export async function vTaller(id, pestana = 'cortes') {
  const nav = nuevaNavegacion();
  titulo('Taller');
  acciones([]);
  V().innerHTML = cargando();
  let t;
  try { t = await api(`/talleres/${id}`); } catch (e) { return err(V(), e); }
  if (!vigente(nav)) return;
  if (tallerFiltrado !== t.id) { fTaller.estado = ''; fTaller.articulo_id = ''; tallerFiltrado = t.id; }
  const enCuenta = pestana === 'cuenta';
  titulo(t.nombre, enCuenta ? 'Todos los movimientos, lo más nuevo arriba. <b>Suma</b> = prendas que trajo. <b>Resta</b> = lo que le pagaste.' : 'Sus cortes. Tocá uno para ver todo; mantenelo apretado para abrir el PDF.');
  acciones([
    { texto: 'Nuevo corte', icono: 'mas', clase: 'btn-primario', rol: 'operador', accion: async () => { if (await formCorte(null, { taller_id: t.id })) vTaller(id, pestana); } },
    { texto: 'Registrar pago', icono: 'pago', rol: 'operador', accion: async () => { if (await formMovimiento('pago', { taller_id: t.id })) vTaller(id, pestana); } },
    { texto: '🧾 Cuenta para el taller', clase: 'btn-wa', accion: () => abrirEstadoCuenta(t, { imprimir: (rango) => imprimirTicketTaller(t, rango) }) },
    { texto: 'Editar taller', icono: 'editar', rol: 'operador', accion: async () => { if (await formTaller(t)) vTaller(id, pestana); } },
  ], icono);
  V().innerHTML = `
    <a class="volver" href="#/talleres">${icono('volver')} Talleres</a>
    <div class="taller-cab">
      <div class="taller-nombre"><h2>${esc(t.nombre)}</h2>${[t.responsable, t.telefono].filter(Boolean).length ? `<div class="muted">${[t.responsable, t.telefono ? `<a href="tel:${esc(t.telefono)}">${esc(t.telefono)}</a>` : ''].filter(Boolean).map((x, i) => (i === 0 && t.responsable ? esc(x) : x)).join(' · ')}</div>` : ''}</div>
      <a class="saldo-caja ${saldoClase(t.saldo)}" href="#/talleres/${t.id}${enCuenta ? '' : '/cuenta'}">
        <span>${t.saldo > 0 ? 'Le debés' : t.saldo < 0 ? 'Te queda a favor' : 'Están al día'}</span>
        <b>${pesos(Math.abs(t.saldo))}</b>
        <small>${enCuenta ? '‹ Volver a los cortes' : 'Ver cuenta corriente ›'}</small>
      </a>
    </div>
    <button type="button" class="btn btn-ver-pagos" data-ver-pagos>💵 Ver pagos</button>
    <div data-pestana></div>`;
  V().querySelector('[data-ver-pagos]').addEventListener('click', () => verPagos(t, {
    editar: puede('operador') ? (p) => formMovimiento('pago', {}, p) : null, alCambiar: () => vTaller(id, pestana) }));
  const cont = V().querySelector('[data-pestana]');
  if (enCuenta) return cuentaCorriente(cont, t.id, nav);
  const cortes = t.cortes || [];
  const arts = [...new Map(cortes.map((c) => [c.articulo_id, { id: c.articulo_id, nombre: c.articulo_nombre }])).values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  cont.innerHTML = `<div class="tarjeta">
    <div class="cc-filtros">
      <input data-qt type="search" placeholder="🔍 Buscar N.º, modelo, nota…" value="${esc(fTaller.q)}" autocomplete="off">
      <select data-art>${opciones(arts, fTaller.articulo_id, { vacio: `Todos los modelos (${arts.length})` })}</select>
      <div class="chips" data-chips></div>
    </div>
    <div data-lista></div></div>`;
  const dibujar = () => {
    const base = cortes.filter((c) => (!fTaller.articulo_id || c.articulo_id === Number(fTaller.articulo_id)) && coincideCorte(c, fTaller.q));
    const n = (e) => base.filter((c) => !e || c.estado === e).length;
    cont.querySelector('[data-chips]').innerHTML = [['', 'Todos'], ['asignado', 'Por llevar'], ['pendiente', 'En el taller'], ['finalizado', 'Entregados']].filter(([e]) => e !== 'asignado' || n(e) || fTaller.estado === e).map(([e, x]) =>
      `<button type="button" class="chip ${fTaller.estado === e ? 'activo' : ''}" data-e="${e}">${e ? punto(e) : ''}${x} <span>${n(e)}</span></button>`).join('');
    // Primero los que están en el taller (amarillos), después los entregados (verdes); cada grupo por número, del más nuevo.
    const ORD = { asignado: 0, pendiente: 1, local: 1, finalizado: 2, anulado: 3 };
    const l = base.filter((c) => !fTaller.estado || c.estado === fTaller.estado)
      .sort((a, b) => (ORD[a.estado] ?? 9) - (ORD[b.estado] ?? 9) || b.numero - a.numero || String(a.parte).localeCompare(String(b.parte)));
    montarCortesColor(cont.querySelector('[data-lista]'), l, { estilo: 'tarjeta', alCambiar: () => vTaller(id), vacio: fTaller.q ? `Ningún corte con “${esc(fTaller.q)}”.` : 'Este taller no tiene cortes con estos filtros.' });
  };
  cont.querySelector('[data-qt]').addEventListener('input', debounce((e) => { fTaller.q = e.target.value; dibujar(); }, 120));
  cont.querySelector('[data-art]').addEventListener('change', (e) => { fTaller.articulo_id = e.target.value; dibujar(); });
  cont.querySelector('[data-chips]').addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (b) { fTaller.estado = b.dataset.e; dibujar(); } });
  dibujar();
}

// Ticket del taller en la ticketera (depósito u oficina), desde la PC o el celular.
function imprimirTicketTaller(t, rango = {}) {
  abrirModal({
    titulo: `Imprimir ticket · ${t.nombre}`, textoOk: 'Imprimir',
    cuerpo: `<p class="muted" style="margin-top:0">Sale como cuenta corriente: saldo anterior, cortes recibidos, total, lo abonado y lo que queda; abajo los cortes que tiene.</p>
      <div class="campo"><label>¿En qué ticketera?</label>
        <label class="check"><input type="radio" name="target" value="deposito" checked> 📦 Depósito</label>
        <label class="check"><input type="radio" name="target" value="oficina"> 🏢 Oficina</label></div>`,
    alEnviar: async (f) => {
      const target = f.querySelector('[name=target]:checked').value;
      const r = await api(`/talleres/${t.id}/imprimir`, { method: 'POST', body: { target, desde: rango.desde, hasta: rango.hasta } });
      if (!r.agentOnline) aviso('🔴 La PC de las impresoras está desconectada: el ticket sale cuando se conecte.', 'error');
      else { aviso('Mandado. Imprimiendo…'); seguirImpresion(r.id, target); }
    },
  });
}

async function seguirImpresion(id, target) {
  const nombre = { deposito: 'el depósito', oficina: 'la oficina' };
  const fin = Date.now() + 45000;
  while (Date.now() < fin) {
    await new Promise((r) => setTimeout(r, 1500));
    let j; try { j = await api(`/imprimir/${encodeURIComponent(id)}`); } catch { continue; }
    if (j.status === 'printed' || j.status === 'done') return aviso(`✅ Impreso en ${nombre[target]}.`, 'ok');
    if (j.status === 'error') return aviso('⚠️ Error al imprimir: ' + (j.error || ''), 'error');
    if (j.status === 'cancelled' || j.status === 'expired') return;
    if (j.status === 'offline') {
      const otra = target === 'deposito' ? 'oficina' : 'deposito';
      if (await confirmar({ titulo: 'La ticketera no responde', mensaje: `La de ${nombre[target]} no contesta (¿apagada o sin papel?). ¿La mando a ${nombre[otra]}?`, textoOk: `Mandar a ${nombre[otra]}` })) {
        try { const r = await api(`/imprimir/${encodeURIComponent(id)}/otra`, { method: 'POST', body: { target: otra } }); if (r.id) seguirImpresion(r.id, otra); } catch (e) { aviso(e.message, 'error'); }
      }
      return;
    }
  }
  aviso('⏳ Sigue en la cola, todavía no salió.');
}

// ═══════════════════════════ ARTÍCULOS ═══════════════════════════
const fArt = { q: '', estado: 'activos', tipo: '' };

export async function vArticulos() {
  const nav = nuevaNavegacion();
  titulo('Artículos (modelos)', 'Los modelos de prenda (remera, short, top…). Se eligen al crear un corte.');
  acciones([{ texto: 'Nuevo artículo', icono: 'mas', clase: 'btn-primario', rol: 'operador', accion: async () => { if (await formArticulo()) vArticulos(); } }], icono);
  const tipos = S.config.tipos_prenda || [];
  V().innerHTML = `<div class="tarjeta">
    <div class="filtros">
      <div class="campo ancho"><label>Buscar</label><input data-q type="search" placeholder="Código, nombre o descripción" value="${esc(fArt.q)}"></div>
      <div class="campo"><label>Tipo de prenda</label><select data-tipo>${opciones(tipos.map((x) => ({ id: x, nombre: x })), fArt.tipo, { vacio: 'Todos' })}</select></div>
      <div class="campo"><label>Estado</label><select data-estado>
        <option value="activos" ${fArt.estado === 'activos' ? 'selected' : ''}>Activos</option>
        <option value="inactivos" ${fArt.estado === 'inactivos' ? 'selected' : ''}>Inactivos</option>
        <option value="todos" ${fArt.estado === 'todos' ? 'selected' : ''}>Todos</option></select></div>
      <button class="btn" data-csv>${icono('descargar')} Exportar</button>
    </div><div data-tabla>${cargando()}</div></div>`;
  let lista = [];
  try { lista = await articulos(true); } catch (e) { return err(V().querySelector('[data-tabla]'), e); }
  if (!vigente(nav)) return;
  const filtrar = () => {
    const q = fArt.q.toLowerCase();
    return lista.filter((a) =>
      (fArt.estado === 'todos' || (fArt.estado === 'activos' ? a.activo : !a.activo)) &&
      (!fArt.tipo || a.tipo_prenda === fArt.tipo) &&
      (!q || [a.codigo, a.nombre, a.descripcion].some((x) => (x || '').toLowerCase().includes(q))));
  };
  const dibujar = () => montarTabla(V().querySelector('[data-tabla]'), [
    { titulo: 'Código', campo: 'codigo', render: (a) => `<strong>${esc(a.codigo)}</strong>` },
    { titulo: 'Nombre', campo: 'nombre' },
    { titulo: 'Tipo', campo: 'tipo_prenda' },
    { titulo: 'Descripción', campo: 'descripcion', render: (a) => `<span class="muted">${esc((a.descripcion || '').slice(0, 80))}</span>` },
    { titulo: 'Cortes', clase: 'num', campo: 'cortes' },
    { titulo: 'Prendas que faltan', clase: 'num', campo: 'prendas_pendientes', render: (a) => numero(a.prendas_pendientes) },
    { titulo: 'Estado', campo: 'activo', render: (a) => etqActivo(a.activo) },
    { titulo: '', orden: false, clase: 'acciones', render: () => `<a class="btn btn-chico" data-accion="cortes">Cortes</a> ${puede('operador') ? `<button class="btn btn-chico" data-accion="editar">${icono('editar')}</button>` : ''}` },
  ], filtrar(), {
    claseFila: (a) => (a.activo ? '' : 'inactivo'),
    tarjeta: (a) => tj({ tit: `${esc(a.codigo)} · ${esc(a.nombre)}`, sub: [a.tipo_prenda, `${numero(a.cortes)} cortes`, a.prendas_pendientes ? `faltan ${numero(a.prendas_pendientes)} prendas` : ''].filter(Boolean).map(esc).join(' · '),
      extra: `<div class="tj-acc"><button class="btn btn-chico" data-accion="cortes">Ver cortes</button>${puede('operador') ? `<button class="btn btn-chico" data-accion="editar">${icono('editar')} Editar</button>` : ''}</div>` }),
    vacio: lista.length ? 'Ningún artículo coincide con la búsqueda.' : 'Todavía no cargaste artículos. Usá “Nuevo artículo”.',
    acciones: {
      editar: async (a) => { if (await formArticulo(a)) vArticulos(); },
      cortes: (a) => { location.hash = `#/cortes?articulo=${a.id}`; },
    },
  });
  dibujar();
  V().querySelector('[data-q]').addEventListener('input', debounce((e) => { fArt.q = e.target.value; dibujar(); }, 150));
  V().querySelector('[data-estado]').addEventListener('change', (e) => { fArt.estado = e.target.value; dibujar(); });
  V().querySelector('[data-tipo]').addEventListener('change', (e) => { fArt.tipo = e.target.value; dibujar(); });
  V().querySelector('[data-csv]').addEventListener('click', () => descargarCSV(`articulos-${hoyISO()}.csv`, [
    { titulo: 'Código', campo: 'codigo' }, { titulo: 'Nombre', campo: 'nombre' }, { titulo: 'Tipo de prenda', campo: 'tipo_prenda' },
    { titulo: 'Descripción', campo: 'descripcion' }, { titulo: 'Observaciones', campo: 'observaciones' },
    { titulo: 'Estado', csv: (a) => (a.activo ? 'Activo' : 'Inactivo') }, { titulo: 'Cortes', campo: 'cortes' }, { titulo: 'Prendas pendientes', campo: 'prendas_pendientes' },
  ], filtrar()));
}

// ═══════════════════════════ CORTES ═══════════════════════════
const fCortes = { q: '', estado: '', taller_id: '', articulo_id: '' };
const CHIPS = [['', 'Todos'], ['asignado', 'Por llevar'], ['pendiente', 'En el taller'], ['finalizado', 'Entregados']];

export async function vCortes(params) {
  const nav = nuevaNavegacion();
  titulo('Cortes', 'Cada renglón es un corte. <b>Tocalo</b> para ver los detalles y tocalo otra vez para cerrarlo. <b>Mantenelo apretado</b> para abrir su PDF.');
  const agregar = async () => { if (await formCorte(null, { taller_id: fCortes.taller_id })) cargar(); };
  acciones([{ texto: 'Agregar corte', icono: 'mas', clase: 'btn-primario', rol: 'operador', accion: agregar },
    { texto: '📐 Tizadas', clase: 'btn-tiz', accion: () => verTizadas(() => { cargar(); contarTizadas(); }) }], icono);
  contarTizadas();
  asignarAbierto = !!params.get('asignar');
  if (params.get('estado') !== null) fCortes.estado = params.get('estado') === 'todos' ? '' : params.get('estado');
  fCortes.taller_id = params.get('taller') || '';
  fCortes.articulo_id = params.get('articulo') || '';
  V().innerHTML = `<div data-nuevos></div><div class="tarjeta">
    <div class="cc-filtros">
      <input data-q type="search" placeholder="🔍 Buscar N.º, modelo o taller…" value="${esc(fCortes.q)}" autocomplete="off">
      <div class="chips" data-chips></div>
      <div class="cc-aviso" data-aviso hidden></div>
    </div>
    <div data-lista>${cargando()}</div></div>`;
  let todos = [];
  const norm = (x) => String(x || '').toLowerCase().replace(/^n\.?º?\s*/, '').replace(/[\s-]/g, '');
  const dibujar = () => {
    const q = norm(fCortes.q);
    const base = todos.filter((c) => (!fCortes.taller_id || c.taller_id === Number(fCortes.taller_id)) && (!fCortes.articulo_id || c.articulo_id === Number(fCortes.articulo_id)) &&
      coincideCorte(c, fCortes.q));
    const cuenta = (e) => base.filter((c) => !e || c.estado === e).length;
    V().querySelector('[data-chips]').innerHTML = CHIPS.filter(([e]) => e !== 'asignado' || cuenta(e) || fCortes.estado === e).map(([e, t]) => `<button type="button" class="chip ${fCortes.estado === e ? 'activo' : ''}" data-e="${e}">${e ? punto(e) : ''}${t} <span>${cuenta(e)}</span></button>`).join('');
    const av = V().querySelector('[data-aviso]');
    const filtroExtra = fCortes.taller_id ? `del taller ${esc(todos.find((c) => c.taller_id === Number(fCortes.taller_id))?.taller_nombre || '')}` : fCortes.articulo_id ? `del modelo ${esc(todos.find((c) => c.articulo_id === Number(fCortes.articulo_id))?.articulo_nombre || '')}` : '';
    av.hidden = !filtroExtra;
    av.innerHTML = filtroExtra ? `Mostrando solo los cortes ${filtroExtra}. <a href="#/cortes">Ver todos</a>` : '';
    montarCortesColor(V().querySelector('[data-lista]'), base.filter((c) => !fCortes.estado || c.estado === fCortes.estado), {
      conTaller: true, alCambiar: cargar,
      vacio: todos.length ? 'Ningún corte coincide. Probá con otra búsqueda o tocá “Todos”.' : 'Todavía no hay cortes. Tocá “Agregar corte”.',
    });
  };
  async function cargar() {
    let nuevos = [];
    try { [todos, nuevos] = await Promise.all([api('/cortes').then((r) => r.cortes), api('/cortes-nuevos').catch(() => [])]); } catch (e) { return err(V().querySelector('[data-lista]'), e); }
    // Los que no tienen taller (antes "en el local") van solo en "Cortes a asignar".
    todos = todos.filter((c) => c.estado !== 'local');
    if (!vigente(nav)) return;
    montarNuevos(V().querySelector('[data-nuevos]'), nuevos, cargar);
    dibujar();
  }
  V().querySelector('[data-q]').addEventListener('input', debounce((e) => { fCortes.q = e.target.value; dibujar(); }, 120));
  V().querySelector('[data-chips]').addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (b) { fCortes.estado = b.dataset.e; dibujar(); } });
  await cargar();
}


// Cortes que entraron solos desde el Excel (hoja "ingresos"): esperan que les digas dónde están.
let asignarAbierto = false;
const cacheNum = new Map();
const tallesNumero = (n) => { if (!cacheNum.has(n)) cacheNum.set(n, api(`/talles/${n}`).catch((e) => { cacheNum.delete(n); throw e; })); return cacheNum.get(n); };
// Del Excel viene "Short Dama Cey Negro": como respaldo, mostrar los nombres sin repetir.
const articulosDe = (n) => {
  const ns = [...new Set(n.detalle.map((d) => d.a))];
  const pal = ns.map((x) => x.split(' '));
  const com = [];
  for (let i = 0; pal.length > 1 && pal.every((p) => p[i] && p[i] === pal[0][i]); i++) com.push(pal[0][i]);
  return com.length >= 2 ? com.join(' ') : ns.slice(0, 3).join(' · ') + (ns.length > 3 ? '…' : '');
};
let verOcultosAsig = false;
// 📐 Cantidad de tizadas sin ingresar en el botón de arriba de Cortes (número rojo, ✓ si no falta ninguna).
function contarTizadas() {
  api('/tizadas/faltantes').then((d) => {
    const n = d.faltantes.filter((t) => !t.oculto && esReciente(t)).length;
    document.querySelectorAll('.btn-tiz .txt').forEach((s) => { s.innerHTML = `📐 Tizadas ${n ? `<b class="tiz-n">${n}</b>` : '✓'}`; });
  }).catch(() => {});
}

function montarNuevos(cont, todosNuevos, recargar) {
  const nOcultos = todosNuevos.filter((n) => n.oculto).length;
  const nuevos = todosNuevos.filter((n) => verOcultosAsig ? n.oculto : !n.oculto);
  if (!todosNuevos.length) { cont.innerHTML = ''; return; }
  const resumen = (n) => n.detalle.slice().sort((a, b) => b.u - a.u).map((d) => `${esc(d.a)} <b>${numero(d.u)}</b>`).join(' · ');
  cont.innerHTML = `<div class="nuevos-caja ${asignarAbierto ? 'abierta' : ''}">
    <button type="button" class="nuevos-boton" data-toggle aria-expanded="${asignarAbierto}">
      <span class="nb-ico">🆕</span><span class="nb-txt"><b>Cortes a asignar</b><small>Todavía sin taller · tocá para ${asignarAbierto ? 'cerrar' : 'verlos'}</small></span>
      <span class="nb-n">${todosNuevos.length - nOcultos}</span><span class="nb-flecha">›</span></button>
    <div class="nuevos-lista" ${asignarAbierto ? '' : 'hidden'}>
    <div class="nuevos-top"><p class="nuevos-ayuda">${verOcultosAsig ? '🙈 <b>Ocultos</b>: los que no vas a mandar a coser por ahora.' : 'Tocá <b>Asignar</b> y elegí a qué taller va. Los que no vas a mandar todavía, <b>ocultalos</b>.'}</p>
      ${nOcultos || verOcultosAsig ? `<button type="button" class="btn-link" data-ver-ocultos>${verOcultosAsig ? '‹ Volver a la lista' : `🙈 Ver ocultos (${nOcultos})`}</button>` : ''}</div>
    ${!nuevos.length ? `<div class="vacio">${verOcultosAsig ? 'No hay cortes ocultos.' : 'No queda ninguno para asignar.'}</div>` : ''}
    ${nuevos.map((n, i) => `<div class="nuevo-item">
      <button type="button" class="nuevo-cab" data-ver="${i}"><span class="cc-num">${esc(n.corte)}</span>
        <span class="cc-medio"><span class="cc-art" data-arts="${i}">${esc(n.tipo === 'app' ? n.articulo : articulosDe(n))}</span>
        <span class="cc-estado">${n.faltan ? `Faltan asignar: <b>${n.faltan.map((p) => n.numero + '-' + p.parte).join(', ')}</b> · ${numero(n.faltan.reduce((s, p) => s + p.cantidad, 0))} u` : `${numero(n.cantidad)} prendas${n.fecha ? ' · cargado el ' + fechaAR(n.fecha) : ''}`}</span></span>
        <span class="nb-flecha">›</span></button>
      <div class="nuevo-det" data-det="${i}" hidden></div>
      ${n.pdf_drive ? `<a class="nuevo-pdf" href="https://drive.google.com/file/d/${encodeURIComponent(n.pdf_drive)}/view" target="_blank" rel="noopener noreferrer">📄 Ver PDF</a>` : ''}
      ${puede('operador') ? `<div class="nuevo-acc"><button type="button" class="btn btn-primario" data-asignar="${i}">Asignar</button>
        ${n.tipo === 'app' ? `<button type="button" class="btn btn-secundario btn-chico" data-dividir="${i}">✂️ Dividir</button>` : ''}
        <button type="button" class="btn btn-secundario btn-chico" data-ocultar="${i}">${n.oculto ? '👁 Mostrar' : '🙈 Ocultar'}</button>
        <button type="button" class="btn btn-chico btn-borrar" data-descartar="${i}">🗑 Eliminar</button></div>` : ''}
    </div>`).join('')}</div></div>`;
  // Nombres de los artículos (del catálogo, vía la tabla de talles); hasta que llegan, los del Excel.
  if (asignarAbierto) nuevos.forEach((n, i) => n.tipo !== 'app' && tallesNumero(n.numero).then((d) => {
    const arts = n.faltan ? n.faltan.flatMap((p) => p.articulos) : [...new Map(d.filas.map((f) => [f.articulo, 0])).keys()];
    const el = cont.querySelector(`[data-arts="${i}"]`);
    if (el && arts.length) el.textContent = arts.join(' · ');
  }).catch(() => {}));
  cont.onclick = async (e) => {
    if (e.target.closest('[data-toggle]')) { asignarAbierto = !asignarAbierto; montarNuevos(cont, todosNuevos, recargar); return; }
    if (e.target.closest('[data-ver-ocultos]')) { verOcultosAsig = !verOcultosAsig; montarNuevos(cont, todosNuevos, recargar); return; }
    const oc = e.target.closest('[data-ocultar]');
    if (oc) {
      const n = nuevos[+oc.dataset.ocultar];
      try {
        await api('/asignar/ocultar', { method: 'POST', body: { clave: n.clave, oculto: !n.oculto } });
        n.oculto = !n.oculto;
        aviso(n.oculto ? `${n.corte} oculto. Lo ves en “Ver ocultos”.` : `${n.corte} vuelve a la lista.`, 'ok');
        if (verOcultosAsig && !todosNuevos.some((x) => x.oculto)) verOcultosAsig = false;
        montarNuevos(cont, todosNuevos, recargar);
      } catch (er) { aviso(er.message, 'error'); }
      return;
    }
    const v = e.target.closest('[data-ver]');
    if (v) {
      const it = v.closest('.nuevo-item'); const det = it.querySelector('[data-det]');
      const abrir = det.hidden; det.hidden = !abrir; it.classList.toggle('abierto', abrir);
      if (abrir && !det.dataset.ok) {
        det.innerHTML = '<p class="muted chico">Cargando colores y talles…</p>';
        try {
          const nv = nuevos[+v.dataset.ver];
          if (nv.tipo === 'app') { const t = await api(`/cortes/${nv.id}/talles`); det.innerHTML = tablaTalles(t.filas); det.dataset.ok = '1'; return; }
          const d = await tallesNumero(nv.numero);
          const filas = nv.faltan ? d.filas.filter((f) => nv.faltan.some((p) => p.articulos.includes(f.articulo))) : d.filas;
          det.innerHTML = tablaTalles(filas); det.dataset.ok = '1';
        }
        catch (er) { det.innerHTML = `<p class="muted chico">${esc(er.message)}</p>`; }
      }
      return;
    }
    const dv = e.target.closest('[data-dividir]');
    if (dv) {
      try { const c = await api(`/cortes/${nuevos[+dv.dataset.dividir].id}`); if (await accionDividir(c)) recargar(); } catch (er) { aviso(er.message, 'error'); }
      return;
    }
    const a = e.target.closest('[data-asignar]');
    const d = e.target.closest('[data-descartar]');
    if (a) {
      const n = nuevos[+a.dataset.asignar];
      // Corte ya cargado en la app sin taller: se abre para elegir el taller (y lo que haga falta).
      if (n.tipo === 'app') {
        try { const c = await api(`/cortes/${n.id}`); if (await formCorte(c, { asignar: true })) recargar(); } catch (er) { aviso(er.message, 'error'); }
        return;
      }
      // Varios artículos → ventana para asignar todo junto o dividir en A, B, C… (por cantidad).
      let partes = [{ parte: n.parte, articulos: [], cantidad: n.cantidad }];
      if (n.faltan && n.faltan.length) {
        let d = { filas: [], fotos: {} };
        try { d = await tallesNumero(n.numero); } catch { /* sin fotos */ }
        const res = await elegirPartes({ corte: n.numero, filas: d.filas, fotos: d.fotos, plan: n.faltan });
        if (!res) return;
        partes = res.elegidas;
      } else if (!n.parte) {
        let d = { filas: [], fotos: {} };
        try { d = await tallesNumero(n.numero); } catch { /* sigue sin dividir */ }
        if (new Set(d.filas.map((f) => f.articulo)).size > 1) {
          const res = await elegirPartes({ corte: n.numero, filas: d.filas, fotos: d.fotos });
          if (!res) return;
          if (res.modo === 'dividir') {
            try { await api(`/cortes-nuevos/${encodeURIComponent(n.corte)}/plan`, { method: 'PUT', body: { plan: res.plan } }); }
            catch (er) { return aviso(er.message, 'error'); }
            partes = res.elegidas;
          }
        }
      }
      let hechos = 0, taller;
      // Nombre del artículo para que venga escrito solo (del catálogo del Excel; editable).
      let artsTodo = articulosDe(n);
      try { const d = await tallesNumero(n.numero); const xs = [...new Set(d.filas.map((f) => f.articulo))]; if (xs.length) artsTodo = xs.join(' + '); } catch { /* queda el del Excel */ }
      for (const [k, p] of partes.entries()) {
        const nombre = p.parte ? `${n.numero}-${p.parte}` : n.corte;
        const arriba = `<div class="aviso-form">Del Excel: <b>${esc(nombre)}</b> · ${numero(p.cantidad)} prendas${partes.length > 1 ? ` · ${k + 1} de ${partes.length}` : ''}<br>
          <span class="chico">${p.articulos.length ? p.articulos.map(esc).join(' · ') : resumen(n)}</span></div>`;
        const r = await formCorte(null, { numero: n.numero, parte: p.parte, cantidad: p.cantidad, arriba, taller_id: taller, articulo: p.articulos.length ? p.articulos.join(' + ') : artsTodo });
        if (!r) break;
        hechos++;
        if (!r.en_local) taller = r.taller_id;
        if (p.articulos.length) await api(`/cortes/${r.id}/articulos`, { method: 'PUT', body: { articulos: p.articulos } }).catch(() => {});
      }
      if (hechos) recargar();
    }
    if (d) {
      const n = nuevos[+d.dataset.descartar];
      if (!(await confirmar({ titulo: `Eliminar el corte ${n.corte}`, mensaje: `Sale de “Cortes a asignar” para siempre (ej.: lo unificaste con otro corte).${n.tipo === 'excel' ? ' No borra nada del Excel.' : ' Queda anulado en la app.'}`, textoOk: 'Eliminar', peligro: true }))) return;
      try {
        if (n.tipo === 'app') await api(`/cortes/${n.id}/anular`, { method: 'POST', body: { motivo: 'Eliminado desde Cortes a asignar (unificado con otro corte)' } });
        else await api(`/cortes-nuevos/${encodeURIComponent(n.corte)}/descartar`, { method: 'POST', body: {} });
        aviso(`Corte ${n.corte} eliminado.`, 'ok'); recargar();
      } catch (er) { aviso(er.message, 'error'); }
    }
  };
}

export async function vCorte(id) {
  const nav = nuevaNavegacion();
  titulo('Corte');
  acciones([]);
  V().innerHTML = cargando();
  let c;
  try { c = await api(`/cortes/${id}`); } catch (e) { return err(V(), e); }
  if (!vigente(nav)) return;
  titulo(`Corte N.º ${nCorte(c.numero, c.parte)}`);
  const recargar = () => vCorte(id);
  const acc = [];
  if (c.estado === 'pendiente') acc.push({ texto: 'Registrar recepción', icono: 'recepcion', clase: 'btn-ok', rol: 'operador', accion: async () => { if (await formRecepcion(c)) recargar(); } });
  else if (c.estado === 'asignado') {
    acc.push({ texto: '🚚 Se lo llevó', clase: 'btn-ok', rol: 'operador', accion: async () => { if (await seLoLlevo(c)) recargar(); } });
    acc.push({ texto: '↩️ Quitar asignación', rol: 'operador', accion: async () => { if (await quitarAsignacion(c)) location.hash = '#/cortes'; } });
  } else if (c.estado === 'finalizado' && !c.cerrado && puede('admin')) acc.push({ texto: 'Recibir excedente', icono: 'recepcion', rol: 'admin', accion: async () => { if (await formRecepcion(c)) recargar(); } });
  if (c.estado !== 'anulado') acc.push({ texto: 'Editar', icono: 'editar', rol: 'operador', accion: async () => { if (await formCorte(c)) recargar(); } });
  if (c.estado !== 'anulado') acc.push({ texto: c.recibido >= c.cantidad ? '➕ Agregar parte (otra letra)' : '✂️ Dividir', rol: 'operador', accion: async () => { if (await accionDividir(c)) recargar(); } });
  acc.push({ texto: c.observaciones ? '📝 Cambiar nota' : '📝 Nota', rol: 'operador', accion: async () => { if (await editarNota(c)) recargar(); } });
  acc.push({ texto: '🕘 Historial de cambios', accion: () => verHistorial(c) });
  acc.push({ texto: 'Imprimir', icono: 'imprimir', accion: () => window.print() });
  acciones(acc, icono);

  const pendImporte = c.pendiente * c.precio_unitario;
  V().innerHTML = `
    <a class="volver no-imprimir" href="#/cortes">${icono('volver')} Cortes</a>
    <div class="solo-impresion"><h2>MIKRA – Gestión de Producción</h2><p>Orden de corte · impreso el ${fechaAR(hoyISO())}</p></div>
    <div class="cabecera-detalle">
      <div><h2>Corte N.º ${nCorte(c.numero, c.parte)} ${etqEstado(c.estado)}</h2>
        <div class="sub"><a href="#/talleres/${c.taller_id}">${esc(c.taller_nombre)}</a> · ${esc(c.articulo_codigo)} – ${esc(c.articulo_nombre)}${c.articulo_tipo ? ' · ' + esc(c.articulo_tipo) : ''}</div></div>
      <div class="no-imprimir" style="display:flex;gap:8px;flex-wrap:wrap" data-extra></div>
    </div>
    ${c.cerrado ? `<div class="aviso-form">Cerrado manualmente con ${numero(c.cantidad - c.recibido)} prendas faltantes. Motivo: ${esc(c.cierre_motivo)}</div>` : ''}
    ${c.anulado ? `<div class="error-form">Corte anulado. Motivo: ${esc(c.anulado_motivo)}</div>` : ''}
    ${c.estado === 'asignado' ? `<div class="aviso-form"><b>${textoAsignado(c)}</b><br>Prendas: <b>${c.sin_cantidad ? 'a confirmar' : numero(c.cantidad)}</b> · Precio: <b>${pesos(c.precio_unitario)}</b>. No cuenta como mandado hasta que toques “Se lo llevó”.</div>` : ''}
    <div class="kpis" ${c.estado === 'asignado' ? 'hidden' : ''}>
      <div class="kpi"><div class="kpi-titulo">Mandadas</div><div class="kpi-valor">${numero(c.cantidad)}</div><div class="kpi-sub">${c.fecha_envio ? 'El ' + fechaAR(c.fecha_envio) : 'Sin fecha de envío'} · total ${pesos(c.total)}</div></div>
      <div class="kpi ok"><div class="kpi-titulo">Recibidas</div><div class="kpi-valor">${numero(c.recibido)}</div><div class="kpi-sub">Ya sumadas a la cuenta: ${pesos(c.importe_recibido)}</div></div>
      <div class="kpi alerta"><div class="kpi-titulo">Faltan recibir</div><div class="kpi-valor">${numero(c.pendiente)}</div><div class="kpi-sub">Valen ${pesos(pendImporte)}</div></div>
      <div class="kpi"><div class="kpi-titulo">Precio por prenda</div><div class="kpi-valor">${pesos(c.precio_unitario)}</div><div class="kpi-sub">${progreso(c.recibido, c.cantidad)}</div></div>
    </div>
    <div class="tarjeta">
      <div class="tarjeta-cab"><h2>Entregas del taller (${c.lista_recepciones.length})</h2></div>
      <div data-recepciones></div>
    </div>
    <div class="grilla-2">
      <div class="tarjeta"><div class="tarjeta-cab"><h2>Datos del corte</h2></div><div class="tarjeta-cuerpo"><dl class="ficha">
        <div><dt>Número</dt><dd>N.º ${nCorte(c.numero, c.parte)}</dd></div>
        ${c.partes?.length ? `<div><dt>Otras partes</dt><dd>${c.partes.map((p) => `<a href="#/cortes/${p.id}">${nCorte(p.numero, p.parte)}</a> <span class="muted chico">${esc(p.articulo_nombre)} · ${esc(p.taller_nombre)}</span>`).join('<br>')}</dd></div>` : ''}
        <div><dt>Taller</dt><dd><a href="#/talleres/${c.taller_id}">${esc(c.taller_nombre)}</a></dd></div>
        <div><dt>Mandado al taller el</dt><dd>${c.fecha_envio ? fechaAR(c.fecha_envio) : '—'}</dd></div>
        <div><dt>Artículo</dt><dd>${esc(c.articulo_codigo)} – ${esc(c.articulo_nombre)}</dd></div>
        <div><dt>Cantidad × Precio</dt><dd>${c.sin_cantidad ? `A confirmar × ${pesos(c.precio_unitario)}` : `${numero(c.cantidad)} × ${pesos(c.precio_unitario)} = <strong>${pesos(c.total)}</strong>`}</dd></div>
        <div style="grid-column:1/-1"><dt>Observaciones</dt><dd style="white-space:pre-wrap;font-weight:400">${esc(c.observaciones) || '—'}</dd></div>
      </dl></div></div>
      <div class="tarjeta no-imprimir" data-docs></div>
    </div>`;

  const extra = V().querySelector('[data-extra]');
  const botones = [];
  if (c.estado === 'pendiente' && c.recibido > 0 && puede('operador')) botones.push(['cerrar', 'Cerrar con faltante', 'btn']);
  if (c.estado !== 'anulado' && c.recepciones === 0 && puede('admin')) botones.push(['anular', 'Anular corte', 'btn btn-peligro']);
  if ((c.cerrado || c.anulado) && puede('admin')) botones.push(['reabrir', 'Reabrir corte', 'btn']);
  extra.innerHTML = botones.map(([k, t, cl]) => `<button class="${cl}" data-b="${k}">${t}</button>`).join('');
  extra.onclick = async (e) => {
    const b = e.target.closest('[data-b]')?.dataset.b;
    if (!b) return;
    try {
      if (b === 'cerrar') {
        const motivo = await confirmar({ titulo: `Cerrar corte N.º ${nCorte(c.numero, c.parte)}`, mensaje: `El corte quedará <strong>finalizado</strong> con <strong>${numero(c.pendiente)} prendas faltantes</strong> que ya no se esperan. No genera movimientos en la cuenta corriente.`, textoOk: 'Cerrar corte', pedirMotivo: true });
        if (!motivo) return;
        await api(`/cortes/${c.id}/cerrar`, { method: 'POST', body: { motivo } });
        aviso('Corte cerrado.', 'ok');
      } else if (b === 'anular') {
        const motivo = await confirmar({ titulo: `Anular corte N.º ${nCorte(c.numero, c.parte)}`, mensaje: 'El corte quedará anulado y no se contará en los totales.', textoOk: 'Anular', peligro: true, pedirMotivo: true });
        if (!motivo) return;
        await api(`/cortes/${c.id}/anular`, { method: 'POST', body: { motivo } });
        aviso('Corte anulado.', 'ok');
      } else if (b === 'reabrir') {
        if (!(await confirmar({ titulo: 'Reabrir corte', mensaje: `¿Reabrir el corte N.º ${nCorte(c.numero, c.parte)}? Volverá a estar pendiente si le faltan prendas.` }))) return;
        await api(`/cortes/${c.id}/reabrir`, { method: 'POST', body: {} });
        aviso('Corte reabierto.', 'ok');
      }
      recargar();
    } catch (er) { aviso(er.message, 'error'); }
  };

  let acum = 0;
  const filas = c.lista_recepciones.map((r) => ({ ...r, acumulado: (acum += r.cantidad) }));
  montarTabla(V().querySelector('[data-recepciones]'), [
    { titulo: 'Fecha', campo: 'fecha', render: (r) => fechaAR(r.fecha) },
    { titulo: 'Cantidad', clase: 'num', campo: 'cantidad', render: (r) => `<strong>${numero(r.cantidad)}</strong>${r.excedente_autorizado ? ' <span class="etq etq-pendiente" title="' + esc(r.autorizacion_motivo) + '">Excedente</span>' : ''}` },
    { titulo: 'Acumulado', clase: 'num', campo: 'acumulado', render: (r) => numero(r.acumulado) },
    { titulo: 'Precio unit.', clase: 'num', campo: 'precio_unitario', render: (r) => pesos(r.precio_unitario) },
    { titulo: 'Importe acreditado', clase: 'num', campo: 'importe', render: (r) => pesos(r.importe) },
    { titulo: 'Observaciones', campo: 'observaciones', render: (r) => `${esc(r.observaciones)}${r.excedente_autorizado ? `<div class="muted chico">Autorizó: ${esc(r.autorizado_por_nombre)} – ${esc(r.autorizacion_motivo)}</div>` : ''}` },
    { titulo: 'Cargó', campo: 'creado_por_nombre', render: (r) => `<span class="muted chico">${esc(r.creado_por_nombre)}</span>` },
    ...(puede('operador') ? [{ titulo: '', orden: false, clase: 'acciones no-imprimir', render: () =>
      `<button class="btn btn-chico" data-accion="editar" title="Editar fecha / observaciones">${icono('editar')}</button>${puede('admin') ? ` <button class="btn btn-chico btn-peligro" data-accion="borrar" title="Eliminar">${icono('borrar')}</button>` : ''}` }] : []),
  ], filas, {
    vacio: 'Todavía no se recibieron prendas de este corte.',
    tarjeta: (r) => tj({ ico: icoTipo('recepcion'), tit: `Recibí ${numero(r.cantidad)} prendas`, sub: `${fechaAR(r.fecha)} · van ${numero(r.acumulado)} de ${numero(c.cantidad)}${r.observaciones ? ' · ' + esc(r.observaciones) : ''}`,
      extra: puede('operador') ? `<div class="tj-acc"><button class="btn btn-chico" data-accion="editar">${icono('editar')} Editar</button>${puede('admin') ? `<button class="btn btn-chico btn-peligro" data-accion="borrar">${icono('borrar')}</button>` : ''}</div>` : '',
      der: pesos(r.importe), claseDer: 'suma' }),
    pie: filas.length ? `<tr><td>Total</td><td class="num">${numero(c.recibido)}</td><td></td><td></td><td class="num">${pesos(c.importe_recibido)}</td><td colspan="${puede('operador') ? 3 : 2}"></td></tr>` : '',
    acciones: {
      editar: async (r) => { if (await formEditarRecepcion(r)) recargar(); },
      borrar: async (r) => {
        const motivo = await confirmar({ titulo: 'Eliminar recepción', mensaje: `Se eliminará la recepción del ${fechaAR(r.fecha)} de <strong>${numero(r.cantidad)} prendas</strong> y se descontarán <strong>${pesos(r.importe)}</strong> de la cuenta corriente del taller.`, textoOk: 'Eliminar', peligro: true, pedirMotivo: true });
        if (!motivo) return;
        try { await api(`/recepciones/${r.id}`, { method: 'DELETE', query: { motivo } }); aviso('Recepción eliminada.', 'ok'); recargar(); } catch (e) { aviso(e.message, 'error'); }
      },
    },
  });
  documentos(V().querySelector('[data-docs]'), 'corte', c.id, c.documentos);
}

// ═══════════════════════════ RECEPCIONES ═══════════════════════════
const fRec = { desde: '', hasta: '', taller_id: '', articulo_id: '' };

export async function vRecepciones() {
  const nav = nuevaNavegacion();
  titulo('Recibir prendas', '<b>Paso 2.</b> Cuando un taller te entrega prendas, cargalas acá. Se puede recibir de a partes (por ejemplo 150 hoy y 200 la semana que viene). Cada entrega <b>suma</b> su valor a lo que le debés al taller.');
  acciones([]);
  V().innerHTML = `
    ${puede('operador') ? `<div class="tarjeta">
      <div class="tarjeta-cab"><h2>¿Qué corte te entregaron?</h2><span class="muted chico">Tocá el corte para cargar cuántas prendas trajo</span></div>
      <div class="filtros sin-toggle">
        <div class="campo ancho"><label>Buscar</label><input data-rc type="search" inputmode="search" placeholder="N.º de corte, taller o modelo…" autocomplete="off"></div>
        <div class="campo"><label>Taller</label><select data-rt><option value="">Todos</option></select></div>
      </div>
      <div data-pend>${cargando()}</div>
    </div>` : ''}
    <div data-historial></div>`;
  listaRecepciones(V().querySelector('[data-historial]'), fRec);
  if (!puede('operador')) return;
  let pend = [];
  try { pend = (await api('/cortes', { query: { estado: 'pendiente' } })).cortes; } catch (e) { return aviso(e.message, 'error'); }
  if (!vigente(nav)) return;
  pend.sort((a, b) => a.numero - b.numero || String(a.parte).localeCompare(String(b.parte)));
  const selT = V().querySelector('[data-rt]');
  const inp = V().querySelector('[data-rc]');
  const tallPend = [...new Map(pend.map((c) => [c.taller_id, { id: c.taller_id, nombre: c.taller_nombre }])).values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  selT.innerHTML = opciones(tallPend, '', { vacio: `Todos (${pend.length} cortes)` });
  const recibir = async (c) => { if (await formRecepcion(c)) vRecepciones(); };
  const norm = (x) => String(x || '').toLowerCase().replace(/^n\.?º?\s*/, '').replace(/[\s-]/g, '');
  const filtrar = () => {
    const q = norm(inp.value);
    return pend.filter((c) => (!selT.value || c.taller_id === Number(selT.value)) &&
      (!q || norm(nCorte(c.numero, c.parte)).startsWith(q) || [c.taller_nombre, c.articulo_nombre, c.articulo_codigo].some((x) => norm(x).includes(q))));
  };
  const dibujar = () => montarTabla(V().querySelector('[data-pend]'), [
    { titulo: 'Corte', campo: 'numero', render: (c) => `<strong class="nowrap">N.º ${nCorte(c.numero, c.parte)}</strong>` },
    { titulo: 'Taller', campo: 'taller_nombre' },
    { titulo: 'Modelo', campo: 'articulo_nombre' },
    { titulo: 'Mandado el', campo: 'fecha_envio', render: (c) => (c.fecha_envio ? fechaAR(c.fecha_envio) : '<span class="muted">—</span>') },
    { titulo: 'Faltan', clase: 'num', campo: 'pendiente', render: (c) => `<strong>${numero(c.pendiente)}</strong> <span class="muted chico">de ${numero(c.cantidad)}</span>` },
    { titulo: '', orden: false, clase: 'acciones', render: () => `<button class="btn btn-chico btn-ok" data-accion="recibir">${icono('recepcion')} Recibir</button>` },
  ], filtrar(), {
    vacio: pend.length ? 'Ningún corte pendiente coincide con la búsqueda.' : 'No hay cortes pendientes: los talleres ya entregaron todo. 🎉',
    alTocar: recibir, acciones: { recibir },
    tarjeta: (c) => tj({ tit: `N.º ${nCorte(c.numero, c.parte)} · ${esc(c.taller_nombre)}`, sub: `${esc(c.articulo_nombre)}${c.fecha_envio ? ' · mandado ' + fechaAR(c.fecha_envio) : ''}`,
      extra: progreso(c.recibido, c.cantidad), der: numero(c.pendiente), derSub: 'faltan' }),
  });
  dibujar();
  selT.addEventListener('change', dibujar);
  inp.addEventListener('input', dibujar);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const l = filtrar(); if (l.length === 1) recibir(l[0]); } });
}

async function listaRecepciones(cont, f) {
  const [ts, as] = await Promise.all([talleres(), articulos()]).catch(() => [[], []]);
  cont.innerHTML = `<div class="tarjeta">
    <div class="tarjeta-cab"><h2>Lo que ya recibiste</h2></div>
    <div class="filtros">
      <div class="campo"><label>Desde</label><input type="date" data-f="desde" value="${esc(f.desde)}"></div>
      <div class="campo"><label>Hasta</label><input type="date" data-f="hasta" value="${esc(f.hasta)}"></div>
      ${f.fijo === 'taller' ? '' : `<div class="campo"><label>Taller</label><select data-f="taller_id">${opciones(ts, f.taller_id, { vacio: 'Todos' })}</select></div>`}
      <div class="campo"><label>Artículo</label><select data-f="articulo_id">${opciones(as, f.articulo_id, { vacio: 'Todos', txt: (a) => `${a.codigo} – ${a.nombre}` })}</select></div>
      <button class="btn" data-csv>${icono('descargar')} Exportar</button>
    </div>
    <div class="resumen-linea" data-tot></div>
    <div data-tabla>${cargando()}</div></div>`;
  let datos = { recepciones: [] };
  const cargar = async () => {
    try { datos = await api('/recepciones', { query: { desde: f.desde, hasta: f.hasta, taller_id: f.taller_id, articulo_id: f.articulo_id } }); }
    catch (e) { return err(cont.querySelector('[data-tabla]'), e); }
    cont.querySelector('[data-tot]').innerHTML = `<span>Recepciones: <b>${numero(datos.recepciones.length)}</b></span><span>Prendas: <b>${numero(datos.totales.prendas)}</b></span><span>Importe acreditado: <b>${pesos(datos.totales.importe)}</b></span>`;
    montarTabla(cont.querySelector('[data-tabla]'), [
      { titulo: 'Fecha', campo: 'fecha', render: (r) => fechaAR(r.fecha) },
      { titulo: 'Corte', campo: 'corte_numero', render: (r) => `<strong class="nowrap">N.º ${nCorte(r.corte_numero, r.corte_parte)}</strong>` },
      { titulo: 'Mandado el', campo: 'fecha_envio', render: (c) => (c.fecha_envio ? fechaAR(c.fecha_envio) : '<span class="muted">—</span>') },
      ...(f.fijo === 'taller' ? [] : [{ titulo: 'Taller', campo: 'taller_nombre' }]),
      { titulo: 'Artículo', campo: 'articulo_codigo', render: (r) => `${esc(r.articulo_codigo)} <span class="muted">${esc(r.articulo_nombre)}</span>` },
      { titulo: 'Cantidad', clase: 'num', campo: 'cantidad', render: (r) => numero(r.cantidad) + (r.excedente_autorizado ? ' <span class="etq etq-pendiente">Exc.</span>' : '') },
      { titulo: 'Precio unit.', clase: 'num', campo: 'precio_unitario', render: (r) => pesos(r.precio_unitario) },
      { titulo: 'Importe', clase: 'num', campo: 'importe', render: (r) => pesos(r.importe) },
      { titulo: 'Observaciones', campo: 'observaciones' },
    ], datos.recepciones, { href: (r) => `#/cortes/${r.corte_id}`, vacio: 'No hay recepciones en este período.',
      tarjeta: (r) => tj({ ico: icoTipo('recepcion'), tit: `${f.fijo === 'taller' ? '' : esc(r.taller_nombre) + ' · '}N.º ${nCorte(r.corte_numero, r.corte_parte)}`, sub: `${fechaAR(r.fecha)} · ${numero(r.cantidad)} prendas · ${esc(r.articulo_nombre)}`, der: pesos(r.importe), claseDer: 'suma' }) });
  };
  cont.querySelectorAll('[data-f]').forEach((el) => el.addEventListener('change', () => { f[el.dataset.f] = el.value; cargar(); }));
  cont.querySelector('[data-csv]').addEventListener('click', () => descargarCSV(`recepciones-${hoyISO()}.csv`, [
    { titulo: 'Fecha', csv: (r) => fechaAR(r.fecha) }, { titulo: 'Corte', csv: (r) => (r.corte_numero ? nCorte(r.corte_numero, r.corte_parte) : '') }, { titulo: 'Taller', campo: 'taller_nombre' },
    { titulo: 'Código artículo', campo: 'articulo_codigo' }, { titulo: 'Artículo', campo: 'articulo_nombre' }, { titulo: 'Cantidad', campo: 'cantidad' },
    { titulo: 'Precio unitario', csv: (r) => csvPesos(r.precio_unitario) }, { titulo: 'Importe', csv: (r) => csvPesos(r.importe) },
    { titulo: 'Excedente autorizado', csv: (r) => (r.excedente_autorizado ? 'Sí' : '') }, { titulo: 'Observaciones', campo: 'observaciones' },
  ], datos.recepciones));
  await cargar();
}

// ═══════════════════════════ CUENTA CORRIENTE ═══════════════════════════
export async function vCuentas() {
  const nav = nuevaNavegacion();
  titulo('Cuánto le debo a cada taller', 'Lo que le debés a cada taller = prendas que recibiste − lo que ya le pagaste. Tocá un taller para ver todos sus movimientos.');
  acciones([
    { texto: 'Registrar pago', icono: 'pago', clase: 'btn-primario', rol: 'operador', accion: async () => { if (await formMovimiento('pago')) vCuentas(); } },
    { texto: 'Ajuste', icono: 'mas', rol: 'operador', accion: async () => { if (await formMovimiento('ajuste_pos')) vCuentas(); } },
  ], icono);
  V().innerHTML = `<div class="tarjeta"><div class="tarjeta-cab"><h2>Cuenta de cada taller</h2><span class="muted chico">En rojo: el taller le debe a MIKRA</span></div><div data-tabla>${cargando()}</div></div>`;
  let lista;
  try { lista = await talleres(true); } catch (e) { return err(V().querySelector('[data-tabla]'), e); }
  if (!vigente(nav)) return;
  const filas = lista.filter((t) => t.activo || t.saldo !== 0);
  const tot = filas.reduce((s, t) => s + t.saldo, 0);
  montarTabla(V().querySelector('[data-tabla]'), [
    { titulo: 'Taller', campo: 'nombre', render: (t) => `<strong>${esc(t.nombre)}</strong>${t.activo ? '' : ' <span class="etq etq-inactivo">Inactivo</span>'}` },
    { titulo: 'Responsable', campo: 'responsable' },
    { titulo: 'Prendas que faltan', clase: 'num', campo: 'prendas_pendientes', render: (t) => numero(t.prendas_pendientes) },
    { titulo: 'Le debés', clase: 'num', campo: 'saldo', render: (t) => `<strong class="${claseSaldo(t.saldo)}">${pesos(t.saldo)}</strong>` },
  ], filas, {
    href: (t) => `#/talleres/${t.id}/cuenta`,
    orden: { col: 3, dir: 'desc' }, // en el celular también: se ordena antes de armar las tarjetas
    vacio: 'No hay talleres cargados.',
    pie: `<tr><td colspan="3">Total que les debés</td><td class="num">${pesos(tot)}</td></tr>`,
    tarjeta: tjSaldo, pieTarjeta: `<span>Total que les debés</span><span>${pesos(tot)}</span>`,
  });
}

const fCuenta = { desde: '', hasta: '', tipo: '' };

async function cuentaCorriente(cont, tallerId, nav) {
  cont.innerHTML = `<div class="tarjeta">
    <div class="tarjeta-cab"><h2>Movimientos</h2>${puede('operador') ? `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-chico" data-nuevo="pago">${icono('pago')} Pago</button><button class="btn btn-chico" data-nuevo="ajuste_pos">＋ Ajuste</button><button class="btn btn-chico" data-nuevo="ajuste_neg">− Ajuste</button></div>` : ''}</div>
    <div class="filtros">
      <div class="campo"><label>Desde</label><input type="date" data-f="desde" value="${esc(fCuenta.desde)}"></div>
      <div class="campo"><label>Hasta</label><input type="date" data-f="hasta" value="${esc(fCuenta.hasta)}"></div>
      <div class="campo"><label>Tipo de movimiento</label><select data-f="tipo">
        <option value="">Todos</option>
        ${['envio', 'recepcion', 'pago', 'ajuste', 'ajuste_pos', 'ajuste_neg'].map((t) => `<option value="${t}" ${fCuenta.tipo === t ? 'selected' : ''}>${t === 'ajuste' ? 'Ajustes (todos)' : NOMBRE_TIPO[t]}</option>`).join('')}
      </select></div>
      <div class="campo" style="flex:0 0 auto"><label>&nbsp;</label><div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-chico" data-rango="mes">Este mes</button><button class="btn btn-chico" data-rango="todo">Todo</button></div></div>
      <div class="solo-pc" style="display:flex;gap:6px;flex-wrap:wrap;margin-left:auto">
        <button class="btn" data-csv>${icono('descargar')} Exportar</button>
        <button class="btn" data-print>${icono('imprimir')} Imprimir</button>
      </div>
    </div>
    <div data-cc>${cargando()}</div></div>`;
  let d;
  const cargar = async () => {
    try { d = await api(`/talleres/${tallerId}/cuenta`, { query: fCuenta }); } catch (e) { return err(cont.querySelector('[data-cc]'), e); }
    if (nav && !vigente(nav)) return;
    const t = d.totales;
    const conSaldo = !fCuenta.tipo;
    const filas = d.movimientos;
    const periodo = fCuenta.desde || fCuenta.hasta ? `Período: ${fCuenta.desde ? fechaAR(fCuenta.desde) : 'inicio'} al ${fCuenta.hasta ? fechaAR(fCuenta.hasta) : 'hoy'}` : 'Historial completo';
    const cc = cont.querySelector('[data-cc]');
    cc.innerHTML = `
      <div class="solo-impresion" style="padding:0 0 12px"><h2>MIKRA – Cuenta corriente</h2>
        <p><strong>${esc(d.taller.nombre)}</strong>${d.taller.responsable ? ' · ' + esc(d.taller.responsable) : ''} · ${periodo} · Impreso el ${fechaAR(hoyISO())}</p></div>
      <div class="resumen-linea"><span>${periodo} · lo más nuevo arriba</span>${fCuenta.desde && conSaldo ? `<span>Saldo anterior: <b>${pesos(d.saldo_anterior)}</b></span>` : ''}<span>Movimientos: <b>${numero(t.movimientos)}</b></span>${conSaldo && (fCuenta.desde || fCuenta.hasta) ? `<span>Saldo al final del período: <b>${pesos(d.saldo_final_periodo)}</b></span>` : ''}</div>
      <div data-tabla></div>`;
    // En el celular: una línea en palabras ("Recibí 150 prendas", "Pago · Efectivo"…)
    const enPalabras = (m) => {
      const corte = m.corte_numero ? `N.º ${nCorte(m.corte_numero, m.corte_parte)}` : '';
      if (m.tipo === 'envio') return { tit: `Mandé el corte ${corte}`, sub: `${numero(m.cantidad)} prendas · ${esc(m.articulo_nombre)} · no suma hasta recibirlas` };
      if (m.tipo === 'recepcion') return { tit: `Recibí ${numero(m.cantidad)} prendas`, sub: `Corte ${corte} · ${esc(m.articulo_nombre)}` };
      if (m.tipo === 'pago') return { tit: m.medio_pago && m.medio_pago !== 'Pago' ? `Pago · ${esc(m.medio_pago)}` : 'Pago', sub: esc(m.observaciones || '') };
      return { tit: NOMBRE_TIPO[m.tipo], sub: esc(m.motivo || '') };
    };
    const detalle = (m) => {
      if (m.tipo === 'envio') return `<a href="#/cortes/${m.corte_id}">Corte N.º ${nCorte(m.corte_numero, m.corte_parte)}</a> · ${esc(m.articulo_nombre)}<div class="muted chico">Se mandaron ${numero(m.cantidad)} prendas a ${pesos(m.precio_unitario)} c/u · no suma hasta que las recibas</div>`;
      if (m.tipo === 'recepcion') return `<a href="#/cortes/${m.corte_id}">Corte N.º ${nCorte(m.corte_numero, m.corte_parte)}</a> · ${esc(m.articulo_nombre)}<div class="muted chico">Recibiste ${numero(m.cantidad)} prendas × ${pesos(m.precio_unitario)}${m.observaciones ? ' · ' + esc(m.observaciones) : ''}</div>`;
      if (m.tipo === 'pago') return `${esc(m.medio_pago)}${m.observaciones ? `<div class="muted chico">${esc(m.observaciones)}</div>` : ''}`;
      return `${esc(m.motivo)}${m.observaciones ? `<div class="muted chico">${esc(m.observaciones)}</div>` : ''}`;
    };
    // Lo más nuevo arriba; el saldo anterior (si hay filtro de fecha) queda al final.
    const filasTabla = [...filas].reverse().concat(fCuenta.desde && conSaldo ? [{ _anterior: true, fecha: fCuenta.desde, saldo: d.saldo_anterior }] : []);
    montarTabla(cc.querySelector('[data-tabla]'), [
      { titulo: 'Fecha', orden: false, render: (m) => (m._anterior ? '' : fechaAR(m.fecha)) },
      { titulo: 'Tipo', orden: false, render: (m) => (m._anterior ? '<em class="muted">Saldo anterior</em>' : etqTipo(m.tipo)) },
      { titulo: 'Detalle', orden: false, render: (m) => (m._anterior ? '' : detalle(m)) },
      { titulo: 'Suma', clase: 'num', orden: false, render: (m) => (!m._anterior && (m.tipo === 'recepcion' || m.tipo === 'ajuste_pos') ? pesos(m.importe) : '') },
      { titulo: 'Resta', clase: 'num', orden: false, render: (m) => (!m._anterior && (m.tipo === 'pago' || m.tipo === 'ajuste_neg') ? pesos(m.importe) : '') },
      ...(conSaldo ? [{ titulo: 'Le debés', clase: 'num', orden: false, render: (m) => (m.tipo === 'envio' ? '' : `<strong class="${claseSaldo(m.saldo)}">${pesos(m.saldo)}</strong>`) }] : []),
      ...(puede('operador') ? [{ titulo: '', orden: false, clase: 'acciones no-imprimir', render: (m) => (m._anterior || m.tipo === 'recepcion' || m.tipo === 'envio' ? '' :
        `<button class="btn btn-chico" data-accion="editar">${icono('editar')}</button>${puede('admin') ? ` <button class="btn btn-chico btn-peligro" data-accion="borrar">${icono('borrar')}</button>` : ''}`) }] : []),
    ], filasTabla, {
      claseFila: (m) => (m.tipo === 'envio' ? 'fila-envio envio' : ''),
      vacio: 'No hay movimientos con estos filtros.',
      sinFlecha: true,
      tarjeta: (m) => {
        if (m._anterior) return tj({ tit: '<span class="muted">Saldo anterior</span>', der: pesos(m.saldo) });
        const p = enPalabras(m);
        const suma = m.tipo === 'recepcion' || m.tipo === 'ajuste_pos', resta = m.tipo === 'pago' || m.tipo === 'ajuste_neg';
        const editable = puede('operador') && (resta || m.tipo === 'ajuste_pos');
        return tj({ ico: icoTipo(m.tipo), tit: p.tit, sub: `${fechaAR(m.fecha)}${p.sub ? ' · ' + p.sub : ''}`,
          extra: editable ? `<div class="tj-acc"><button class="btn btn-chico" data-accion="editar">${icono('editar')} Editar</button>${puede('admin') ? `<button class="btn btn-chico btn-peligro" data-accion="borrar">${icono('borrar')}</button>` : ''}</div>` : '',
          der: m.tipo === 'envio' ? '' : `${suma ? '+' : '−'}${pesos(m.importe)}`, claseDer: suma ? 'suma' : 'resta',
          derSub: conSaldo && m.tipo !== 'envio' ? `debés ${pesos(m.saldo)}` : '' });
      },
      acciones: {
        editar: async (m) => { if (await formMovimiento(m.tipo, {}, { ...m, taller_id: tallerId })) cargar(); },
        borrar: async (m) => {
          if (!(await confirmar({ titulo: 'Eliminar movimiento', mensaje: `¿Eliminar ${NOMBRE_TIPO[m.tipo].toLowerCase()} del ${fechaAR(m.fecha)} por <strong>${pesos(m.importe)}</strong>? El saldo se recalcula.`, textoOk: 'Eliminar', peligro: true }))) return;
          try { await api(`/movimientos/${m.id}`, { method: 'DELETE' }); aviso('Movimiento eliminado.', 'ok'); cargar(); } catch (e) { aviso(e.message, 'error'); }
        },
      },
    });
  };
  cont.querySelectorAll('[data-f]').forEach((el) => el.addEventListener('change', () => { fCuenta[el.dataset.f] = el.value; cargar(); }));
  cont.querySelectorAll('[data-rango]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.rango === 'mes') { fCuenta.desde = inicioMesISO(); fCuenta.hasta = hoyISO(); } else { fCuenta.desde = ''; fCuenta.hasta = ''; }
    cont.querySelector('[data-f=desde]').value = fCuenta.desde;
    cont.querySelector('[data-f=hasta]').value = fCuenta.hasta;
    cargar();
  }));
  cont.querySelectorAll('[data-nuevo]').forEach((b) => b.addEventListener('click', async () => { if (await formMovimiento(b.dataset.nuevo, { taller_id: tallerId })) cargar(); }));
  cont.querySelector('[data-print]').addEventListener('click', () => window.print());
  cont.querySelector('[data-csv]').addEventListener('click', () => descargarCSV(`cuenta-${d.taller.nombre.replace(/\W+/g, '_')}-${hoyISO()}.csv`, [
    { titulo: 'Fecha', csv: (m) => fechaAR(m.fecha) }, { titulo: 'Tipo', csv: (m) => NOMBRE_TIPO[m.tipo] },
    { titulo: 'Corte', csv: (r) => (r.corte_numero ? nCorte(r.corte_numero, r.corte_parte) : '') }, { titulo: 'Artículo', csv: (m) => (m.articulo_codigo ? `${m.articulo_codigo} ${m.articulo_nombre}` : '') },
    { titulo: 'Cantidad', campo: 'cantidad' }, { titulo: 'Precio unitario', csv: (m) => (m.precio_unitario ? csvPesos(m.precio_unitario) : '') },
    { titulo: 'Medio de pago', campo: 'medio_pago' }, { titulo: 'Motivo', campo: 'motivo' }, { titulo: 'Observaciones', campo: 'observaciones' },
    { titulo: 'Debe', csv: (m) => (m.tipo === 'recepcion' || m.tipo === 'ajuste_pos' ? csvPesos(m.importe) : '') },
    { titulo: 'Haber', csv: (m) => (m.tipo === 'pago' || m.tipo === 'ajuste_neg' ? csvPesos(m.importe) : '') },
    { titulo: 'Le debés', csv: (m) => (m.tipo === 'envio' ? '' : csvPesos(m.saldo)) },
  ], d.movimientos));
  await cargar();
}

// ═══════════════════════════ PAGOS Y AJUSTES ═══════════════════════════
const fPagos = { desde: '', hasta: '', taller_id: '', tipo: '', medio_pago: '' };

export async function vPagos() {
  nuevaNavegacion();
  titulo('Pagos', '<b>Paso 3.</b> Cada pago que le hacés a un taller <b>resta</b> de lo que le debés. Si hay que corregir la cuenta por otro motivo (un descuento, una compra que hizo el taller…), usá un <b>ajuste</b>.');
  acciones([
    { texto: 'Registrar pago', icono: 'pago', clase: 'btn-primario', rol: 'operador', accion: async () => { if (await formMovimiento('pago', { taller_id: fPagos.taller_id })) cargar(); } },
    { texto: 'Ajuste', icono: 'mas', rol: 'operador', accion: async () => { if (await formMovimiento('ajuste_pos', { taller_id: fPagos.taller_id })) cargar(); } },
  ], icono);
  const ts = await talleres().catch(() => []);
  const medios = S.config.medios_pago || [];
  V().innerHTML = `<div class="tarjeta">
    <div class="filtros">
      <div class="campo"><label>Desde</label><input type="date" data-f="desde" value="${esc(fPagos.desde)}"></div>
      <div class="campo"><label>Hasta</label><input type="date" data-f="hasta" value="${esc(fPagos.hasta)}"></div>
      <div class="campo"><label>Taller</label><select data-f="taller_id">${opciones(ts, fPagos.taller_id, { vacio: 'Todos' })}</select></div>
      <div class="campo"><label>Tipo</label><select data-f="tipo">
        <option value="">Pagos y ajustes</option>
        ${['pago', 'ajuste', 'ajuste_pos', 'ajuste_neg'].map((t) => `<option value="${t}" ${fPagos.tipo === t ? 'selected' : ''}>${t === 'ajuste' ? 'Ajustes (todos)' : NOMBRE_TIPO[t]}</option>`).join('')}</select></div>
      <div class="campo"><label>Medio de pago</label><select data-f="medio_pago">${opciones(medios.map((m) => ({ id: m, nombre: m })), fPagos.medio_pago, { vacio: 'Todos' })}</select></div>
      <button class="btn" data-csv>${icono('descargar')} Exportar</button>
    </div>
    <div class="resumen-linea" data-tot></div>
    <div data-tabla>${cargando()}</div></div>`;
  let datos = { movimientos: [] };
  async function cargar() {
    try { datos = await api('/movimientos', { query: fPagos }); } catch (e) { return err(V().querySelector('[data-tabla]'), e); }
    const t = datos.totales;
    V().querySelector('[data-tot]').innerHTML = `<span>Movimientos: <b>${numero(datos.movimientos.length)}</b></span><span>Pagos: <b>${pesos(t.pagos)}</b></span><span>Ajustes que suman: <b>${pesos(t.ajustes_pos)}</b></span><span>Ajustes que restan: <b>${pesos(t.ajustes_neg)}</b></span>`;
    montarTabla(V().querySelector('[data-tabla]'), [
      { titulo: 'Fecha', campo: 'fecha', render: (m) => fechaAR(m.fecha) },
      { titulo: 'Taller', campo: 'taller_nombre', render: (m) => `<a href="#/talleres/${m.taller_id}/cuenta">${esc(m.taller_nombre)}</a>` },
      { titulo: 'Tipo', campo: 'tipo', render: (m) => etqTipo(m.tipo) },
      { titulo: 'Medio / Motivo', campo: 'medio_pago', render: (m) => esc(m.tipo === 'pago' ? m.medio_pago : m.motivo) },
      { titulo: 'Importe', clase: 'num', campo: 'importe', render: (m) => `<strong>${m.tipo === 'ajuste_pos' ? '+' : '−'}${pesos(m.importe)}</strong>` },
      { titulo: 'Observaciones', campo: 'observaciones' },
      { titulo: 'Cargó', campo: 'creado_por_nombre', render: (m) => `<span class="muted chico">${esc(m.creado_por_nombre)}</span>` },
      ...(puede('operador') ? [{ titulo: '', orden: false, clase: 'acciones', render: () =>
        `<button class="btn btn-chico" data-accion="editar">${icono('editar')}</button>${puede('admin') ? ` <button class="btn btn-chico btn-peligro" data-accion="borrar">${icono('borrar')}</button>` : ''}` }] : []),
    ], datos.movimientos, {
      vacio: 'No hay pagos ni ajustes con estos filtros.',
      tarjeta: (m) => tj({ ico: icoTipo(m.tipo), tit: esc(m.taller_nombre), sub: `${fechaAR(m.fecha)} · ${m.tipo === 'pago' ? esc(m.medio_pago) : NOMBRE_TIPO[m.tipo] + ' · ' + esc(m.motivo)}${m.observaciones ? ' · ' + esc(m.observaciones) : ''}`,
        extra: puede('operador') ? `<div class="tj-acc"><button class="btn btn-chico" data-accion="editar">${icono('editar')} Editar</button>${puede('admin') ? `<button class="btn btn-chico btn-peligro" data-accion="borrar">${icono('borrar')}</button>` : ''}</div>` : '',
        der: `${m.tipo === 'ajuste_pos' ? '+' : '−'}${pesos(m.importe)}`, claseDer: m.tipo === 'ajuste_pos' ? 'suma' : 'resta' }),
      acciones: {
        editar: async (m) => { if (await formMovimiento(m.tipo, {}, m)) cargar(); },
        borrar: async (m) => {
          if (!(await confirmar({ titulo: 'Eliminar movimiento', mensaje: `¿Eliminar ${NOMBRE_TIPO[m.tipo].toLowerCase()} de ${esc(m.taller_nombre)} del ${fechaAR(m.fecha)} por <strong>${pesos(m.importe)}</strong>?`, textoOk: 'Eliminar', peligro: true }))) return;
          try { await api(`/movimientos/${m.id}`, { method: 'DELETE' }); aviso('Movimiento eliminado.', 'ok'); cargar(); } catch (e) { aviso(e.message, 'error'); }
        },
      },
    });
  }
  V().querySelectorAll('[data-f]').forEach((el) => el.addEventListener('change', () => { fPagos[el.dataset.f] = el.value; cargar(); }));
  V().querySelector('[data-csv]').addEventListener('click', () => descargarCSV(`pagos-ajustes-${hoyISO()}.csv`, [
    { titulo: 'Fecha', csv: (m) => fechaAR(m.fecha) }, { titulo: 'Taller', campo: 'taller_nombre' }, { titulo: 'Tipo', csv: (m) => NOMBRE_TIPO[m.tipo] },
    { titulo: 'Medio de pago', campo: 'medio_pago' }, { titulo: 'Motivo', campo: 'motivo' },
    { titulo: 'Importe', csv: (m) => csvPesos(m.importe) }, { titulo: 'Observaciones', campo: 'observaciones' },
  ], datos.movimientos));
  await cargar();
}

// ═══════════════════════════ DOCUMENTOS ═══════════════════════════
async function documentos(cont, entidad, id, lista = null) {
  const dibujar = (docs) => {
    cont.innerHTML = `<div class="tarjeta-cab"><h2>Documentos</h2>${puede('operador') ? `<button class="btn btn-chico" data-add>${icono('link')} Vincular de Drive</button>` : ''}</div>
      <div class="tarjeta-cuerpo">${docs.length ? `<ul class="doc-lista">${docs.map((d) => `<li>
        <a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${icono('link')} ${esc(d.nombre)}</a>
        ${puede('operador') ? `<button class="btn btn-chico btn-peligro" data-del="${d.id}" title="Desvincular">${icono('borrar')}</button>` : ''}</li>`).join('')}</ul>`
      : '<p class="muted" style="margin:0">Sin documentos vinculados. Podés vincular remitos, facturas o fichas técnicas guardadas en Google Drive.</p>'}</div>`;
    cont.querySelector('[data-add]')?.addEventListener('click', async () => { if (await formDocumento(entidad, id)) recargar(); });
    cont.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!(await confirmar({ titulo: 'Desvincular documento', mensaje: 'Se quita el enlace del sistema (el archivo en Drive no se borra).', textoOk: 'Desvincular', peligro: true }))) return;
      try { await api(`/documentos/${b.dataset.del}`, { method: 'DELETE' }); recargar(); } catch (e) { aviso(e.message, 'error'); }
    }));
  };
  const recargar = async () => { try { dibujar(await api('/documentos', { query: { entidad, entidad_id: id } })); } catch (e) { aviso(e.message, 'error'); } };
  if (lista) dibujar(lista); else recargar();
}

// ═══════════════════════════ RESUMEN Y ESTADÍSTICAS ═══════════════════════════
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const MES1 = (ym) => mesCorto(ym).split(' ')[0];

// Barras por mes: dos series (recibido vs pagado) o una sola.
function graficoMeses(meses, { a, b, fmt = pesos, nombreA, nombreB }) {
  const max = Math.max(1, ...meses.map((m) => Math.max(m[a] || 0, b ? m[b] || 0 : 0)));
  return `<div class="leyenda"><span><i style="background:var(--acento)"></i>${nombreA}</span>${b ? `<span><i style="background:#a5b4c8"></i>${nombreB}</span>` : ''}</div>
    <div class="barras doce">${meses.map((m) => `
      <div class="barras-col" title="${mesCorto(m.mes)}: ${nombreA.toLowerCase()} ${fmt(m[a])}${b ? ` · ${nombreB.toLowerCase()} ${fmt(m[b])}` : ''}">
        <div class="barras-par"><div class="barra-v" style="height:${((m[a] || 0) / max) * 100}%"></div>${b ? `<div class="barra-v pagado" style="height:${((m[b] || 0) / max) * 100}%"></div>` : ''}</div>
        <div class="barras-mes">${MES1(m.mes)}</div></div>`).join('')}</div>`;
}
// Barras acostadas: [{ nombre, valor }]
function barrasH(items, fmt = numero) {
  const max = Math.max(1, ...items.map((x) => x.valor));
  const tot = items.reduce((s, x) => s + x.valor, 0);
  return items.length ? `<div class="barras-h">${items.map((x) => `<div class="bh-fila">
    <div class="bh-txt"><span>${esc(x.nombre)}</span><b>${fmt(x.valor)} <small class="muted">${pct(x.valor, tot)}%</small></b></div>
    <div class="bh-barra"><span style="width:${(x.valor / max) * 100}%"></span></div></div>`).join('')}</div>` : '<p class="muted">Sin datos todavía.</p>';
}
const caja = (titulo, valor, explica, clase = '') => `<div class="kpi ${clase}"><div class="kpi-titulo">${titulo}</div><div class="kpi-valor">${valor}</div><div class="kpi-sub">${explica}</div></div>`;
const explica = (txt) => `<p class="explica">💡 ${txt}</p>`;

function estadisticasDe(x, nombre) {
  return `
    <div class="kpis">
      ${caja('Prendas que entregó', numero(x.recibidas), PER_TXT.en)}
      ${caja('Cortes que se llevó', numero(x.cortes), `${numero(x.mandadas)} prendas · ${PER_TXT.en}`)}
      ${caja('Tarda en promedio', x.dias_promedio != null ? `${numero(x.dias_promedio)} días` : '—', x.dias_promedio != null ? 'Desde que se lleva el corte hasta que trae lo último' : 'Aparece cuando los cortes tengan la fecha en que se llevaron')}
      ${caja('Lo que cobró', pesos(x.ganado), `Le pagaste ${pesos(x.pagado)} · ${PER_TXT.en}`)}
    </div>
    <div class="grilla-2">
      <div class="tarjeta"><div class="tarjeta-cab"><h2>¿Cuánto entró y cuánto se pagó por mes?</h2></div><div class="tarjeta-cuerpo">
        ${graficoMeses(x.meses, { a: 'recibido', b: 'pagado', nombreA: 'Prendas recibidas ($)', nombreB: 'Pagado' })}
        ${explica(`Azul: lo que valen las prendas que ${nombre} entregó ese mes. Gris: lo que se pagó. Si la azul es más alta, la deuda creció ese mes; si la gris es más alta, bajó.`)}
      </div></div>
      <div class="tarjeta"><div class="tarjeta-cab"><h2>¿Cuántas prendas entraron por mes?</h2></div><div class="tarjeta-cuerpo">
        ${graficoMeses(x.meses, { a: 'prendas', fmt: numero, nombreA: 'Prendas' })}
        ${explica('Cada barra es un mes. Sirve para ver si se trabaja parejo o hay meses flojos.')}
      </div></div>
    </div>
    <div class="tarjeta"><div class="tarjeta-cab"><h2>Modelos que más se cosieron</h2></div><div class="tarjeta-cuerpo">
      ${barrasH(x.articulos.map((a) => ({ nombre: a.nombre, valor: a.prendas })), (v) => `${numero(v)} u.`)}
      ${explica(`Los 5 modelos con más prendas entregadas ${PER_TXT.en}. El % es sobre esos 5.`)}
    </div></div>`;
}

let resumenTaller = null;
// Período de las estadísticas (como en la app Historial): mes, año, 30 días, todo o fechas elegidas; ‹ › para moverse.
const PER = { tipo: 'mes', off: 0, desde: '', hasta: '' };
let PER_TXT = { titulo: '', en: '' };
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const isoL = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function rangoPer() {
  const hoy = new Date();
  if (PER.tipo === 'mes') {
    const a = new Date(hoy.getFullYear(), hoy.getMonth() + PER.off, 1), b = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    const t = `${MESES_L[a.getMonth()]} ${a.getFullYear()}`;
    return { desde: isoL(a), hasta: isoL(b), titulo: t[0].toUpperCase() + t.slice(1), en: `en ${t}` };
  }
  if (PER.tipo === 'anio') {
    const y = hoy.getFullYear() + PER.off;
    return { desde: `${y}-01-01`, hasta: `${y}-12-31`, titulo: `Año ${y}`, en: `en ${y}` };
  }
  if (PER.tipo === '30') {
    const b = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + PER.off * 30), a = new Date(b.getFullYear(), b.getMonth(), b.getDate() - 29);
    return { desde: isoL(a), hasta: isoL(b), titulo: PER.off ? `${fechaAR(isoL(a))} al ${fechaAR(isoL(b))}` : 'Últimos 30 días', en: PER.off ? `del ${fechaAR(isoL(a))} al ${fechaAR(isoL(b))}` : 'en los últimos 30 días' };
  }
  if (PER.tipo === 'elegir' && PER.desde && PER.hasta) return { desde: PER.desde, hasta: PER.hasta, titulo: `${fechaAR(PER.desde)} al ${fechaAR(PER.hasta)}`, en: `del ${fechaAR(PER.desde)} al ${fechaAR(PER.hasta)}` };
  return { desde: '', hasta: '', titulo: 'Desde siempre', en: 'desde que se usa el sistema' };
}
function barraPeriodo() {
  const flechas = ['mes', 'anio', '30'].includes(PER.tipo);
  return `<div class="periodo">
    <div class="chips" data-ptipo>${[['mes', 'Mes'], ['anio', 'Año'], ['30', '30 días'], ['todo', 'Todo'], ['elegir', '📅 Elegir']].map(([k, t]) => `<button type="button" class="chip ${PER.tipo === k ? 'activo' : ''}" data-pt="${k}">${t}</button>`).join('')}</div>
    <div class="per-nav">${flechas ? '<button type="button" class="per-fl" data-pm="-1" aria-label="Anterior">‹</button>' : ''}<b>${esc(PER_TXT.titulo)}</b>${flechas ? `<button type="button" class="per-fl" data-pm="1" aria-label="Siguiente" ${PER.off >= 0 ? 'disabled' : ''}>›</button>` : ''}</div>
    ${PER.off && flechas ? '<button type="button" class="btn-link per-hoy" data-phoy>↺ volver a hoy</button>' : ''}
    ${PER.tipo === 'elegir' ? `<div class="per-fechas"><label>Desde <input type="date" data-pd value="${esc(PER.desde)}"></label><label>Hasta <input type="date" data-ph value="${esc(PER.hasta)}"></label></div>` : ''}
  </div>`;
}
function eventosPeriodo(recargar) {
  const v = V();
  v.querySelector('[data-ptipo]').onclick = (e) => {
    const b = e.target.closest('[data-pt]'); if (!b) return;
    PER.tipo = b.dataset.pt; PER.off = 0;
    if (PER.tipo === 'elegir' && !PER.desde) { PER.hasta = isoL(new Date()); PER.desde = PER.hasta.slice(0, 8) + '01'; }
    recargar();
  };
  v.querySelectorAll('[data-pm]').forEach((b) => (b.onclick = () => { PER.off = Math.min(0, PER.off + Number(b.dataset.pm)); recargar(); }));
  const h = v.querySelector('[data-phoy]'); if (h) h.onclick = () => { PER.off = 0; recargar(); };
  const fd = v.querySelector('[data-pd]'), fh = v.querySelector('[data-ph]');
  if (fd) [fd, fh].forEach((i) => (i.onchange = () => { if (fd.value && fh.value) { PER.desde = fd.value <= fh.value ? fd.value : fh.value; PER.hasta = fd.value <= fh.value ? fh.value : fd.value; recargar(); } }));
}

export async function vResumen() {
  const nav = nuevaNavegacion();
  titulo('Resumen y estadísticas', 'Arriba elegís el período (mes, año…). Lo de “hoy” (cuánto les debés, cortes en el taller) es siempre a hoy.');
  acciones([]);
  const yy = window.scrollY;
  const r = rangoPer(); PER_TXT = r;
  if (!V().querySelector('.periodo')) V().innerHTML = cargando();
  let d;
  try { d = await api('/estadisticas', { query: { desde: r.desde, hasta: r.hasta } }); } catch (e) { return err(V(), e); }
  if (!vigente(nav)) return;
  const T = d.total;
  const conMovimiento = d.talleres.filter((t) => t.cortes || t.recibidas || t.cortes_pendientes || t.saldo !== 0);
  const visibles = conMovimiento.filter((t) => !t.oculto);
  if (!resumenTaller || !conMovimiento.some((t) => t.id === resumenTaller)) resumenTaller = visibles[0]?.id || conMovimiento[0]?.id;
  V().innerHTML = `${barraPeriodo()}
    <nav class="indice"><a href="#r1" data-sc>1 · Total</a><a href="#r2" data-sc>2 · Cada taller</a><a href="#r3" data-sc>3 · Gráficos totales</a><a href="#r4" data-sc>4 · Gráficos por taller</a></nav>

    <h2 class="seccion" id="r1"><span class="paso-n">1</span> Resumen total</h2>
    <div class="kpis">
      ${caja(T.saldo >= 0 ? 'Les debés a los talleres' : 'Los talleres te deben', pesos(Math.abs(T.saldo)), 'Sumando la cuenta de todos los talleres', 'destacado')}
      ${caja('Cortes en los talleres', numero(T.cortes_pendientes), `Faltan que traigan ${numero(T.faltan)} prendas`)}
      ${caja('Cortes sin asignar', numero(d.local.cortes), d.local.cortes ? `${numero(d.local.prendas)} prendas sin llevar todavía` : 'No hay nada esperando')}
      ${caja('Prendas recibidas', numero(T.recibidas), `${PER_TXT.en} · se llevaron ${numero(T.mandadas)}`)}
      ${caja('Lo que cobraron', pesos(T.ganado), `Lo que valen las prendas entregadas ${PER_TXT.en}`)}
      ${caja('Lo que pagaste', pesos(T.pagado), `A todos los talleres ${PER_TXT.en}`)}
      ${caja('Tardan en promedio', T.dias_promedio != null ? `${numero(T.dias_promedio)} días` : '—', T.dias_promedio != null ? 'Desde que se lleva un corte hasta la última entrega' : 'Aparece cuando los cortes tengan la fecha en que se llevaron')}
    </div>
    ${explica('<b>Les debés</b> = lo que cobraron los talleres − lo que ya les pagaste. Si un taller tiene a favor (le pagaste de más), se descuenta.')}

    <h2 class="seccion" id="r2"><span class="paso-n">2</span> Resumen de cada taller</h2>
    <div class="resumen-talleres">${visibles.map((t) => `
      <a class="rt-card" href="#/talleres/${t.id}">
        <div class="rt-cab"><b>${esc(t.nombre)}</b><span class="saldo-${saldoClase(t.saldo)}">${saldoTxt(t.saldo)}</span></div>
        <div class="rt-linea">${t.cortes_pendientes ? `${punto('pendiente')} Tiene ${numero(t.cortes_pendientes)} ${t.cortes_pendientes === 1 ? 'corte' : 'cortes'} · faltan ${numero(t.faltan)} prendas` : `${punto('finalizado')} No tiene cortes pendientes`}</div>
        <div class="rt-linea">${PER_TXT.en[0].toUpperCase() + PER_TXT.en.slice(1)}: entregó <b>${numero(t.recibidas)}</b> prendas · cobró ${pesos(t.ganado)} · le pagaste ${pesos(t.pagado)}</div>
        <div class="rt-linea muted">${t.ultima_entrega ? `Última entrega: ${fechaAR(t.ultima_entrega)}` : 'Todavía no entregó nada'}${t.dias_promedio != null ? ` · tarda ~${numero(t.dias_promedio)} días` : ''}</div>
      </a>`).join('')}</div>

    <h2 class="seccion" id="r3"><span class="paso-n">3</span> Estadísticas totales</h2>
    <div class="tarjeta"><div class="tarjeta-cab"><h2>¿Quién cosió más?</h2></div><div class="tarjeta-cuerpo">
      ${barrasH(visibles.filter((t) => t.recibidas).map((t) => ({ nombre: t.nombre, valor: t.recibidas })).sort((a, b) => b.valor - a.valor), (v) => `${numero(v)} u.`)}
      ${explica(`Prendas que entregó cada taller ${PER_TXT.en}. El % es la parte de cada uno sobre el total.`)}
    </div></div>
    ${estadisticasDe(T, 'cada taller')}

    <h2 class="seccion" id="r4"><span class="paso-n">4</span> Estadísticas de cada taller</h2>
    <div class="chips grandes" data-tsel>${conMovimiento.map((t) => `<button type="button" class="chip ${t.id === resumenTaller ? 'activo' : ''}" data-t="${t.id}">${esc(t.nombre)}</button>`).join('')}</div>
    <div data-est-taller></div>`;
  const pintarTaller = () => {
    const t = d.talleres.find((x) => x.id === resumenTaller);
    V().querySelectorAll('[data-tsel] .chip').forEach((b) => b.classList.toggle('activo', +b.dataset.t === resumenTaller));
    V().querySelector('[data-est-taller]').innerHTML = t ? `<p class="rt-titulo"><b>${esc(t.nombre)}</b> · <span class="saldo-${saldoClase(t.saldo)}">${saldoTxt(t.saldo)}</span></p>${estadisticasDe(t, t.nombre)}` : '';
  };
  V().querySelector('[data-tsel]').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { resumenTaller = +b.dataset.t; pintarTaller(); } });
  // El índice baja a cada parte sin cambiar la dirección (#) de la página.
  V().querySelectorAll('[data-sc]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  pintarTaller();
  eventosPeriodo(() => vResumen());
  if (yy) window.scrollTo(0, yy);
}

// ═══════════════════════════ USUARIOS ═══════════════════════════
export async function vUsuarios() {
  nuevaNavegacion();
  titulo('Usuarios', 'Quién puede entrar. <b>Administrador</b>: todo. <b>Operador</b>: carga cortes, prendas recibidas y pagos. <b>Consulta</b>: solo mira.');
  acciones([{ texto: 'Nuevo usuario', icono: 'mas', clase: 'btn-primario', rol: 'admin', accion: async () => { if (await formUsuario()) vUsuarios(); } }], icono);
  V().innerHTML = `<div class="tarjeta"><div data-tabla>${cargando()}</div></div>`;
  let lista;
  try { lista = await api('/usuarios'); } catch (e) { return err(V(), e); }
  montarTabla(V().querySelector('[data-tabla]'), [
    { titulo: 'Usuario', campo: 'usuario', render: (u) => `<strong>${esc(u.usuario)}</strong>` },
    { titulo: 'Nombre', campo: 'nombre' },
    { titulo: 'Rol', campo: 'rol', render: (u) => `<span class="etq etq-${u.rol}">${{ admin: 'Administrador', operador: 'Operador', consulta: 'Consulta' }[u.rol]}</span>` },
    { titulo: 'Estado', campo: 'activo', render: (u) => etqActivo(u.activo) },
    { titulo: 'Último acceso', campo: 'ultimo_acceso', render: (u) => `<span class="muted">${fechaHoraAR(u.ultimo_acceso) || 'Nunca'}</span>` },
    { titulo: '', orden: false, clase: 'acciones', render: () => `<button class="btn btn-chico" data-accion="editar">${icono('editar')} Editar</button>` },
  ], lista, { claseFila: (u) => (u.activo ? '' : 'inactivo'), acciones: { editar: async (u) => { if (await formUsuario(u)) vUsuarios(); } },
    alTocar: async (u) => { if (await formUsuario(u)) vUsuarios(); },
    tarjeta: (u) => tj({ tit: esc(u.usuario), sub: `${esc(u.nombre)} · ${{ admin: 'Administrador', operador: 'Operador', consulta: 'Consulta' }[u.rol]}${u.activo ? '' : ' · inactivo'}`, extra: `<div class="tj-chico">Último acceso: ${fechaHoraAR(u.ultimo_acceso) || 'nunca'}</div>` }) });
}

// ═══════════════════════════ CONFIGURACIÓN ═══════════════════════════
export async function vConfig() {
  nuevaNavegacion();
  titulo('Configuración', 'Opciones generales del sistema y la copia de seguridad.');
  acciones([]);
  const c = S.config;
  V().innerHTML = `
    <form class="tarjeta" data-form>
      <div class="tarjeta-cab"><h2>Parámetros del sistema</h2></div>
      <div class="tarjeta-cuerpo">
        <div class="campo" style="max-width:280px"><label>Número inicial de corte</label><input name="corte_numero_inicial" type="number" min="1" value="${esc(c.corte_numero_inicial)}">
          <span class="ayuda">El próximo corte será el mayor entre este número y el último corte + 1. Útil para continuar tu numeración actual.</span></div>
        <div class="fila-campos">
          <div class="campo"><label>Medios de pago (uno por línea)</label><textarea name="medios_pago" rows="7">${esc((c.medios_pago || []).join('\n'))}</textarea></div>
          <div class="campo"><label>Tipos de prenda (uno por línea)</label><textarea name="tipos_prenda" rows="7">${esc((c.tipos_prenda || []).join('\n'))}</textarea></div>
        </div>
        <button class="btn btn-primario" type="submit">Guardar configuración</button>
      </div>
    </form>
    <div class="tarjeta"><div class="tarjeta-cab"><h2>Talleres</h2><button type="button" class="btn btn-primario btn-chico" data-nuevo-taller>${icono('mas')} Agregar taller</button></div>
      <div class="tarjeta-cuerpo"><p class="muted" style="margin-top:0">Tocá un taller para cambiarle el nombre, el teléfono (para mandarle la cuenta por WhatsApp), el responsable o desactivarlo.</p>
      <div class="cfg-talleres" data-cfg-talleres>${cargando()}</div></div></div>
    <div class="tarjeta"><div class="tarjeta-cab"><h2>Respaldo de datos</h2></div>
      <div class="tarjeta-cuerpo"><p class="muted" style="margin-top:0">Descargá una copia completa de talleres, artículos, cortes, recepciones, pagos y ajustes en formato JSON. Recomendado una vez por semana (podés guardarla en Google Drive). Cloudflare D1 además guarda automáticamente el historial de los últimos 30 días (Time Travel).</p>
      <a class="btn" href="/api/respaldo" download>${icono('descargar')} Descargar respaldo</a></div></div>`;
  const pintarTalleres = async () => {
    const box = V().querySelector('[data-cfg-talleres]');
    let ts;
    try { ts = await talleres(true); } catch (e) { return err(box, e); }
    ts = [...ts].sort((a, b) => (b.activo - a.activo) || (a.orden ?? 999) - (b.orden ?? 999) || a.nombre.localeCompare(b.nombre));
    box.innerHTML = ts.map((t, i) => `<button type="button" class="cfg-taller ${t.activo ? '' : 'inactivo'}" data-i="${i}">
      <span class="cfg-t-nom"><b>${esc(t.nombre)}</b><small>${[t.responsable, t.telefono ? '📞 ' + t.telefono : '📞 sin teléfono'].filter(Boolean).map(esc).join(' · ')}</small></span>
      ${t.activo ? (t.oculto ? '<span class="etq etq-inactivo">oculto</span>' : '') : '<span class="etq etq-inactivo">inactivo</span>'}
      <span class="cfg-t-ed">✏️</span></button>`).join('') || '<div class="vacio">No hay talleres.</div>';
    box.onclick = async (e) => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      if (await formTaller(ts[+b.dataset.i])) { invalidarCatalogos(); pintarTalleres(); }
    };
  };
  V().querySelector('[data-nuevo-taller]').addEventListener('click', async () => { if (await formTaller()) { invalidarCatalogos(); pintarTalleres(); } });
  pintarTalleres();
  V().querySelector('[data-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const lineas = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);
    try {
      S.config = await api('/config', { method: 'PUT', body: { corte_numero_inicial: Number(f.corte_numero_inicial.value), medios_pago: lineas(f.medios_pago.value), tipos_prenda: lineas(f.tipos_prenda.value) } });
      aviso('Configuración guardada.', 'ok');
    } catch (er) { aviso(er.message, 'error'); }
  });
}

// ═══════════════════════════ AUDITORÍA ═══════════════════════════
const fAud = { q: '', desde: '', hasta: '' };
export async function vAuditoria() {
  nuevaNavegacion();
  titulo('Historial de cambios', 'Cada cosa que se cargó, cambió o borró: quién, qué y cuándo.');
  acciones([]);
  V().innerHTML = `<div class="tarjeta">
    <div class="filtros">
      <div class="campo ancho"><label>Buscar</label><input type="search" data-f="q" value="${esc(fAud.q)}" placeholder="Acción, usuario o detalle"></div>
      <div class="campo"><label>Desde</label><input type="date" data-f="desde" value="${esc(fAud.desde)}"></div>
      <div class="campo"><label>Hasta</label><input type="date" data-f="hasta" value="${esc(fAud.hasta)}"></div>
    </div><div data-tabla>${cargando()}</div></div>`;
  const cargar = async () => {
    let l;
    try { l = await api('/auditoria', { query: fAud }); } catch (e) { return err(V().querySelector('[data-tabla]'), e); }
    montarTabla(V().querySelector('[data-tabla]'), [
      { titulo: 'Fecha y hora', campo: 'fecha', render: (a) => `<span class="nowrap">${fechaHoraAR(a.fecha)}</span>` },
      { titulo: 'Usuario', campo: 'usuario' },
      { titulo: 'Acción', campo: 'accion' },
      { titulo: 'Detalle', campo: 'detalle', render: (a) => `<span class="muted chico" style="word-break:break-all">${esc((a.detalle || '').slice(0, 300))}</span>` },
    ], l, { vacio: 'Sin registros.', tarjeta: (a) => tj({ tit: esc(a.accion), sub: `${fechaHoraAR(a.fecha)} · ${esc(a.usuario)}`, extra: `<div class="tj-chico" style="white-space:normal;word-break:break-all">${esc((a.detalle || '').slice(0, 160))}</div>` }) });
  };
  const rec = debounce(cargar, 300);
  V().querySelectorAll('[data-f]').forEach((el) => el.addEventListener(el.type === 'search' ? 'input' : 'change', () => { fAud[el.dataset.f] = el.value; rec(); }));
  await cargar();
}
