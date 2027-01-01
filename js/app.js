// MIKRA – Gestión de Producción · arranque, acceso, menú y navegación.
import { api, esc, configurarSesion, MODO_CLAVE, leerClave, guardarClave, olvidarClave } from './util.js';
import { icono, aviso, confirmar } from './ui.js';
import { S, puede, cargarConfig, acciones } from './nucleo.js';
import { formClave } from './formularios.js';
import * as V from './vistas.js';
import { vRemitos } from './remitos.js';

const $ = (s) => document.querySelector(s);

const MENU = [
  { ruta: 'panel', texto: 'Inicio', icono: 'panel' },
  { ruta: 'cortes', texto: 'Cortes', icono: 'corte' },
  { ruta: 'talleres', texto: 'Talleres', icono: 'taller' },
  { ruta: 'resumen', texto: 'Resumen y estadísticas', icono: 'cuenta' },
  { grupo: 'Cargar' },
  { ruta: 'recepciones', texto: 'Recibir prendas', icono: 'recepcion' },
  { ruta: 'pagos', texto: 'Pagos', icono: 'pago' },
  { ruta: 'remitos', texto: 'Remitos', icono: 'imprimir' },
  { grupo: 'Más' },
  { ruta: 'cuenta', texto: 'Cuánto le debo a cada taller', icono: 'cuenta' },
  { ruta: 'articulos', texto: 'Artículos (modelos)', icono: 'articulo' },
  { ruta: 'ayuda', texto: '¿Cómo funciona?', icono: 'ayuda' },
  { grupo: 'Administración', rol: 'admin' },
  { ruta: 'usuarios', texto: 'Usuarios', icono: 'usuarios', rol: 'admin' },
  { ruta: 'config', texto: 'Configuración', icono: 'config', rol: 'admin' },
  { ruta: 'auditoria', texto: 'Historial de cambios', icono: 'auditoria', rol: 'admin' },
];

// Barra de abajo en el celular: lo principal + "Más" (abre el menú completo).
const TABBAR = [
  { ruta: 'panel', texto: 'Inicio', icono: 'panel' },
  { ruta: 'cortes', texto: 'Cortes', icono: 'corte' },
  { ruta: 'talleres', texto: 'Talleres', icono: 'taller' },
  { ruta: 'resumen', texto: 'Resumen', icono: 'cuenta' },
  { mas: true },
];

// ───────── Acceso ─────────
// Página de GitHub: se entra con la clave de las apps (la misma de Pedidos, Cambios, Stock…).
function pantallaClave(error = '') {
  $('#app').hidden = true;
  const cont = $('#acceso');
  cont.hidden = false;
  cont.innerHTML = `
    <form class="acceso-caja" novalidate>
      <div class="marca"><img src="icon-192.png" alt="" width="36" height="36" style="border-radius:9px;flex:none;vertical-align:middle;"><div><strong>MIKRA</strong><small>Gestión de Producción</small></div></div>
      <h2>🔒 Clave</h2>
      <p>Poné la clave de siempre (la misma de Pedidos, Cambios y Stock). Queda guardada en este celular.</p>
      <div class="error-form" ${error ? '' : 'hidden'}>${esc(error)}</div>
      <div class="campo"><label>Clave</label><input name="clave" type="password" required autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"></div>
      <button class="btn btn-primario" style="width:100%;height:44px" type="submit">Entrar</button>
    </form>`;
  const f = cont.querySelector('form');
  f.clave.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = f.clave.value.trim();
    if (!v) return;
    f.querySelector('button').disabled = true;
    guardarClave(v);
    await iniciar();
  });
}

