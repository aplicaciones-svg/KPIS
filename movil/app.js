// TC Consulta — app del celular (solo consulta). Diseño: docs/superpowers/specs/2026-12-09-app-movil-consulta-design.md
// Inicio de sesión con Supabase Auth; los datos se leen con la sesión del usuario y Supabase (RLS) decide qué ve.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';   // versión fija
import { TITULOS, antiguedad, usuarioACorreo, consultaFilas, resumen, normalizar, LIMITE_AMBAR, FILTROS, LUGARES, filtrosConsulta, etiquetaLabs, tonoEstado, DESGLOSE, lineaTiempo, gruposDetalle,
  consultaGlobal, consultaOT, consultaHoy, textoCompartir, atraso, TIENE_FILTRO, limpiarOT, migas, AREAS, CORTO, recordarBusqueda, consultaMovimientos, eventosDia, esPanel, enlace, filtrarTabla, formatoValor, estadoPedido, AGRUPADAS, RAPIDOS, RAPIDO_TXT, filtrosRapido, etiquetaVence, itemVista, PERIODOS } from './logica.js';

const C = window.TC_CONFIG || {};
const sb = C.anonKey ? createClient(C.url, C.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tc-consulta' } }) : null;
const $app = document.getElementById('app');
const DIAS_SIN_USO = 30;
const POR_PAGINA = 50;
let LABS = [];   // la MISMA lista del dashboard (/api/laboratorios), subida por la PC exportadora a movil_opciones
const ROLES = { superusuario: 'Superusuario', administrador: 'Administrador', coordinador: 'Coordinador', coordinador_logistica: 'Coordinador logístico',
  cx: 'CX', certificaciones: 'Certificaciones', comercial: 'Comercial', jefe_comercial: 'Jefe comercial', facturacion: 'Facturación',
  marketing: 'Marketing', mantenimiento: 'Mantenimiento', metrologo: 'Metrólogo' };

const SVG = {
  equipos: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/><circle cx="12" cy="14" r="1.2"/>',
  seguimiento: '<path d="M3 6h18M3 12h12M3 18h7"/><circle cx="19" cy="17" r="3"/>',
  envio: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
  recalibraciones: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  atras: '<path d="M15 18l-6-6 6-6"/>', salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  recargar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  ojo: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  ojoNo: '<path d="M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m2 2 20 20"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  prioridades: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  estrella: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  compartir: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  ot: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  filtros: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  inicio: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  secciones: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  entrada: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  mantenimientos: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  programaciones: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h3M8 17h6"/>',
  tareas: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  salidas: '<path d="M3 7h11v10H3z"/><path d="M14 10h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  facturacion: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  solicitudes: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
  limitaciones: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  // Paneles de indicadores
  p_kpis: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  p_insights: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  p_indicadores: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  p_produccion: '<path d="M2 20h20"/><path d="M4 20V9l5 3V9l5 3V5h6v15"/>',
  p_ranking: '<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  p_eficacia: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  p_pendientes_anio: '<rect x="3" y="12" width="4" height="8" rx="1"/><rect x="10" y="7" width="4" height="13" rx="1"/><rect x="17" y="3" width="4" height="17" rx="1"/>',
  p_objetivos: '<path d="M4 22V4"/><path d="M4 4h12l-2 4 2 4H4"/><circle cx="18" cy="18" r="3"/>',
  p_crm: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  p_proformas: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="m9 15 2 2 4-4"/>',
  p_eficiencia: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  p_estrategia: '<circle cx="12" cy="12" r="9"/><path d="m16 8-6 2-2 6 6-2z"/>',
  p_perdidas: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>',
  p_crecimiento: '<path d="M3 17l6-6 4 4 8-8"/><path d="M21 13V7h-6"/>',
  p_radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/>',
  p_marketing: '<path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', cerrar: '<path d="M18 6 6 18M6 6l12 12"/>', reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
// Color de cada tramo de la barra del inicio (mismo orden que DESGLOSE).
const COLOR_TRAMO = {
  equipos: ['var(--warn)', 'var(--info)', 'var(--bad)'],
  seguimiento: ['var(--warn)', 'var(--ok)', 'var(--bad)'],
  envio: ['#6B7A90', 'var(--warn)', 'var(--info)', '#7A4FB5'],
  recalibraciones: ['#9AA5B4', 'var(--warn)', 'var(--info)', '#4F8F6E', 'var(--ok)', 'var(--bad)'],
  prioridades: ['var(--bad)', 'var(--info)', 'var(--ok)'],
};
const BARRA = { equipos: true, seguimiento: true, envio: false, recalibraciones: true, prioridades: true };   // envío: una OT puede estar en varios
const EXPLICA = { equipos: 'equipos en laboratorio y campo', seguimiento: 'ítems sin certificar', envio: 'órdenes de este año', recalibraciones: 'clientes por recalibrar este mes', prioridades: 'prioridades activas',
  mantenimientos: 'mantenimientos pendientes', programaciones: 'visitas de campo programadas y por programar', tareas: 'asignaciones a metrólogos',
  salidas: 'órdenes con equipos sin salida', facturacion: 'órdenes por facturar o cobrar', solicitudes: 'pedidos de prioridad y su aprobación',
  limitaciones: 'limitaciones reportadas por laboratorio' };
const RESUMEN_INICIO = ['equipos', 'prioridades', 'seguimiento', 'envio', 'recalibraciones'];   // las que tienen barra de composición
const ACCESOS_INICIO = ['equipos', 'prioridades', 'seguimiento', 'envio', 'recalibraciones', 'tareas'];
const CON_LAB = new Set(['equipos', 'seguimiento', 'prioridades', 'mantenimientos', 'tareas', 'solicitudes', 'limitaciones']);
const ORDEN_DEFECTO = { tareas: 'recientes' };    // tareas: menos minutos restantes primero (lo más urgente)
const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVG[k]}</svg>`;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hora = (ms) => new Date(ms).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch { /* lleno */ } };
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

let perfil = null;
let lista = null;   // estado de la lista abierta

function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

function confirmar(mensaje, aceptar) {
  return new Promise((res) => {
    const h = document.createElement('div');
    h.className = 'hoja-fondo';
    h.innerHTML = `<div class="hoja" role="dialog" aria-modal="true"><p>${esc(mensaje)}</p>
      <button class="btn" data-r="1">${esc(aceptar)}</button><button class="hoja-no" data-r="0">Cancelar</button></div>`;
    h.onclick = (e) => { const r = e.target.dataset?.r; if (e.target === h || r) { h.remove(); res(r === '1'); } };
    document.body.appendChild(h);
  });
}

// ------------------------------------------------------------------ acceso a datos
class SinSesion extends Error {}

async function token() {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new SinSesion();
  return data.session.access_token;
}

async function rest(ruta, { contar = false } = {}) {
  const h = { apikey: C.anonKey, Authorization: `Bearer ${await token()}`, 'Accept-Profile': 'anexo_v5' };
  if (contar) h.Prefer = 'count=exact';
  const r = await fetch(`${C.url}/rest/v1/${ruta}`, { headers: h });
  if (r.status === 401) throw new SinSesion();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const total = Number((r.headers.get('content-range') || '').split('/')[1]);
  return { data: await r.json(), total: Number.isFinite(total) ? total : null };
}

async function rpc(fn, args = {}) {
  const r = await fetch(`${C.url}/rest/v1/rpc/${fn}`, {
    method: 'POST', body: JSON.stringify(args),
    headers: { apikey: C.anonKey, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', 'Content-Profile': 'anexo_v5' },
  });
  if (r.status === 401) throw new SinSesion();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// Botón ↻ (2026-12-11): pide a la PC exportadora los datos de `clave` (sección, 'p_<panel>' o '*' = todas las
// listas) y recarga cuando llegan. Si la PC no da señales de vida, se avisa y se quedan los últimos datos.
const pidiendo = new Set();
async function pedirActualizacion(clave, avisoId, alTerminar) {
  if (pidiendo.has(clave)) return;
  pidiendo.add(clave);
  const vista = location.hash;
  const pintar = html => { const e = document.getElementById(avisoId); if (e && location.hash === vista) e.innerHTML = html; };
  const limite = Date.now() + (clave === '*' ? 15 : 5) * 60000;
  try {
    let r = await rpc('movil_pedir_actualizacion', { p_clave: clave });
    for (;;) {
      const fase = estadoPedido(r).fase;
      if (fase === 'listo') { if (location.hash === vista) await alTerminar(); return; }
      if (fase === 'apagada') {                         // recarga lo último que haya y avisa
        if (location.hash === vista) await alTerminar();
        return pintar('<div class="aviso">La PC que sube los datos no responde. Se muestran los últimos datos.</div>');
      }
      if (Date.now() > limite) return pintar('<div class="aviso">La PC está tardando. Se muestran los últimos datos; intenta en unos minutos.</div>');
      pintar(`<div class="aviso info">${svg('recargar')}<span>Trayendo datos nuevos${clave === '*' ? ' de todas las listas (puede tardar unos minutos)' : ''}...</span></div>`);
      await new Promise(ok => setTimeout(ok, 4000));
      if (location.hash !== vista) return;            // salió de la pantalla: el pedido igual se atiende
      r = await rpc('movil_estado_pedido', { p_clave: clave });
    }
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    pintar('<div class="aviso">Sin conexión. Intenta de nuevo en un momento.</div>');
  } finally {
    pidiendo.delete(clave);
  }
}

async function salir(motivo) {
  quitarBarra();
  sessionStorage.removeItem('tc_pila');
  try { await sb.auth.signOut(); } catch { /* sin red */ }
  perfil = null;
  Object.keys(localStorage).filter(k => k.startsWith('tc_')).forEach(k => localStorage.removeItem(k));
  location.hash = '';
  pantallaIngreso(motivo);
}

// Botón con ojo dentro de cada campo de clave: muestra u oculta lo escrito.
function ojosClave(raiz) {
  raiz.querySelectorAll('input[type=password]').forEach(inp => {
    const caja = document.createElement('div');
    caja.className = 'clave-caja';
    inp.replaceWith(caja);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'clave-ojo';
    const pintar = () => {
      const visible = inp.type === 'text';
      b.innerHTML = svg(visible ? 'ojoNo' : 'ojo');
      b.setAttribute('aria-label', visible ? 'Ocultar clave' : 'Mostrar clave');
    };
    b.onclick = () => { inp.type = inp.type === 'password' ? 'text' : 'password'; pintar(); inp.focus(); };
    caja.append(inp, b);
    pintar();
  });
}

// ------------------------------------------------------------------ ingreso
function pantallaIngreso(mensaje = '') {
  $app.innerHTML = `<div class="ing">
    <div class="ing-cab"><img src="icono-192.png" alt=""><h1>TC Consulta</h1>
      <p>Estado de equipos, certificados y recalibraciones de Test &amp; Control.</p></div>
    <form class="login" id="f" autocomplete="on">
      <label for="u">Usuario</label>
      <input id="u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ana.perez" required>
      <label for="c">Clave</label>
      <input id="c" name="password" type="password" autocomplete="current-password" required>
      <button class="btn" id="b">Entrar</button>
      <div class="error" id="e" role="alert">${esc(mensaje)}</div>
      <div class="pie">Es solo de consulta. Si no tienes cuenta, pídela al administrador del sistema.</div>
    </form></div>`;
  ojosClave($app);
  if (!sb) { document.getElementById('e').textContent = 'La app todavía no está lista. Avísale al administrador.'; document.getElementById('b').disabled = true; return; }
  document.getElementById('f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = document.getElementById('b'), e = document.getElementById('e');
    b.disabled = true; b.textContent = 'Entrando...'; e.textContent = '';
    const { error } = await sb.auth.signInWithPassword({ email: usuarioACorreo(document.getElementById('u').value), password: document.getElementById('c').value });
    if (error) {
      e.textContent = /invalid|credentials/i.test(error.message) ? 'Usuario o clave incorrectos.' : /banned/i.test(error.message) ? 'Tu cuenta está desactivada.' : 'No se pudo entrar. Revisa tu conexión.';
      b.disabled = false; b.textContent = 'Entrar';
      return;
    }
    await arrancar();
  });
}

function pantallaCambioClave() {
  $app.innerHTML = `<div class="ing">
    <div class="ing-cab"><img src="icono-192.png" alt=""><h1>Crea tu clave</h1>
      <p>Es tu primer ingreso. Cambia la clave temporal por una tuya de al menos 8 caracteres.</p></div>
    <form class="login" id="f">
      <label for="n1">Clave nueva</label><input id="n1" type="password" autocomplete="new-password" minlength="8" required>
      <label for="n2">Repite la clave</label><input id="n2" type="password" autocomplete="new-password" minlength="8" required>
      <button class="btn" id="b">Guardar y entrar</button>
      <div class="error" id="e" role="alert"></div>
    </form></div>`;
  ojosClave($app);
  document.getElementById('f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const n1 = document.getElementById('n1').value, n2 = document.getElementById('n2').value, e = document.getElementById('e'), b = document.getElementById('b');
    if (n1.length < 8) { e.textContent = 'Usa al menos 8 caracteres.'; return; }
    if (n1 !== n2) { e.textContent = 'Las dos claves no coinciden.'; return; }
    b.disabled = true;
    const { error } = await sb.auth.updateUser({ password: n1 });
    if (error) { e.textContent = /same|different/i.test(error.message) ? 'Usa una clave distinta a la temporal.' : 'No se pudo guardar. Intenta de nuevo.'; b.disabled = false; return; }
    try { await rpc('movil_clave_cambiada'); } catch { /* se pedirá de nuevo la próxima vez */ }
    perfil.debe_cambiar_clave = false;
    toast('Clave guardada');
    enrutar();
  });
}

// ------------------------------------------------------------------ encabezado
function encabezado({ titulo, sub = '', atras = false, menu = false, acciones = '' }) {
  return `<header class="hd"><div class="hd-fila">
      ${atras ? `<button class="ic" aria-label="Atrás" id="volver">${svg('atras')}</button>` : ''}
      ${menu ? `<button class="ic" aria-label="Abrir menú" id="abrir-menu">${svg('menu')}</button>` : ''}
      <h1>${esc(titulo)}${sub ? `<small>${esc(sub)}</small>` : ''}</h1>${acciones}
      <a class="ic" href="#/" aria-label="Ir al inicio">${svg('inicio')}</a>
    </div><nav class="migas" id="migas" aria-label="Ubicación"></nav></header>`;
}

// ---------------------------------------------------------------- navegación
// Pila propia de pantallas: "Atrás" vuelve a la anterior de la app; si se entró directo a una pantalla profunda
// (enlace o recarga), "Atrás" lleva al inicio en vez de salir de la app.
const pila = () => { try { return JSON.parse(sessionStorage.getItem('tc_pila') || '[]'); } catch { return []; } };
function registrarPantalla(h) {
  const p = pila();
  if (p.length > 1 && p[p.length - 2] === h) p.pop();          // fue un "atrás"
  else if (p[p.length - 1] !== h) p.push(h);
  sessionStorage.setItem('tc_pila', JSON.stringify(p.slice(-30)));
}
function volver() {
  if (pila().length > 1) history.back(); else location.hash = '#/';
}
let migasExtra = { h: '', extra: {} };      // lo que agregó la pantalla (p. ej. el número de OT del detalle)
function pintarMigas(extra) {
  const h = location.hash || '#/';
  if (extra) migasExtra = { h, extra }; else extra = migasExtra.h === h ? migasExtra.extra : {};
  const n = document.getElementById('migas');
  if (!n) return;
  const m = migas(h, extra);
  n.innerHTML = m.map((x, i) => (x.h ? `<a href="${x.h}">${esc(x.t)}</a>` : `<span aria-current="page">${esc(x.t)}</span>`)
    + (i < m.length - 1 ? '<i>›</i>' : '')).join('');
  n.hidden = !m.length;
}
// Barra inferior de 3 (como las billeteras móviles): Inicio, la acción principal al centro y el Menú.
function pestanaActiva(h) {
  if (h.startsWith('#/buscar')) return 'buscar';
  if (h === '#/' || h === '') return 'inicio';
  return '';
}
function pintarBarra() {
  let b = document.getElementById('tabbar');
  if (!b) {
    b = document.createElement('nav');
    b.id = 'tabbar'; b.className = 'tabbar'; b.setAttribute('aria-label', 'Navegación principal');
    b.innerHTML = `<a href="#/" data-p="inicio">${svg('inicio')}<span>Inicio</span></a>
      <a href="#/buscar" data-p="buscar" class="central"><span class="burbuja">${svg('buscar')}</span><span>Buscar OT</span></a>
      <button type="button" data-p="menu">${svg('menu')}<span>Menú</span></button>`;
    b.querySelector('[data-p="menu"]').onclick = abrirMenu;
    document.body.appendChild(b);
  }
  const act = pestanaActiva(location.hash || '#/');
  b.querySelectorAll('[data-p]').forEach(a => a.classList.toggle('on', a.dataset.p === act));
  b.hidden = false;
}

// Menú lateral (≡): perfil, todas las secciones por área, lo mío y la cuenta. Cada sección nueva entra aquí sola.
function abrirMenu() {
  document.getElementById('menu-lateral')?.remove();
  const mias = new Set(perfil.secciones || []);
  const ini = (perfil.usuario || '?').split(/[._\s-]+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const m = document.createElement('div');
  m.id = 'menu-lateral'; m.className = 'menu-fondo';
  m.innerHTML = `<aside class="menu-panel" role="dialog" aria-modal="true" aria-label="Menú">
    <div class="menu-perfil"><span class="avatar">${esc(ini)}</span><div><b>${esc(perfil.usuario)}</b><small>${esc(ROLES[perfil.rol] || perfil.rol)}</small></div>
      <button type="button" class="ic-sec" data-cerrar aria-label="Cerrar menú">${svg('cerrar')}</button></div>
    <nav class="menu-cuerpo">
      <a class="menu-item" href="#/">${svg('inicio')}<span>Inicio</span></a>
      ${AREAS.map(a => { const l = a.secciones.filter(x => mias.has(x)); return l.length ? `<h4>${esc(a.t)}</h4>${l.map(x =>
        `<a class="menu-item" href="${enlace(x)}">${svg(x)}<span>${esc(TITULOS[x])}</span></a>`).join('')}` : ''; }).join('')}
      <h4>Lo mío</h4>
      <a class="menu-item" href="#/seguidas">${svg('estrella')}<span>OT que sigo</span><em>${seguidas().length || ''}</em></a>
      <a class="menu-item" href="#/buscar">${svg('reloj')}<span>Búsquedas recientes</span></a>
      <h4>Cuenta</h4>
      <button type="button" class="menu-item" data-salir>${svg('salir')}<span>Cerrar sesión</span></button>
    </nav>
    <p class="menu-pie">TC Consulta, solo consulta</p>
  </aside>`;
  const cerrar = () => { m.classList.remove('abierto'); setTimeout(() => m.remove(), 180); };
  m.onclick = async (e) => {
    if (e.target === m || e.target.closest('[data-cerrar]') || e.target.closest('a')) return cerrar();
    if (e.target.closest('[data-salir]')) { cerrar(); if (await confirmar('¿Cerrar sesión en este celular?', 'Cerrar sesión')) salir(); }
  };
  const alEscape = (ev) => { if (ev.key === 'Escape') { cerrar(); document.removeEventListener('keydown', alEscape); } };
  document.addEventListener('keydown', alEscape);
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add('abierto'));
}
function quitarBarra() { const b = document.getElementById('tabbar'); if (b) b.hidden = true; }

// ------------------------------------------------------------------ inicio
// Seguimiento: el número grande son los pendientes (sin certificar), no las ~23 000 filas del año.
const ESTADO_INICIO = { seguimiento: 'pendientes', prioridades: 'activas', tareas: 'pendientes' };
const lugarActual = () => localStorage.getItem('tc_lugar') || '';

function selectorLugar(id) {
  const l = lugarActual();
  return `<div class="seg" id="${id}" role="group" aria-label="Lugar de la OT">${['', ...LUGARES].map(v =>
    `<button type="button" data-v="${v}" class="${v === l ? 'on' : ''}">${v || 'Todos'}</button>`).join('')}</div>`;
}
function alCambiarLugar(id, fn) {
  document.getElementById(id).onclick = (e) => {
    const v = e.target.dataset?.v;
    if (v === undefined) return;
    localStorage.setItem('tc_lugar', v);
    document.querySelectorAll(`#${id} button`).forEach(b => b.classList.toggle('on', b.dataset.v === v));
    fn();
  };
}