function pantallaAcceso(setup) {
  if (MODO_CLAVE) return pantallaClave();
  $('#app').hidden = true;
  const cont = $('#acceso');
  cont.hidden = false;
  cont.innerHTML = `
    <form class="acceso-caja" novalidate>
      <div class="marca"><img src="icon-192.png" alt="" width="36" height="36" style="border-radius:9px;flex:none;vertical-align:middle;"><div><strong>MIKRA</strong><small>Gestión de Producción</small></div></div>
      <h2>${setup ? 'Configuración inicial' : 'Ingresar'}</h2>
      <p>${setup ? 'Creá el usuario administrador del sistema.' : 'Ingresá con tu usuario y contraseña.'}</p>
      <div class="error-form" hidden></div>
      ${setup ? '<div class="campo"><label>Clave de alta</label><input name="claveAlta" type="password" required autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"><span class="ayuda">La que está guardada en Cloudflare. Sin ella no se puede crear el administrador.</span></div>' : ''}
      ${setup ? '<div class="campo"><label>Nombre completo</label><input name="nombre" required autocomplete="name"></div>' : ''}
      <div class="campo"><label>Usuario</label><input name="usuario" required autocomplete="username" autocapitalize="none"></div>
      <div class="campo"><label>Contraseña</label><input name="clave" type="password" required autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="${setup ? 'new-password' : 'current-password'}">${setup ? '<span class="ayuda">Mínimo 8 caracteres.</span>' : ''}</div>
      ${setup ? '<div class="campo"><label>Repetir contraseña</label><input name="repetir" type="password" required autocomplete="new-password"></div>' : ''}
      <button class="btn btn-primario" style="width:100%;height:40px" type="submit">${setup ? 'Crear administrador e ingresar' : 'Ingresar'}</button>
    </form>`;
  const f = cont.querySelector('form');
  const errEl = cont.querySelector('.error-form');
  f.usuario.focus();
  if (setup) f.claveAlta.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const btn = f.querySelector('button');
    btn.disabled = true;
    try {
      if (setup) {
        if (f.clave.value.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
        if (f.clave.value !== f.repetir.value) throw new Error('Las contraseñas no coinciden.');
        await api('/auth/setup', { method: 'POST', body: { claveAlta: f.claveAlta.value, nombre: f.nombre.value, usuario: f.usuario.value, clave: f.clave.value } });
      } else {
        await api('/auth/login', { method: 'POST', body: { usuario: f.usuario.value, clave: f.clave.value } });
      }
      await iniciar();
    } catch (er) {
      errEl.textContent = er.message;
      errEl.hidden = false;
    } finally { btn.disabled = false; }
  });
}

async function iniciar() {
  if (MODO_CLAVE && !leerClave()) return pantallaClave();
  let estado;
  try { estado = await api('/auth/estado'); }
  catch (e) {
    document.body.innerHTML = `<div class="cargando">⚠️ ${esc(e.message)}<br><br><a class="btn" href="/">Reintentar</a></div>`;
    return;
  }
  if (MODO_CLAVE && !estado.usuario) { olvidarClave(); return pantallaClave('Esa clave no es. Probá de nuevo.'); }
  if (!estado.usuario) return pantallaAcceso(estado.necesitaSetup);
  if (MODO_CLAVE) document.querySelectorAll('.lateral-pie [data-accion]').forEach((b) => (b.hidden = true));
  S.usuario = estado.usuario;
  await cargarConfig();
  $('#acceso').hidden = true;
  $('#app').hidden = false;
  $('#usuarioActual').innerHTML = `${esc(S.usuario.nombre)}<small>${{ admin: 'Administrador', operador: 'Operador', consulta: 'Consulta' }[S.usuario.rol]} · ${esc(S.usuario.usuario)}</small>`;
  $('#tabbar').innerHTML = TABBAR.map((t) => t.ruta
    ? `<a href="#/${t.ruta}" data-tab="${t.ruta}">${icono(t.icono)}<span>${t.texto}</span></a>`
    : `<button type="button" data-tab-mas>${icono('menu')}<span>Más</span></button>`).join('');
  $('#tabbar [data-tab-mas]').onclick = () => $('#app').classList.add('menu-abierto');
  $('#menu').innerHTML = MENU.filter((m) => !m.rol || puede(m.rol)).map((m) => m.grupo
    ? `<div class="menu-grupo">${m.grupo}</div>`
    : `<a href="#/${m.ruta}" data-ruta="${m.ruta}">${icono(m.icono)}<span>${m.texto}</span></a>`).join('');
  navegar();
}

configurarSesion(() => {
  if (MODO_CLAVE) { olvidarClave(); document.getElementById('modales').innerHTML = ''; S.usuario = null; return pantallaClave('Esa clave no es. Probá de nuevo.'); }
  aviso('Tu sesión venció. Ingresá nuevamente.', 'error');
  document.getElementById('modales').innerHTML = '';
  S.usuario = null;
  pantallaAcceso(false);
});