// ---------------------------------------------------------------- inicio (estilo billetera: 12 botones, el 12 = Ver todo)
const ORDEN_BOTONES = ['equipos', 'prioridades', 'tareas', 'seguimiento', 'envio', 'salidas', 'facturacion', 'recalibraciones',
  'solicitudes', 'mantenimientos', 'programaciones', 'limitaciones'];
const COLOR_AREA = {};
[['Operaciones', '#2457C5'], ['Seguimiento', '#0E7C86'], ['Certificados y salidas', '#12805C'], ['Comercial', '#B26A00'], ['Facturación', '#7A4FB5'],
  ['Indicadores', '#3B4FCF'], ['Análisis comercial', '#B4235A']]
  .forEach(([a, c]) => (AREAS.find(x => x.t === a)?.secciones || []).forEach(s => { COLOR_AREA[s] = c; }));
const EXTRAS = { buscar: ['buscar', 'Buscar OT', '#/buscar', '#0B5CAD'], seguidas: ['estrella', 'OT seguidas', '#/seguidas', '#B26A00'],
  recientes: ['reloj', 'Búsquedas recientes', '#/buscar', '#6B7A90'] };

function boton(clave) {
  const [ic, t, h, c] = EXTRAS[clave] || [clave, CORTO[clave], enlace(clave), COLOR_AREA[clave] || 'var(--accion)'];
  return `<a href="${h}" class="boton"><span class="bot-ic" style="--c:${c}">${svg(ic)}<em id="b-${clave}" hidden></em></span><span>${esc(t)}</span></a>`;
}