// ───────── Navegación ─────────
function navegar() {
  if (!S.usuario) return;
  const hash = location.hash.replace(/^#\/?/, '') || 'panel';
  const [camino, consulta] = hash.split('?');
  const partes = camino.split('/').filter(Boolean);
  const params = new URLSearchParams(consulta || '');
  const raiz = partes[0];
  const tabActiva = { panel: 'panel', cortes: 'cortes', talleres: 'talleres', resumen: 'resumen' }[raiz];
  document.querySelectorAll('#tabbar [data-tab]').forEach((a) => a.classList.toggle('activo', a.dataset.tab === tabActiva));
  document.querySelectorAll('#menu a').forEach((a) => {
    const r = a.dataset.ruta;
    a.classList.toggle('activo', r === raiz || (r === 'cuenta' && raiz === 'talleres' && partes[2] === 'cuenta'));
  });
  if (raiz === 'talleres' && partes[2] === 'cuenta') {
    document.querySelector('#menu a[data-ruta=talleres]')?.classList.remove('activo');
  }
  $('#app').classList.remove('menu-abierto');
  document.getElementById('modales').innerHTML = '';
  window.scrollTo(0, 0);
  acciones([]);

  const id = partes[1] && /^\d+$/.test(partes[1]) ? Number(partes[1]) : null;
  switch (raiz) {
    case 'panel': return V.vPanel();
    case 'ayuda': return V.vAyuda();
    case 'talleres': return id ? V.vTaller(id, partes[2] || 'resumen') : V.vTalleres();
    case 'articulos': return V.vArticulos();
    case 'cortes': return id ? V.vCorte(id) : V.vCortes(params);
    case 'recepciones': return V.vRecepciones();
    case 'cuenta': return id ? (location.hash = `#/talleres/${id}/cuenta`) : V.vCuentas();
    case 'pagos': return V.vPagos();
    case 'remitos': return vRemitos();
    case 'resumen': return V.vResumen();
    case 'usuarios': return puede('admin') ? V.vUsuarios() : (location.hash = '#/panel');
    case 'config': return puede('admin') ? V.vConfig() : (location.hash = '#/panel');
    case 'auditoria': return puede('admin') ? V.vAuditoria() : (location.hash = '#/panel');
    default: location.hash = '#/panel';
  }
}

window.addEventListener('hashchange', navegar);

// En el celular, cada barra de filtros muestra solo el buscador y un botón "Filtros" que despliega el resto.
new MutationObserver(() => {
  document.querySelectorAll('#vista .filtros:not(.sin-toggle):not([data-toggle])').forEach((f) => {
    f.dataset.toggle = '1';
    if (!f.querySelector(':scope > :not(.ancho)')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn filtros-toggle';
    const marcar = () => {
      const usados = [...f.querySelectorAll('select, input[type=date]')].filter((x) => x.value).length;
      b.innerHTML = `${f.classList.contains('abiertos') ? 'Cerrar filtros ▴' : 'Filtros ▾'}${usados ? ` (${usados})` : ''}`;
      b.classList.toggle('activo', usados > 0);
    };
    b.addEventListener('click', () => { f.classList.toggle('abiertos'); marcar(); });
    f.addEventListener('change', marcar);
    const ancho = f.querySelector(':scope > .ancho');
    ancho ? ancho.after(b) : f.prepend(b);
    marcar();
  });
}).observe(document.getElementById('vista'), { childList: true, subtree: true });
$('#btnMenu').addEventListener('click', () => $('#app').classList.toggle('menu-abierto'));
$('#velo').addEventListener('click', () => $('#app').classList.remove('menu-abierto'));
document.querySelector('.lateral-pie').addEventListener('click', async (e) => {
  const a = e.target.closest('[data-accion]')?.dataset.accion;
  if (a === 'cambiar-clave') formClave();
  if (a === 'salir') {
    if (!(await confirmar({ titulo: 'Cerrar sesión', mensaje: '¿Querés salir del sistema?', textoOk: 'Cerrar sesión' }))) return;
    try { await api('/auth/logout', { method: 'POST', body: {} }); } catch { /* igual salimos */ }
    S.usuario = null;
    location.hash = '';
    pantallaAcceso(false);
  }
});

iniciar();

// Para poder instalarla como app (Agregar a pantalla de inicio).
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').then((r) => { try { r.update(); } catch (e) {} }).catch(() => {});
}