async function pantallaInicio() {
  const mias = perfil.secciones || [];
  const secciones = RESUMEN_INICIO.filter(x => mias.includes(x));
  const disponibles = ORDEN_BOTONES.filter(x => mias.includes(x));
  const once = [...disponibles, 'buscar', 'seguidas'].slice(0, 11);
  const ini = (perfil.usuario || '?').split(/[._\s-]+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  $app.innerHTML = `<div class="ini-top">
      <header class="ini-hd"><button class="avatar-btn" id="abrir-menu" aria-label="Abrir menú"><span class="avatar">${esc(ini)}</span></button>
        <div class="ini-hola"><b>Hola, ${esc(perfil.usuario)}</b><small>${esc(ROLES[perfil.rol] || perfil.rol)}</small></div>
        <button class="ic" aria-label="Actualizar" id="rec">${svg('recargar')}</button></header>
      <section class="botones" aria-label="Opciones">${once.map(boton).join('')}
        <button type="button" class="boton" id="ver-todo"><span class="bot-ic bot-todo" style="--c:var(--accion)">${svg('mas')}</span><span>Ver todo</span></button></section>
    </div>
    <main class="ini-main"><div id="aviso"></div>
      <section class="tarjeta">
        <details class="despl" open><summary>${svg('reloj')}<span>Resumen de hoy</span><small id="hoy-res"></small></summary><div id="hoy"></div></details>
        ${secciones.includes('seguimiento') ? `<details class="despl" id="d-movs"><summary>${svg('seguimiento')}<span>Mostrar movimientos</span><small>hoy y ayer</small></summary><div id="movs"></div></details>` : ''}
        <details class="despl"><summary>${svg('secciones')}<span>Resumen por sección</span><small>${secciones.length} secciones</small></summary>
          <div class="ini-lugar">${selectorLugar('lugar-ini')}</div>
          ${secciones.map(s => `<section class="medidor" id="m-${s}">
            <button class="med-cab" onclick="location.hash='#/s/${s}'">${svg(s)}<b>${esc(TITULOS[s])}</b><span class="ver">Ver lista</span></button>
            <div class="med-num"><strong id="n-${s}">—</strong><span>${EXPLICA[s]}</span></div>
            <div id="d-${s}"></div>
            <div class="med-pie" id="a-${s}"><span class="punto"></span>Cargando...</div>
          </section>`).join('')}
        </details>
        <div class="acciones-ini"><a class="btn-sec" href="#/seguidas">${svg('estrella')}OT seguidas</a><a class="btn-pri" href="#/buscar">${svg('buscar')}Buscar OT</a></div>
      </section>
    </main>`;
  document.getElementById('abrir-menu').onclick = abrirMenu;
  document.getElementById('ver-todo').onclick = verTodo;
  document.getElementById('rec').onclick = () => pedirActualizacion('*', 'aviso', () => pantallaInicio());
  alCambiarLugar('lugar-ini', () => cargarInicio(secciones));
  const ns = seguidas().length, bs = document.getElementById('b-seguidas');
  if (ns && bs) { bs.textContent = ns; bs.hidden = false; }
  const dm = document.getElementById('d-movs');
  if (dm) dm.addEventListener('toggle', () => { if (dm.open && !dm.dataset.cargado) { dm.dataset.cargado = '1'; cargarMovimientos(); } });
  if (secciones.includes('seguimiento')) cargarHoy(); else document.getElementById('hoy').innerHTML = '<div class="vacio chico">Sin datos del día para tu perfil.</div>';
  if (mias.includes('tareas')) {
    rest(`movil_filas?${consultaFilas({ seccion: 'tareas', filtros: filtrosConsulta('tareas', { estado: 'pendientes' }), cuantos: 1 })}`, { contar: true })
      .then(r => { const b = document.getElementById('b-tareas'); if (b && r.total) { b.textContent = r.total > 999 ? '999+' : r.total; b.hidden = false; } }).catch(() => {});
  }
  await cargarInicio(secciones);
}

// "Ver todo": hoja desde abajo con pestañas por área y todas las opciones en cuadrícula.
function verTodo() {
  document.getElementById('ver-todo-hoja')?.remove();
  const mias = new Set(perfil.secciones || []);
  const grupos = [...AREAS.map(a => [a.t, a.secciones.filter(x => mias.has(x))]), ['Lo mío', ['buscar', 'seguidas', 'recientes']]].filter(([, l]) => l.length);
  const h = document.createElement('div');
  h.id = 'ver-todo-hoja'; h.className = 'hoja-fondo';
  const pintar = (cual) => {
    const l = cual === 'Todo' ? grupos.flatMap(([, x]) => x) : (grupos.find(([t]) => t === cual)?.[1] || []);
    h.innerHTML = `<div class="hoja hoja-alta" role="dialog" aria-modal="true" aria-label="Todas las opciones"><span class="asa"></span>
      <div class="chips-area">${['Todo', ...grupos.map(([t]) => t)].map(t => `<button type="button" class="chip-area ${t === cual ? 'on' : ''}" data-area="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="botones botones-hoja">${l.map(boton).join('')}</div></div>`;
  };
  pintar('Todo');
  h.onclick = (e) => {
    const a = e.target.closest('[data-area]');
    if (a) { pintar(a.dataset.area); h.querySelector('.chip-area.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); return; }
    if (e.target === h || e.target.closest('a')) h.remove();
  };
  document.body.appendChild(h);
}

// "Movimientos" (como los de una billetera): lo que se ingresó, calibró, certificó o salió hoy y ayer.
async function cargarMovimientos() {
  const caja = document.getElementById('movs');
  try {
    const r = await rest(`movil_filas?${consultaMovimientos()}`);
    const g = eventosDia(r.data);
    if (!g.length) { caja.innerHTML = '<div class="vacio chico">Sin movimientos hoy ni ayer en lo que puedes ver.</div>'; return; }
    const ic = { 'Salió': 'envio', 'Certificado': 'ot', 'Calibrado': 'equipos', 'Ingresó': 'entrada' };
    caja.innerHTML = g.map(d => `<h4 class="dia">${d.t}</h4>${d.eventos.slice(0, 12).map(e => `<a class="mov" href="#/s/seguimiento/${encodeURIComponent(e.clave)}">
      <span class="mov-ic t-${e.tipo === 'Salió' || e.tipo === 'Certificado' ? 'ok' : 'info'}">${svg(ic[e.tipo])}</span>
      <span class="mov-tx"><b>${esc(e.titulo || 'Ítem')}</b><small>OT ${esc(e.ot)}${e.item ? `, ítem ${esc(e.item)}` : ''}${e.cliente ? `. ${esc(e.cliente)}` : ''}</small></span>
      <span class="mov-tipo">${esc(e.tipo)}</span></a>`).join('')}${d.eventos.length > 12 ? `<p class="mas-movs">y ${d.eventos.length - 12} más</p>` : ''}`).join('');
  } catch { caja.innerHTML = '<div class="vacio chico">No se pudieron cargar los movimientos.</div>'; }
}

// Panel "Hoy": lo que pasó en el día según Seguimiento (cada rol ve solo lo suyo).
async function cargarHoy() {
  const caja = document.getElementById('hoy');
  const ind = [['fecha_ingreso', 'Ingresaron'], ['fecha_calibracion', 'Calibrados'], ['fecha_certificacion', 'Certificados'], ['fecha_salida', 'Salieron']];
  try {
    const n = await Promise.all(ind.map(([c]) => rest(`movil_filas?${consultaHoy(c)}`, { contar: true }).then(r => r.total ?? 0)));
    caja.innerHTML = `<div class="hoy-n">${ind.map(([, t], i) =>
      `<div><strong>${n[i].toLocaleString('es-PE')}</strong><span>${t}</span></div>`).join('')}</div>`;
    const r = document.getElementById('hoy-res');
    if (r) r.textContent = `${n[0].toLocaleString('es-PE')} ingresos, ${n[2].toLocaleString('es-PE')} certificados`;
  } catch { caja.innerHTML = ''; }
}

// OT seguidas (estrella en el detalle): se guardan en este celular.
const seguidas = () => { try { return JSON.parse(localStorage.getItem('tc_seguidas') || '[]'); } catch { return []; } };
function alternarSeguida(ot, cliente) {
  const l = seguidas(), i = l.findIndex(x => x.ot === ot);
  if (i >= 0) l.splice(i, 1); else l.unshift({ ot, cliente: cliente || '' });
  localStorage.setItem('tc_seguidas', JSON.stringify(l.slice(0, 30)));
  return i < 0;
}
function pintarSeguidas() {
  const l = seguidas(), caja = document.getElementById('seguidas');
  if (!caja) return;
  caja.innerHTML = l.length ? `<section class="seguidas"><h3>${svg('estrella')} OT que sigues</h3><div class="seg-lista">${l.map(x =>
    `<a href="#/ot/${encodeURIComponent(x.ot)}"><b>OT ${esc(x.ot)}</b><span>${esc(x.cliente)}</span></a>`).join('')}</div></section>` : '';
}

async function cargarInicio(secciones) {
  const lugar = lugarActual();
  const contar = (s, estado) => rest(`movil_filas?${consultaFilas({ seccion: s, filtros: filtrosConsulta(s, { lugar, estado }), cuantos: 1 })}`, { contar: true })
    .then(r => r.total);
  secciones.forEach(s => { document.getElementById(`n-${s}`).textContent = '…'; });
  const claveCache = `tc_inicio_${lugar || 'todos'}`;
  let datos;
  try {
    const [estado, ...porSeccion] = await Promise.all([
      rest('movil_estado?select=seccion,actualizado'),
      ...secciones.map(s => Promise.all([contar(s, ESTADO_INICIO[s] || ''), ...DESGLOSE[s].map(id => contar(s, id))])),
    ]);
    datos = {
      act: Object.fromEntries((estado.data || []).map(e => [e.seccion, e.actualizado])),
      total: Object.fromEntries(secciones.map((s, i) => [s, porSeccion[i][0]])),
      tramos: Object.fromEntries(secciones.map((s, i) => [s, porSeccion[i].slice(1)])),
    };
    guardar(claveCache, datos);
    document.getElementById('aviso').innerHTML = '';
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    const c = leer(claveCache);
    if (!c) { document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión. Intenta de nuevo en un momento.</div>`; return; }
    datos = c.v;
    document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión. Se muestran los datos guardados a las ${hora(c.t)}.</div>`;
  }
  secciones.forEach(s => {
    const n = datos.total[s];
    document.getElementById(`n-${s}`).textContent = n == null ? '—' : n.toLocaleString('es-PE');
    const badge = document.getElementById(`b-${s}`);
    if (badge && n) { badge.textContent = n > 999 ? '999+' : n; badge.hidden = false; }
    const opciones = DESGLOSE[s].map(id => FILTROS[s].estados.find(o => o.id === id));
    const cuentas = datos.tramos?.[s] || [];
    const suma = cuentas.reduce((a, b) => a + (b || 0), 0);
    const barra = BARRA[s] && suma ? `<div class="barra" role="img" aria-label="Composición por estado">${cuentas.map((c, i) => c ? `<i style="flex:${c};background:${COLOR_TRAMO[s][i]}"></i>` : '').join('')}</div>` : '';
    document.getElementById(`d-${s}`).innerHTML = barra + `<ul class="leyenda">${opciones.map((o, i) => `<li><button type="button" data-s="${s}" data-e="${esc(o.id)}">
        <span class="pt" style="background:${COLOR_TRAMO[s][i]}"></span><span class="tx">${esc(o.t)}</span><span class="n">${(cuentas[i] ?? 0).toLocaleString('es-PE')}</span></button></li>`).join('')}</ul>`;
    const a = antiguedad(datos.act[s], new Date(), LIMITE_AMBAR[s]);
    const el = document.getElementById(`a-${s}`);
    el.className = 'med-pie' + (a.ambar ? ' ambar' : '');
    el.innerHTML = `<span class="punto"></span>${esc(a.texto)}${a.ambar ? '. Puede no estar al día.' : ''}`;
  });
  document.querySelectorAll('.leyenda button').forEach(b => b.onclick = () => {
    sessionStorage.setItem('tc_estado_ini', b.dataset.e);       // la lista se abre ya filtrada por ese estado
    location.hash = `#/s/${b.dataset.s}`;
  });
}

// Laboratorios elegidos (uno o varios). Se recuerdan entre visitas; solo aplican donde hay filtro de laboratorio.
const labsSel = () => { try { return JSON.parse(localStorage.getItem('tc_labs_sel') || '[]').filter(l => LABS.includes(l)); } catch { return []; } };
const labsDeLista = (L) => (CON_LAB.has(L.seccion) && perfil.rol !== 'metrologo' ? labsSel() : []);

function elegirLabs(alAplicar) {
  const marcados = new Set(labsSel());
  const h = document.createElement('div');
  h.className = 'hoja-fondo';
  const pintar = () => {
    h.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="Elegir laboratorios">
      <div class="hoja-tit"><b>Laboratorios</b><span>${marcados.size ? `${marcados.size} elegido${marcados.size === 1 ? '' : 's'}` : 'Todos'}</span></div>
      <div class="chips-lab">${LABS.map(l => `<button type="button" class="chip-lab ${marcados.has(l) ? 'on' : ''}" data-l="${esc(l)}">${marcados.has(l) ? '✓ ' : ''}${esc(l)}</button>`).join('')}</div>
      <div class="hoja-acc"><button type="button" class="hoja-no" data-a="todos">Ver todos</button>
        <button type="button" class="btn" data-a="ok">${marcados.size ? `Ver ${marcados.size === 1 ? 'este laboratorio' : `estos ${marcados.size}`}` : 'Ver todos los labs'}</button></div>
    </div>`;
  };
  pintar();
  h.onclick = (e) => {
    const l = e.target.closest('[data-l]')?.dataset.l, a = e.target.closest('[data-a]')?.dataset.a;
    if (l) { marcados.has(l) ? marcados.delete(l) : marcados.add(l); pintar(); return; }
    if (a === 'todos') marcados.clear();
    if (a || e.target === h) {
      if (a) { localStorage.setItem('tc_labs_sel', JSON.stringify([...marcados])); alAplicar(); }
      h.remove();
    }
  };
  document.body.appendChild(h);
}

// Listas de ejecutivas y metrólogos activos (las mismas del dashboard, subidas a movil_opciones).
const OPC = { cargadas: false, ejecutivas: [], metrologos: [] };
async function cargarOpciones() {
  try {
    const r = await rest('movil_opciones?select=clave,valores');
    for (const x of r.data || []) {
      if (x.clave === 'laboratorios') LABS = x.valores || [];
      if (x.clave in OPC) OPC[x.clave] = x.valores || [];
    }
    OPC.cargadas = true;
    guardar('tc_opc', { LABS, ejecutivas: OPC.ejecutivas, metrologos: OPC.metrologos });
  } catch (err) {
    if (err instanceof SinSesion) throw err;
    const c = leer('tc_opc')?.v;
    if (c) { LABS = c.LABS || []; OPC.ejecutivas = c.ejecutivas || []; OPC.metrologos = c.metrologos || []; }
  }
}

const cuantosExtra = () => { const e = lista?.extra || {}; return [e.ejecutiva, e.metrologo, e.urgente, e.atrasoMin > 0, e.periodo, e.orden !== (ORDEN_DEFECTO[lista?.seccion] || 'antiguos')].filter(Boolean).length; };
const etiquetaExtra = () => cuantosExtra() ? `Filtros (${cuantosExtra()})` : 'Más filtros';

function masFiltros(alAplicar) {
  const s = lista.seccion, e = { ...lista.extra };
  const verEjec = perfil.rol !== 'comercial' && OPC.ejecutivas.length;
  const verMet = TIENE_FILTRO.metrologo(s) && OPC.metrologos.length;
  const h = document.createElement('div');
  h.className = 'hoja-fondo';
  h.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="Más filtros">
    <div class="hoja-tit"><b>Más filtros</b></div>
    <div class="mf">
      ${verEjec ? `<label>Ejecutiva<select id="mf-e"><option value="">Todas</option>${OPC.ejecutivas.map(n => `<option ${n === e.ejecutiva ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
      ${verMet ? `<label>Metrólogo<select id="mf-m"><option value="">Todos</option>${OPC.metrologos.map(n => `<option ${n === e.metrologo ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
      ${TIENE_FILTRO.periodo(s) ? `<label>Ingresó<select id="mf-p">${PERIODOS.map(([v, t]) => `<option value="${v}" ${(e.periodo || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      ${TIENE_FILTRO.atraso(s) ? `<label>Antigüedad<select id="mf-a">${[[0, 'Cualquiera'], [7, 'Más de 7 días'], [15, 'Más de 15 días'], [30, 'Más de 30 días'], [60, 'Más de 60 días']]
        .map(([v, t]) => `<option value="${v}" ${Number(e.atrasoMin) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      ${TIENE_FILTRO.atraso(s) ? `<label>Orden<select id="mf-o"><option value="antiguos">Más antiguos primero</option><option value="recientes" ${e.orden === 'recientes' ? 'selected' : ''}>Más recientes primero</option></select></label>` : ''}
      ${TIENE_FILTRO.urgente(s) ? `<label class="mf-chk"><input type="checkbox" id="mf-u" ${e.urgente ? 'checked' : ''}> Solo urgentes</label>` : ''}
    </div>
    <div class="hoja-acc"><button type="button" class="hoja-no" data-a="limpiar">Quitar filtros</button><button type="button" class="btn" data-a="ok">Ver resultados</button></div>
  </div>`;
  h.onclick = (ev) => {
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (!a && ev.target !== h) return;
    if (a === 'ok') {
      const v = (id) => h.querySelector(id);
      lista.extra = { ejecutiva: v('#mf-e')?.value || '', metrologo: v('#mf-m')?.value || '', urgente: !!v('#mf-u')?.checked,
        atrasoMin: Number(v('#mf-a')?.value || 0), periodo: v('#mf-p')?.value || '', orden: v('#mf-o')?.value || 'antiguos' };
    }
    if (a === 'limpiar') lista.extra = { ejecutiva: '', metrologo: '', urgente: false, atrasoMin: 0, periodo: '', orden: ORDEN_DEFECTO[lista.seccion] || 'antiguos' };
    h.remove();
    if (a) alAplicar();
  };
  document.body.appendChild(h);
}

async function cargarLabs() {
  try {
    const r = await rest('movil_opciones?clave=eq.laboratorios&select=valores');
    LABS = r.data?.[0]?.valores || [];
    guardar('tc_labs', LABS);
  } catch (err) {
    if (err instanceof SinSesion) throw err;
    LABS = leer('tc_labs')?.v || [];
  }
}

function saludo() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

// ------------------------------------------------------------------ lista
async function pantallaLista(seccion) {
  if (!(perfil.secciones || []).includes(seccion)) { location.hash = ''; return; }
  const conLab = CON_LAB.has(seccion) && perfil.rol !== 'metrologo';
  const mismo = lista?.seccion === seccion;
  const restaurar = mismo && sessionStorage.getItem('tc_volver_lista') === seccion && lista.filas.length > 0;
  sessionStorage.removeItem('tc_volver_lista');
  const desdeInicio = sessionStorage.getItem('tc_estado_ini');
  const textoIni = sessionStorage.getItem('tc_texto_ini');
  sessionStorage.removeItem('tc_estado_ini');
  sessionStorage.removeItem('tc_texto_ini');
  const previa = restaurar ? lista : null;
  lista = { seccion, texto: textoIni ?? (mismo ? lista.texto : ''), estado: desdeInicio ?? (mismo ? lista.estado : (ESTADO_INICIO[seccion] || '')),
    extra: mismo ? lista.extra : { ejecutiva: '', metrologo: '', urgente: false, atrasoMin: 0, periodo: '', orden: ORDEN_DEFECTO[seccion] || 'antiguos' },
    rapido: mismo ? lista.rapido : '', filas: [], total: 0 };
  if (!OPC.cargadas) await cargarOpciones();
  if (conLab && !LABS.length) { try { await cargarLabs(); } catch { return salir('Tu sesión venció. Vuelve a entrar.'); } }
  const estados = FILTROS[seccion].estados;
  $app.innerHTML = encabezado({ titulo: TITULOS[seccion], atras: true, acciones: `<button class="ic" aria-label="Actualizar" id="rec">${svg('recargar')}</button>` }) + `
    <main><div class="buscar">
        <label class="campo">${svg('buscar')}<input id="q" type="search" placeholder="Buscar OT, cliente, equipo..." value="${esc(lista.texto)}" autocomplete="off"></label>
      ${RAPIDOS[seccion] ? `<div class="rapidos" role="group" aria-label="Filtros rápidos">${RAPIDOS[seccion].map(id => `<button type="button" class="rapido r-${id} ${lista.rapido === id ? 'on' : ''}" data-r="${id}" aria-pressed="${lista.rapido === id}"><span class="r-pt"></span>${RAPIDO_TXT[id]}<b id="rn-${id}"></b></button>`).join('')}</div>` : ''}
      </div>
      <div class="filtros">${FILTROS[seccion].lugar ? selectorLugar('lugar-lista') : ''}
        ${estados.length ? `<select class="filtro" id="estado" aria-label="Estado"><option value="">Todos los estados</option>${estados.map(o => `<option value="${esc(o.id)}" ${o.id === lista.estado ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>` : ''}
        ${conLab && LABS.length ? `<button type="button" class="filtro labs-btn ${labsSel().length ? 'activo' : ''}" id="lab" aria-haspopup="dialog">${esc(etiquetaLabs(labsSel()))} ▾</button>` : ''}
        <button type="button" class="filtro mas-btn" id="masf" aria-haspopup="dialog">${svg('filtros')}<span id="masf-t">${etiquetaExtra()}</span></button>
      </div><div id="aviso"></div><div class="act-lista" id="act-lista"></div><div class="conteo" id="conteo"></div><div id="filas"></div></main>`;
  pintarAntiguedadLista(seccion);
  document.querySelectorAll('.rapido').forEach(b => b.onclick = () => {
    lista.rapido = lista.rapido === b.dataset.r ? '' : b.dataset.r;          // tocar de nuevo lo quita
    document.querySelectorAll('.rapido').forEach(x => { const on = x.dataset.r === lista.rapido; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    cargarFilas(true);
  });
  let t;
  document.getElementById('q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { lista.texto = e.target.value; cargarFilas(true); }, 350); });
  document.getElementById('lab')?.addEventListener('click', () => elegirLabs(() => {
    const b = document.getElementById('lab');
    b.textContent = `${etiquetaLabs(labsSel())} ▾`;
    b.classList.toggle('activo', labsSel().length > 0);
    cargarFilas(true);
  }));
  document.getElementById('estado')?.addEventListener('change', (e) => { lista.estado = e.target.value; cargarFilas(true); });
  document.getElementById('masf').onclick = () => masFiltros(() => {
    document.getElementById('masf-t').textContent = etiquetaExtra();
    document.getElementById('masf').classList.toggle('activo', cuantosExtra() > 0);
    cargarFilas(true);
  });
  document.getElementById('masf').classList.toggle('activo', cuantosExtra() > 0);
  if (FILTROS[seccion].lugar) alCambiarLugar('lugar-lista', () => cargarFilas(true));
  document.getElementById('rec').onclick = () => pedirActualizacion(seccion, 'aviso', async () => { await cargarFilas(true); pintarAntiguedadLista(seccion); });
  if (previa) {                         // vuelve del detalle: misma lista, mismos resultados, misma posición
    lista.filas = previa.filas; lista.total = previa.total;
    pintarFilas();
    window.scrollTo(0, previa.scroll || 0);
    return;
  }
  await cargarFilas(true);
}

async function pintarAntiguedadLista(seccion) {
  let iso = leer('tc_act_' + seccion)?.v || null;
  try {
    const r = await rest(`movil_estado?seccion=eq.${seccion}&select=actualizado`);
    iso = r.data?.[0]?.actualizado || null;
    guardar('tc_act_' + seccion, iso);
  } catch (err) { if (err instanceof SinSesion) return; }
  const el = document.getElementById('act-lista');
  if (!el) return;
  const a = antiguedad(iso, new Date(), LIMITE_AMBAR[seccion]);
  el.className = 'act-lista' + (a.ambar ? ' ambar' : '');
  el.innerHTML = `<span class="punto"></span>${esc(a.texto)}${a.ambar ? '. Puede no estar al día.' : ''}`;
}

async function cargarFilas(desdeCero) {
  const L = lista, cont = document.getElementById('filas');
  if (!cont) return;
  if (desdeCero) { L.filas = []; cont.innerHTML = '<div class="esq"></div>'.repeat(5); }
  const sinFiltro = !L.texto.trim() && !labsDeLista(L).length && !cuantosExtra();
  const claveCache = `tc_lista_${L.seccion}_${lugarActual() || 'todos'}_${L.estado || 'todos'}`;
  try {
    if (desdeCero) contarRapidos();
    const r = await rest(`movil_filas?${consultaFilas({ seccion: L.seccion, texto: L.texto, laboratorio: labsDeLista(L), filtros: filtrosLista(L), orden: L.extra.orden, desde: L.filas.length, cuantos: POR_PAGINA })}`, { contar: true });
    if (L !== lista) return;
    L.filas = L.filas.concat(r.data);
    L.total = r.total ?? L.filas.length;
    if (sinFiltro && L.filas.length <= POR_PAGINA) guardar(claveCache, { filas: L.filas, total: L.total });
    document.getElementById('aviso').innerHTML = '';
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    const c = sinFiltro ? leer(claveCache) : null;
    if (c && desdeCero) {
      L.filas = c.v.filas; L.total = c.v.total;
      document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión. Se muestran los datos guardados a las ${hora(c.t)}.</div>`;
    } else {
      document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión. Intenta de nuevo en un momento.</div>`;
      if (desdeCero) cont.innerHTML = '';
      return;
    }
  }
  pintarFilas();
}

// Filtros de la lista: los de siempre + el rápido elegido (Vencidos / Vencen hoy / Prioridades).
function filtrosLista(L, conRapido = true) {
  return [...filtrosConsulta(L.seccion, { lugar: lugarActual(), estado: L.estado, ...L.extra }), ...(conRapido ? filtrosRapido(L.rapido) : [])];
}

// Contador de cada filtro rápido con los demás filtros puestos (lo que verías al tocarlo).
async function contarRapidos() {
  const L = lista, rs = RAPIDOS[L.seccion];
  if (!rs) return;
  const base = filtrosLista(L, false);
  const ns = await Promise.all(rs.map(id => rest(`movil_filas?${consultaFilas({ seccion: L.seccion, texto: L.texto, laboratorio: labsDeLista(L),
    filtros: [...base, ...filtrosRapido(id)], cuantos: 1 })}`, { contar: true }).then(r => r.total).catch(() => null)));
  if (L !== lista) return;
  rs.forEach((id, i) => { const el = document.getElementById('rn-' + id); if (el) el.textContent = ns[i] == null ? '' : ns[i].toLocaleString('es-PE'); });
}

function cabeceraFila(r) {
  return `<div class="fila-1">${r.ot ? `<span class="ot">OT ${esc(r.ot)}</span>` : ''}${r.n ? `<span class="n-items">${r.n} ítem${r.n === 1 ? '' : 's'}</span>` : r.item ? `<span>Ítem ${esc(r.item)}</span>` : ''}
    ${r.estado ? `<span class="estado t-${r.tono}">${esc(r.estado)}</span>` : ''}</div>`;
}

function pintarFilas() {
  const L = lista;
  document.getElementById('conteo').innerHTML = `<span>${L.total.toLocaleString('es-PE')} resultado${L.total === 1 ? '' : 's'}</span><span>Mostrando ${L.filas.length}</span>`;
  const cont = document.getElementById('filas');
  if (!L.filas.length) {
    cont.innerHTML = `<div class="vacio">${L.texto || labsDeLista(L).length || L.estado || L.rapido || lugarActual() || cuantosExtra() ? 'Nada coincide con los filtros elegidos. Prueba quitando alguno.' : 'No hay registros en esta sección.'}</div>`;
    return;
  }
  cont.innerHTML = L.filas.map((f, i) => {
    const r = resumen(L.seccion, f.datos);
    if (AGRUPADAS.has(L.seccion) && Array.isArray(f.datos?.items)) return tarjetaOT(f, r, i);
    return `<button class="fila t-${r.tono}" data-i="${i}">${cabeceraFila(r)}
      <div class="fila-tit">${esc(r.titulo)}</div>
      ${r.cliente ? `<div class="fila-cli">${esc(r.cliente)}</div>` : ''}
      ${r.chips.length || atraso(L.seccion, f.datos) ? `<div class="fila-meta">${atraso(L.seccion, f.datos) ? `<span class="atraso">${atraso(L.seccion, f.datos)} días</span>` : ''}${r.chips.filter(c => !(atraso(L.seccion, f.datos) && /días?$/.test(c))).map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}
    </button>`;
  }).join('') + (L.filas.length < L.total ? `<button class="mas" id="mas">Ver ${Math.min(POR_PAGINA, L.total - L.filas.length)} más</button>` : '');
  cont.querySelectorAll('.fila').forEach(b => b.onclick = () => {
    const f = L.filas[Number(b.dataset.i)];
    sessionStorage.setItem('tc_det', JSON.stringify(f));
    L.scroll = window.scrollY;
    sessionStorage.setItem('tc_volver_lista', L.seccion);
    location.hash = `#/s/${L.seccion}/${encodeURIComponent(f.clave)}`;
  });
  const mas = document.getElementById('mas');
  if (mas) mas.onclick = () => { mas.disabled = true; mas.textContent = 'Cargando...'; cargarFilas(false); };
}

// Tarjeta de una OT agrupada: cliente arriba, equipos abajo, estado y vencimiento a la vista.
function pillVence(iso) {
  const v = etiquetaVence(iso);
  return v ? `<span class="vence v-${v.tono || 'ok'}">${svg('reloj')}${esc(v.t)}</span>` : '';
}
function tarjetaOT(f, r, i) {
  const d = f.datos;
  return `<button class="fila fila-ot t-${r.tono}" data-i="${i}">
    <div class="fila-1"><span class="ot">OT ${esc(r.ot)}</span><span class="n-items">${r.n} ítem${r.n === 1 ? '' : 's'}</span>${d.is_urgente ? '<span class="urg">Prioridad</span>' : ''}</div>
    ${r.cliente ? `<div class="fila-tit">${esc(r.cliente)}</div>` : ''}
    <div class="fila-cli">${esc(r.titulo)}</div>
    <div class="fila-est">${r.estado ? `<span class="estado t-${r.tono}">${esc(r.estado)}</span>` : ''}${pillVence(d.vence)}</div>
    ${r.chips.length ? `<div class="fila-meta">${r.chips.filter(c => c !== 'Urgente').map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}
  </button>`;
}

// ------------------------------------------------------------------ detalle
const ETIQUETAS = {
  OT: 'OT', ot: 'OT', ItemEtiqueta: 'Ítem', item: 'Ítem', N_Equipo: 'N° equipo', Equipo: 'Equipo', instrumento: 'Instrumento',
  Cliente: 'Cliente', empresa: 'Cliente', Empresa: 'Cliente', Laboratorio: 'Laboratorio', laboratorio: 'Laboratorio', Estado: 'Estado', estado: 'Estado',
  Metrologo: 'Metrólogo', metrologo: 'Metrólogo', Certifica: 'Certifica', certifica: 'Certifica', FechaIngreso: 'Ingreso', fecha_ingreso: 'Ingreso',
  FechaCalibracion: 'Calibración', fecha_calibracion: 'Calibración', FechaCertificacion: 'Certificación', fecha_certificacion: 'Certificación',
  'Fecha solicitada': 'Fecha solicitada', DiasEnCola: 'Días en cola', dias_en_proceso: 'Días en proceso', dias_transcurridos: 'Días transcurridos',
  Ejecutiva: 'Ejecutiva', ejecutiva: 'Ejecutiva', ejecutivo: 'Ejecutiva', Lugar: 'Lugar', lugar_ot: 'Lugar', Servicio: 'Servicio',
  'Servicio Express?': 'Express', is_urgente: 'Urgente', Acreditado: 'Acreditado', NumeroCertificado: 'N° certificado', numero_certificado: 'N° certificado',
  Observacion: 'Observación', observacion_item: 'Observación', AvisoLaboratorio: 'Aviso del laboratorio', Cantidad: 'Cantidad', cantidad: 'Cantidad',
  CantCert: 'Cant. certificados', proforma: 'Proforma', proforma_numero: 'Proforma', fecha_salida: 'Salida', pagado: 'Pagado', fecha_pagado: 'Fecha de pago',
  numero_factura: 'Factura', total_ot: 'Total de la OT', forma_pago: 'Forma de pago', PrecioTarifario: 'Precio tarifario', PrecioFinal: 'Precio final',
  PrecioOK: 'Precio express correcto', anulado: 'Anulado', motivo_anulado: 'Motivo de anulación', fecha_acepta: 'Aceptación',
  UltimaFecha: 'Última calibración', TotalHistorico: 'Equipos (histórico)', Avance: 'Avance', breakdown: 'Por tipo', CRM_Estado: 'Gestión',
  CRM_ProximoSeguimiento: 'Próximo seguimiento', CRM_UltimoContacto: 'Último contacto', TransferidoDe: 'Transferido de',
};
const etiqueta = (k) => ETIQUETAS[k] || String(k).replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
function valor(v) {
  if (v === true) return 'Sí';
  if (v === false) return 'No';
  if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => `${etiqueta(k)}: ${valor(x)}`).join('\n');
  return String(v);
}
const dinero = (v) => typeof v === 'number' ? `S/ ${v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : valor(v);   // sí/no y fechas tal cual

// Desglose completo de un ítem de una OT agrupada (pedido 2026-12-11): todos sus datos, con etiqueta legible.
const _NO_DESGLOSE = new Set(['ItemEtiqueta', 'Item', 'Equipo', 'Instrumento', 'Estado']);   // ya van en la tarjeta
const _fechaHora = (iso) => { const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : String(iso); };
function desgloseItem(it, mi = {}) {
  const out = Object.entries(it).filter(([k, v]) => !_NO_DESGLOSE.has(k) && v !== '' && v != null && v !== 'N/A')
    .map(([k, v]) => k === 'vence' ? ['Plazo de entrega', _fechaHora(v)] : [etiqueta(k), valor(v)]);
  return out.concat(Object.entries(mi).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [etiqueta(k), dinero(v)]));
}

async function pantallaDetalle(seccion, clave) {
  if (!(perfil.secciones || []).includes(seccion)) { location.hash = ''; return; }
  let fila = null;
  try { const g = JSON.parse(sessionStorage.getItem('tc_det') || 'null'); if (g && g.clave === clave) fila = g; } catch { /* nada */ }
  $app.innerHTML = encabezado({ titulo: TITULOS[seccion], atras: true }) + `<main id="det"><div class="esq" style="height:280px"></div></main>`;
  let montos = null;
  try {
    const filtro = `seccion=eq.${seccion}&clave=eq.${encodeURIComponent(clave)}`;
    const [f, m] = await Promise.all([
      fila ? null : rest(`movil_filas?${filtro}&select=clave,datos`),
      perfil.ve_reservado ? rest(`movil_montos?${filtro}&select=datos`) : null,
    ]);
    if (f) fila = f.data[0];
    montos = m?.data?.[0]?.datos || null;
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
  }
  const cont = document.getElementById('det');
  if (!fila) { cont.innerHTML = '<div class="vacio">No se encontró este registro (pudo cambiar). Vuelve a la lista.</div>'; return; }
  const d = fila.datos || {}, r = resumen(seccion, d);
  pintarMigas({ ot: r.ot ? limpiarOT(r.ot) : '' });
  const tiempo = lineaTiempo(seccion, d);
  const dl = (campos, fmt = valor, cls = '') => `<dl>${campos.map(([k, v]) => `<dt>${esc(etiqueta(k))}</dt><dd class="${cls}">${esc(fmt(v))}</dd>`).join('')}</dl>`;
  const enCabecera = new Set(['OT', 'ot', 'ItemEtiqueta', 'item', 'Estado', 'estado', 'Equipo', 'instrumento', 'Cliente', 'empresa', 'Empresa', 'CRM_Estado']);
  const grupos = gruposDetalle(seccion, d).map(g => ({ ...g, campos: g.campos.filter(([k]) => !enCabecera.has(k)) })).filter(g => g.campos.length).map(g => `<section class="grupo"><h3>${esc(g.titulo)}</h3>${dl(g.campos)}</section>`).join('');
  const mon = montos ? Object.entries(montos).filter(([k]) => k !== 'items') : [];
  const agrupada = AGRUPADAS.has(seccion) && Array.isArray(d.items);
  const items = agrupada ? d.items.map((it, i) => {
    const v = itemVista(seccion, it), mi = montos?.items?.[i] || {}, p = mi.PrecioFinal ?? mi.precio;
    const desglose = desgloseItem(it, mi);
    return `<details class="item"><summary><div class="fila-1"><span class="ot">${esc(v.etq)}</span>${v.estado ? `<span class="estado t-${tonoEstado(v.estado)}">${esc(v.estado)}</span>` : ''}<span class="it-ver" aria-hidden="true"></span></div>
      <div class="fila-tit">${esc(v.titulo)}</div>
      ${v.chips.length || it.vence || p != null ? `<div class="fila-meta">${v.chips.map(c => `<span>${esc(c)}</span>`).join('')}${it.vence && it.vence !== d.vence ? pillVence(it.vence) : ''}${p != null ? `<span>${esc(dinero(p))}</span>` : ''}</div>` : ''}</summary>
      ${desglose.length ? `<dl class="it-dl">${desglose.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>` : ''}</details>`;
  }).join('') : Array.isArray(d.items) ? d.items.map((it, i) => {
    const p = montos?.items?.[i]?.precio;
    const tono = tonoEstado(it.estado);
    return `<div class="item"><div class="fila-1"><span class="ot">${esc(it.item_etiqueta ? `Ítem ${it.item_etiqueta}` : 'Ítem')}</span>
        <span class="estado t-${tono}">${esc(it.estado || '')}</span></div>
      <div class="fila-tit">${esc(it.equipo || '')}</div>
      <div class="fila-meta">${[it.laboratorio, it.numero_certificado && `Cert. ${it.numero_certificado}`, it.fecha_calibracion && `Calibrado ${it.fecha_calibracion}`,
        it.fecha_entrega && `Entregado ${it.fecha_entrega}`, it.calibrador, p != null && dinero(p)].filter(Boolean).map(c => `<span>${esc(c)}</span>`).join('')}</div></div>`;
  }).join('') : '';
  cont.innerHTML = `<div class="det-cab">${cabeceraFila(r)}<h2>${esc(agrupada ? r.cliente || r.titulo : r.titulo)}</h2>${agrupada ? `<div class="fila-cli">${esc(r.titulo)}</div>` : r.cliente ? `<div class="fila-cli">${esc(r.cliente)}</div>` : ''}
      ${agrupada && (d.vence || d.is_urgente) ? `<div class="fila-est">${d.is_urgente ? '<span class="urg">Prioridad</span>' : ''}${pillVence(d.vence)}</div>` : ''}
      ${tiempo.length ? `<ol class="tiempo">${tiempo.map(x => `<li class="${x.fecha ? 'hecho' : ''}"><b>${esc(x.t)}</b><span>${esc(x.fecha || 'Pendiente')}</span></li>`).join('')}</ol>` : ''}
      <div class="acciones">
        ${r.ot ? `<a class="accion" href="#/ot/${encodeURIComponent(limpiarOT(r.ot))}">${svg('ot')}Ver toda la OT</a>` : ''}
        <button type="button" class="accion" id="compartir">${svg('compartir')}Compartir</button>
        ${r.ot ? `<button type="button" class="accion ${seguidas().some(x => x.ot === limpiarOT(r.ot)) ? 'on' : ''}" id="seguir">${svg('estrella')}<span>${seguidas().some(x => x.ot === limpiarOT(r.ot)) ? 'Siguiendo' : 'Seguir OT'}</span></button>` : ''}
      </div>
    </div>
    ${items ? `<section class="grupo"><h3>Ítems (${d.items.length})</h3>${items}</section>` : ''}
    ${grupos}
    ${mon.length ? `<section class="grupo"><h3>Datos comerciales</h3>${dl(mon, dinero, 'dinero')}</section>` : ''}`;
  document.getElementById('compartir').onclick = () => compartir(textoCompartir(seccion, d));
  const bs = document.getElementById('seguir');
  if (bs) bs.onclick = () => {
    const on = alternarSeguida(limpiarOT(r.ot), r.cliente);
    bs.classList.toggle('on', on);
    bs.querySelector('span').textContent = on ? 'Siguiendo' : 'Seguir OT';
    toast(on ? 'La OT aparecerá en tu inicio' : 'Dejaste de seguir la OT');
  };
}

async function compartir(texto) {
  if (navigator.share) {
    try { await navigator.share({ text: texto }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(texto); toast('Copiado: pégalo en WhatsApp'); } catch { toast('No se pudo copiar'); }
}

// Resultados agrupados por sección (búsqueda global y ficha de OT). totales[sec] = cuántos hay en total.
function pintarAgrupado(cont, filas, vacio, totales = null, q = '') {
  if (!filas.length) { cont.innerHTML = `<div class="vacio">${vacio}</div>`; return; }
  const grupos = (perfil.secciones || []).map(sec => [sec, filas.filter(f => f.seccion === sec)]).filter(([, l]) => l.length);
  cont.innerHTML = grupos.map(([sec, l]) => {
    const total = totales?.[sec] ?? l.length;
    return `<section class="bloque"><h3>${svg(sec)}${esc(TITULOS[sec])}<span>${total.toLocaleString('es-PE')}</span></h3>
    ${l.map(f => { const r = resumen(sec, f.datos); return `<button class="fila t-${r.tono}" data-i="${filas.indexOf(f)}">${cabeceraFila(r)}
      <div class="fila-tit">${esc(r.titulo)}</div>${r.cliente ? `<div class="fila-cli">${esc(r.cliente)}</div>` : ''}</button>`; }).join('')}
    ${total > l.length ? `<button type="button" class="mas" data-ver="${sec}">Ver los ${total.toLocaleString('es-PE')} en ${esc(TITULOS[sec])}</button>` : ''}</section>`;
  }).join('');
  cont.querySelectorAll('.fila').forEach(b => b.onclick = () => {
    const f = filas[Number(b.dataset.i)];
    sessionStorage.setItem('tc_det', JSON.stringify(f));
    location.hash = `#/s/${f.seccion}/${encodeURIComponent(f.clave)}`;
  });
  cont.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => {
    sessionStorage.setItem('tc_texto_ini', q);      // la lista se abre con esta búsqueda y sin filtro de estado
    sessionStorage.setItem('tc_estado_ini', '');
    location.hash = `#/s/${b.dataset.ver}`;
  });
}

const recientes = () => { try { return JSON.parse(localStorage.getItem('tc_busquedas') || '[]'); } catch { return []; } };
function irABuscar(q) {
  localStorage.setItem('tc_busquedas', JSON.stringify(recordarBusqueda(recientes(), q)));
  location.hash = `#/buscar/${encodeURIComponent(q.trim())}`;
}

// Pestaña "Buscar" sin texto todavía: campo con el teclado abierto y búsquedas recientes.
function pantallaBuscarInicio() {
  const r = recientes();
  $app.innerHTML = encabezado({ titulo: 'Buscar' }) + `<main>
    <form class="buscar-todo" id="bt" role="search"><label class="campo">${svg('buscar')}<input id="btq" type="search" placeholder="OT, cliente o equipo" autocomplete="off" enterkeyhint="search"></label></form>
    ${r.length ? `<section class="lista-menu"><h3>Búsquedas recientes</h3>${r.map(q => `<a class="menu-fila" href="#/buscar/${encodeURIComponent(q)}">${svg('reloj')}<span>${esc(q)}</span>${svg('chevron')}</a>`).join('')}</section>`
      : '<div class="vacio">Busca por número de OT, nombre del cliente o tipo de equipo. Se busca en todas tus secciones a la vez.</div>'}
  </main>`;
  document.getElementById('bt').onsubmit = (e) => { e.preventDefault(); const v = document.getElementById('btq').value.trim(); if (v) irABuscar(v); };
  setTimeout(() => document.getElementById('btq')?.focus(), 50);
}

// Pestaña "Secciones": todas las secciones por área, cada una con lo que muestra.
function pantallaSecciones() {
  const mias = new Set(perfil.secciones || []);
  $app.innerHTML = encabezado({ titulo: 'Secciones' }) + `<main>${AREAS.map(a => {
    const l = a.secciones.filter(x => mias.has(x));
    return l.length ? `<section class="lista-menu"><h3>${esc(a.t)}</h3>${l.map(x => `<a class="menu-fila" href="${enlace(x)}">${svg(x)}
      <span><b>${esc(TITULOS[x])}</b><small>${esc(EXPLICA[x] || (esPanel(x) ? 'indicadores del dashboard' : ''))}</small></span>${svg('chevron')}</a>`).join('')}</section>` : '';
  }).join('')}</main>`;
}

// Pestaña "Seguidas": las OT marcadas con estrella, con opción de dejar de seguir.
function pantallaSeguidas() {
  const l = seguidas();
  $app.innerHTML = encabezado({ titulo: 'OT que sigues' }) + `<main>${l.length ? `<section class="lista-menu">${l.map(x => `<div class="menu-fila">
      <a href="#/ot/${encodeURIComponent(x.ot)}">${svg('ot')}<span><b>OT ${esc(x.ot)}</b><small>${esc(x.cliente || '')}</small></span></a>
      <button type="button" class="quitar" data-ot="${esc(x.ot)}" aria-label="Dejar de seguir OT ${esc(x.ot)}">${svg('cerrar')}</button></div>`).join('')}</section>`
    : '<div class="vacio">Aún no sigues ninguna OT. Abre un equipo o una OT y toca "Seguir OT" para tenerla siempre a mano aquí.</div>'}</main>`;
  document.querySelectorAll('.quitar').forEach(b => b.onclick = () => { alternarSeguida(b.dataset.ot); pantallaSeguidas(); pintarMigas(); });
}

async function pantallaBuscar(q) {
  $app.innerHTML = encabezado({ titulo: 'Buscar en todo', atras: true }) + `<main>
    <form class="buscar-todo" id="bt" role="search"><label class="campo">${svg('buscar')}<input id="btq" type="search" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></label></form>
    <div class="conteo" id="conteo"></div><div id="res"><div class="esq"></div><div class="esq"></div></div></main>`;
  document.getElementById('bt').onsubmit = (e) => { e.preventDefault(); const v = document.getElementById('btq').value.trim(); if (v) irABuscar(v); };
  const secciones = perfil.secciones || [];
  if (!consultaGlobal({ texto: q, secciones })) { document.getElementById('res').innerHTML = ''; return; }
  try {
    // Una consulta por sección (las primeras 5 de cada una + su total): ninguna sección tapa a las demás.
    const res = await Promise.all(secciones.map(sec => rest(`movil_filas?${consultaGlobal({ texto: q, secciones: [sec], cuantos: 5 })}`, { contar: true })));
    const filas = res.flatMap(r => r.data);
    const totales = Object.fromEntries(secciones.map((sec, i) => [sec, res[i].total ?? res[i].data.length]));
    const suma = Object.values(totales).reduce((a, b) => a + b, 0);
    document.getElementById('conteo').innerHTML = `<span>${suma.toLocaleString('es-PE')} resultado${suma === 1 ? '' : 's'} en ${Object.values(totales).filter(Boolean).length} sección(es)</span>`;
    pintarAgrupado(document.getElementById('res'), filas, 'No se encontró nada con esa búsqueda. Prueba con el número de OT o parte del nombre del cliente.', totales, q);
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    document.getElementById('res').innerHTML = '<div class="aviso">Sin conexión. Intenta de nuevo en un momento.</div>';
  }
}

async function pantallaOT(ot) {
  ot = limpiarOT(ot);
  $app.innerHTML = encabezado({ titulo: `OT ${ot}`, sub: 'Todo lo de esta orden', atras: true }) + `<main><div id="ot-cab"></div><div id="res"><div class="esq"></div><div class="esq"></div></div></main>`;
  try {
    const r = await rest(`movil_filas?${consultaOT(ot, perfil.secciones || [])}`);
    const una = r.data.find(f => f.datos?.Cliente || f.datos?.empresa || f.datos?.Empresa);
    const cliente = una ? (una.datos.Cliente || una.datos.empresa || una.datos.Empresa) : '';
    const seguida = seguidas().some(x => x.ot === ot);
    document.getElementById('ot-cab').innerHTML = `<div class="det-cab"><h2>OT ${esc(ot)}</h2>${cliente ? `<div class="fila-cli">${esc(cliente)}</div>` : ''}
      <div class="acciones"><button type="button" class="accion ${seguida ? 'on' : ''}" id="seguir">${svg('estrella')}<span>${seguida ? 'Siguiendo' : 'Seguir OT'}</span></button></div></div>`;
    document.getElementById('seguir').onclick = (e) => {
      const on = alternarSeguida(ot, cliente), b = e.currentTarget;
      b.classList.toggle('on', on); b.querySelector('span').textContent = on ? 'Siguiendo' : 'Seguir OT';
    };
    pintarAgrupado(document.getElementById('res'), r.data, 'No hay datos de esta OT en las secciones que puedes ver.');
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    document.getElementById('res').innerHTML = '<div class="aviso">Sin conexión. Intenta de nuevo en un momento.</div>';
  }
}

// ------------------------------------------------------------------ arranque y rutas
function enrutar() {
  if (!perfil) return;
  if (perfil.debe_cambiar_clave) { quitarBarra(); return pantallaCambioClave(); }
  localStorage.setItem('tc_uso', String(Date.now()));
  const h = location.hash || '#/';
  registrarPantalla(h);
  quitarBarra();                // sin barra fija: todo el alto para el contenido (inicio con botones, casa arriba)
  const restaura = /^#\/s\/\w+$/.test(h) && sessionStorage.getItem('tc_volver_lista');
  if (!restaura) window.scrollTo(0, 0);
  const listo = () => { pintarMigas(); const v = document.getElementById('volver'); if (v) v.onclick = volver; };
  const r = enrutarA(h);
  listo();
  Promise.resolve(r).then(() => { if ((location.hash || '#/') === h) listo(); });   // pantallas que cargan antes de dibujar
  return r;
}

// ---------------------------------------------------------------- paneles de indicadores (KPIs, CRM, Radar...)
// Foto que sube la PC exportadora (movil_paneles): cifras, barras, tablas y notas. Los roles con montos leen la copia
// 'reservado'; el resto, la 'publico' (sin dinero ni datos comerciales). Supabase vuelve a exigirlo por rol.
const TABLA_PAG = 15;
async function pantallaPanel(id) {
  const clave = 'p_' + id;
  if (!(perfil.secciones || []).includes(clave)) { location.hash = ''; return; }
  $app.innerHTML = encabezado({ titulo: TITULOS[clave] || id, atras: true, acciones: `<button class="ic" aria-label="Actualizar" id="rec-p">${svg('recargar')}</button>` })
    + `<main class="panel"><div id="aviso-p"></div><p class="act-lista" id="act-p"><span class="punto"></span>Cargando...</p><div id="cuerpo-p">${'<div class="esq"></div>'.repeat(4)}</div></main>`;
  document.getElementById('rec-p').onclick = () => pedirActualizacion(clave, 'aviso-p', () => pantallaPanel(id));
  const nivel = perfil.ve_reservado ? 'reservado' : 'publico';
  const cache = 'tc_panel_' + clave;
  let fila = null;
  try {
    const r = await rest(`movil_paneles?panel=eq.${id}&nivel=eq.${nivel}&select=datos,actualizado,error`);
    fila = r.data?.[0] || null;
    if (fila) guardar(cache, fila);
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    fila = leer(cache)?.v || null;
  }
  if ((location.hash || '') !== `#/p/${id}`) return;
  const act = document.getElementById('act-p'), cuerpo = document.getElementById('cuerpo-p');
  if (!fila) {
    act.hidden = true;
    cuerpo.innerHTML = '<div class="vacio">Este panel todavía no tiene datos. Se llena solo cuando la PC encargada del dashboard los sube.</div>';
    return;
  }
  const a = antiguedad(fila.actualizado, new Date(), LIMITE_AMBAR[clave]);
  act.className = 'act-lista' + (a.ambar ? ' ambar' : '');
  act.innerHTML = `<span class="punto"></span>${esc(a.texto)}${a.ambar ? '. Puede no estar al día.' : ''}`;
  const d = fila.datos || {};
  const bloques = d.bloques || [];
  cuerpo.innerHTML = (d.sub ? `<p class="p-sub">${esc(d.sub)}</p>` : '')
    + (bloques.length ? bloques.map((b, i) => bloquePanel(b, i)).join('') : '<div class="vacio">Sin datos para mostrar.</div>');
  cuerpo.querySelectorAll('[data-tabla]').forEach(t => activarTabla(t, bloques[Number(t.dataset.tabla)]));
}

function bloquePanel(b, i) {
  const tit = b.titulo ? `<h3 class="p-tit">${esc(b.titulo)}</h3>` : '';
  if (b.t === 'cifras') {
    return `<section class="p-bloque">${tit}<div class="p-cifras">${b.items.map(c => `<div class="p-cifra ${c.tono ? 't-' + esc(c.tono) : ''}">
      <strong>${esc(formatoValor(c.v, c.u))}</strong><span>${esc(c.e)}</span>${c.n ? `<small>${esc(c.n)}</small>` : ''}</div>`).join('')}</div></section>`;
  }
  if (b.t === 'barras') {
    const max = Math.max(1, ...b.items.map(x => Number(x.v) || 0));
    if (!b.items.length) return '';
    return `<section class="p-bloque">${tit}<div class="p-barras">${b.items.map(x => `<div class="p-barra"><span class="p-be">${esc(x.e)}</span>
      <span class="p-bv"><i style="width:${Math.max(2, Math.round((Number(x.v) || 0) * 100 / max))}%"></i></span><b>${esc(formatoValor(x.v, b.u))}</b></div>`).join('')}</div></section>`;
  }
  if (b.t === 'notas') {
    return `<section class="p-bloque">${tit}${b.items.map(n => `<article class="p-nota ${n.tono ? 't-' + esc(n.tono) : ''}">
      ${n.cat ? `<small class="p-cat">${esc(n.cat)}</small>` : ''}<div class="p-nota-cab"><b>${esc(n.titulo)}</b>${n.valor ? `<strong>${esc(n.valor)}</strong>` : ''}</div>
      ${n.texto ? `<p>${esc(n.texto)}</p>` : ''}${n.tendencia ? `<p class="p-tend">${esc(n.tendencia)}</p>` : ''}
      ${(n.detalle || []).length ? `<dl>${n.detalle.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}</article>`).join('')}</section>`;
  }
  if (b.t === 'tabla') {
    const extra = b.total > b.filas.length ? `<p class="p-nota-pie">Se muestran ${b.filas.length.toLocaleString('es-PE')} de ${b.total.toLocaleString('es-PE')}; el detalle completo está en el dashboard.</p>` : '';
    return `<section class="p-bloque">${tit}<div data-tabla="${i}">
      ${b.filas.length > 8 ? `<input class="p-buscar" type="search" placeholder="Buscar en ${esc((b.titulo || 'la tabla').toLowerCase())}" aria-label="Buscar en la tabla">` : ''}
      <div class="p-filas"></div></div>${extra}</section>`;
  }
  return '';
}

function activarTabla(caja, b) {
  const num = new Set(b.num || []);
  const filasCaja = caja.querySelector('.p-filas'), buscar = caja.querySelector('.p-buscar');
  let visibles = b.filas, n = TABLA_PAG;
  const pintar = () => {
    if (!visibles.length) { filasCaja.innerHTML = '<div class="vacio chico">Sin resultados.</div>'; return; }
    filasCaja.innerHTML = visibles.slice(0, n).map(f => `<div class="p-fila"><b>${esc(f[0] ?? '—')}</b><div class="p-celdas">${f.slice(1).map((v, j) =>
      `<span class="${num.has(j + 1) ? 'num' : ''}"><small>${esc(b.cols[j + 1] || '')}</small>${esc(formatoValor(v))}</span>`).join('')}</div></div>`).join('')
      + (visibles.length > n ? `<button type="button" class="btn-sec p-mas">Ver ${Math.min(TABLA_PAG, visibles.length - n)} más (${(visibles.length - n).toLocaleString('es-PE')} restantes)</button>` : '');
    const mas = filasCaja.querySelector('.p-mas');
    if (mas) mas.onclick = () => { n += TABLA_PAG; pintar(); };
  };
  if (buscar) buscar.oninput = () => { visibles = filtrarTabla(b.filas, buscar.value); n = TABLA_PAG; pintar(); };
  pintar();
}

function enrutarA(h) {
  if (h === '#/buscar') return pantallaBuscarInicio();
  if (h === '#/secciones') return pantallaSecciones();
  if (h === '#/seguidas') return pantallaSeguidas();
  const b = location.hash.match(/^#\/buscar\/(.+)$/);
  if (b) return pantallaBuscar(decodeURIComponent(b[1]));
  const o = location.hash.match(/^#\/ot\/(.+)$/);
  if (o) return pantallaOT(decodeURIComponent(o[1]));
  const pn = location.hash.match(/^#\/p\/(\w+)$/);
  if (pn) return pantallaPanel(pn[1]);
  const m = location.hash.match(/^#\/s\/(\w+)(?:\/(.+))?$/);
  if (!m) return pantallaInicio();
  if (m[2]) return pantallaDetalle(m[1], decodeURIComponent(m[2]));
  return pantallaLista(m[1]);
}

async function arrancar() {
  if (!sb) return pantallaIngreso();
  const { data } = await sb.auth.getSession();
  if (!data.session) return pantallaIngreso();
  const uso = Number(localStorage.getItem('tc_uso') || Date.now());
  if (Date.now() - uso > DIAS_SIN_USO * 864e5) return salir('Por seguridad, vuelve a entrar.');
  try {
    const p = await rpc('movil_mi_perfil');
    perfil = Array.isArray(p) ? p[0] : p;
    if (!perfil) return salir('Tu cuenta no está activa. Habla con el administrador.');
    guardar('tc_perfil', perfil);
    rpc('movil_marcar_ingreso').catch(() => {});
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    const c = leer('tc_perfil');           // sin red: se sigue con lo último guardado
    if (!c) return pantallaIngreso('Sin conexión. Intenta de nuevo en un momento.');
    perfil = c.v;
  }
  enrutar();
}

window.addEventListener('hashchange', enrutar);
// Actualización sola: el navegador del celular guarda los archivos; se pide sin caché y, si hay versión nueva, se recarga una vez.
if ('serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller;
  let recargada = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !recargada) { recargada = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
arrancar();
