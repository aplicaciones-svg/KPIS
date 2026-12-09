// TC Consulta — app del celular (solo consulta). Diseño: docs/superpowers/specs/2026-12-09-app-movil-consulta-design.md
// Inicio de sesión con Supabase Auth; los datos se leen con la sesión del usuario y Supabase (RLS) decide qué ve.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';   // versión fija
import { TITULOS, antiguedad, usuarioACorreo, consultaFilas, resumen, normalizar, LIMITE_AMBAR, FILTROS, LUGARES, filtrosConsulta, etiquetaLabs } from './logica.js';

const C = window.TC_CONFIG || {};
const sb = C.anonKey ? createClient(C.url, C.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tc-consulta' } }) : null;
const $app = document.getElementById('app');
const DIAS_SIN_USO = 30;
const POR_PAGINA = 50;
let LABS = [];   // la MISMA lista del dashboard (/api/laboratorios), subida por la PC exportadora a movil_opciones
const ROLES = { superusuario: 'Superusuario', administrador: 'Administrador', coordinador: 'Coordinador', coordinador_logistica: 'Coordinador logístico',
  cx: 'CX', certificaciones: 'Certificaciones', calidad: 'Calidad', ejecutiva: 'Ejecutiva', metrologo: 'Metrólogo' };

const SVG = {
  equipos: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/><circle cx="12" cy="14" r="1.2"/>',
  seguimiento: '<path d="M3 6h18M3 12h12M3 18h7"/><circle cx="19" cy="17" r="3"/>',
  envio: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
  recalibraciones: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  atras: '<path d="M15 18l-6-6 6-6"/>', salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  recargar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', buscar: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
};
const ACENTO = { equipos: '#4f46e5', seguimiento: '#0ea5e9', envio: '#059669', recalibraciones: '#f59e0b' };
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

async function rpc(fn) {
  const r = await fetch(`${C.url}/rest/v1/rpc/${fn}`, {
    method: 'POST', body: '{}',
    headers: { apikey: C.anonKey, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', 'Content-Profile': 'anexo_v5' },
  });
  if (r.status === 401) throw new SinSesion();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function salir(motivo) {
  try { await sb.auth.signOut(); } catch { /* sin red */ }
  perfil = null;
  Object.keys(localStorage).filter(k => k.startsWith('tc_')).forEach(k => localStorage.removeItem(k));
  location.hash = '';
  pantallaIngreso(motivo);
}

// ------------------------------------------------------------------ ingreso
function pantallaIngreso(mensaje = '') {
  $app.innerHTML = `
    <form class="login" id="f" autocomplete="on">
      <img class="logo" src="icono-192.png" alt="">
      <h1>TC Consulta</h1>
      <p>Equipos, seguimiento, envíos y recalibraciones, a la mano.</p>
      <label for="u">Usuario</label>
      <input id="u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ana.perez" required>
      <label for="c">Clave</label>
      <input id="c" name="password" type="password" autocomplete="current-password" required>
      <button class="btn" id="b">Entrar</button>
      <div class="error" id="e">${esc(mensaje)}</div>
      <div class="pie">Solo consulta. Si no tienes cuenta, pídela al administrador.</div>
    </form>`;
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
  $app.innerHTML = `
    <form class="login" id="f">
      <img class="logo" src="icono-192.png" alt="">
      <h1>Crea tu clave</h1>
      <p>Es tu primer ingreso: cambia la clave temporal por una tuya (mínimo 8 caracteres).</p>
      <label for="n1">Clave nueva</label><input id="n1" type="password" autocomplete="new-password" minlength="8" required>
      <label for="n2">Repítela</label><input id="n2" type="password" autocomplete="new-password" minlength="8" required>
      <button class="btn" id="b">Guardar y entrar</button>
      <div class="error" id="e"></div>
    </form>`;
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
function encabezado({ titulo, sub = '', atras = false, acciones = '' }) {
  return `<header class="hd"><div class="hd-fila">
      ${atras ? `<button class="ic" aria-label="Atrás" onclick="history.back()">${svg('atras')}</button>` : ''}
      <h1>${esc(titulo)}${sub ? `<small>${esc(sub)}</small>` : ''}</h1>${acciones}
    </div></header>`;
}

// ------------------------------------------------------------------ inicio
// Seguimiento: el número grande son los pendientes (sin certificar), no las ~23 000 filas del año.
const ESTADO_INICIO = { seguimiento: 'pendientes' };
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

async function pantallaInicio() {
  const secciones = perfil.secciones || [];
  $app.innerHTML = encabezado({
    titulo: 'TC Consulta', sub: `${perfil.usuario} · ${ROLES[perfil.rol] || perfil.rol}`,
    acciones: `<button class="ic" aria-label="Actualizar" id="rec">${svg('recargar')}</button><button class="ic" aria-label="Salir" id="out">${svg('salir')}</button>`,
  }) + `<main><div id="aviso"></div>
      <div class="saludo"><b>${saludo()}</b><div>¿Qué quieres revisar?</div></div>
      ${selectorLugar('lugar-ini')}
      <div class="grid">${secciones.map(s => `
        <button class="card" style="--acento:${ACENTO[s]}" onclick="location.hash='#/s/${s}'">
          <div class="ico">${svg(s)}</div><h2>${esc(TITULOS[s])}</h2>
          <div class="num" id="n-${s}">—</div><div class="act" id="a-${s}"><span class="punto"></span>Cargando...</div>
        </button>`).join('')}</div></main>`;
  document.getElementById('out').onclick = async () => { if (await confirmar('¿Cerrar sesión en este celular?', 'Cerrar sesión')) salir(); };
  document.getElementById('rec').onclick = () => pantallaInicio();
  alCambiarLugar('lugar-ini', () => cargarInicio(secciones));
  await cargarInicio(secciones);
}

async function cargarInicio(secciones) {
  const lugar = lugarActual();
  const contar = (s, estado) => rest(`movil_filas?${consultaFilas({ seccion: s, filtros: filtrosConsulta(s, { lugar, estado }), cuantos: 1 })}`, { contar: true });
  secciones.forEach(s => { document.getElementById(`n-${s}`).textContent = '…'; });
  const claveCache = `tc_inicio_${lugar || 'todos'}`;
  let datos;
  try {
    const [estado, ...conteos] = await Promise.all([
      rest('movil_estado?select=seccion,actualizado'),
      ...secciones.map(s => contar(s, ESTADO_INICIO[s] || '')),
      secciones.includes('equipos') ? contar('equipos', 'Por Calibrar') : null,
    ]);
    const act = Object.fromEntries((estado.data || []).map(e => [e.seccion, e.actualizado]));
    const porCal = conteos.pop();
    datos = { act, total: Object.fromEntries(secciones.map((s, i) => [s, conteos[i].total])), porCal: porCal?.total ?? null };
    guardar(claveCache, datos);
    document.getElementById('aviso').innerHTML = '';
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
    const c = leer(claveCache);
    if (!c) { document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión. Intenta de nuevo en un momento.</div>`; return; }
    datos = c.v;
    document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión · datos de las ${hora(c.t)}</div>`;
  }
  secciones.forEach(s => {
    const n = datos.total[s];
    const extra = s === 'equipos' && datos.porCal != null ? `<small>${datos.porCal.toLocaleString('es-PE')} por calibrar</small>`
      : s === 'seguimiento' ? '<small>pendientes</small>' : '';
    document.getElementById(`n-${s}`).innerHTML = `${n == null ? '—' : n.toLocaleString('es-PE')}${extra}`;
    const a = antiguedad(datos.act[s], new Date(), LIMITE_AMBAR[s]);
    const el = document.getElementById(`a-${s}`);
    el.className = 'act' + (a.ambar ? ' ambar' : '');
    el.innerHTML = `<span class="punto"></span>${esc(a.texto)}`;
  });
}

// Laboratorios elegidos (uno o varios). Se recuerdan entre visitas; solo aplican donde hay filtro de laboratorio.
const labsSel = () => { try { return JSON.parse(localStorage.getItem('tc_labs_sel') || '[]').filter(l => LABS.includes(l)); } catch { return []; } };
const labsDeLista = (L) => ((L.seccion === 'equipos' || L.seccion === 'seguimiento') && perfil.rol !== 'metrologo' ? labsSel() : []);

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
function claseEstado(t) {
  const s = normalizar(t);
  if (/anulad|no se pudo/.test(s)) return 'bad';
  if (/^enviado|certificado$|calibrado y cert|\d+ enviados?$/.test(s)) return 'ok';
  if (/pendiente|por |pago|sin gestion/.test(s)) return 'warn';
  return '';
}

async function pantallaLista(seccion) {
  if (!(perfil.secciones || []).includes(seccion)) { location.hash = ''; return; }
  const conLab = (seccion === 'equipos' || seccion === 'seguimiento') && perfil.rol !== 'metrologo';
  const mismo = lista?.seccion === seccion;
  lista = { seccion, texto: mismo ? lista.texto : '', estado: mismo ? lista.estado : (ESTADO_INICIO[seccion] || ''), filas: [], total: 0 };
  if (conLab && !LABS.length) { try { await cargarLabs(); } catch { return salir('Tu sesión venció. Vuelve a entrar.'); } }
  const estados = FILTROS[seccion].estados;
  $app.innerHTML = encabezado({ titulo: TITULOS[seccion], atras: true, acciones: `<button class="ic" aria-label="Actualizar" id="rec">${svg('recargar')}</button>` }) + `
    <main><div class="buscar">
        <label class="campo">${svg('buscar')}<input id="q" type="search" placeholder="Buscar OT, cliente, equipo..." value="${esc(lista.texto)}" autocomplete="off"></label>
      </div>
      <div class="filtros">${selectorLugar('lugar-lista')}
        <select class="filtro" id="estado" aria-label="Estado"><option value="">Todos los estados</option>${estados.map(o => `<option value="${esc(o.id)}" ${o.id === lista.estado ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>
        ${conLab && LABS.length ? `<button type="button" class="filtro labs-btn ${labsSel().length ? 'activo' : ''}" id="lab" aria-haspopup="dialog">${esc(etiquetaLabs(labsSel()))} ▾</button>` : ''}
      </div><div id="aviso"></div><div class="act-lista" id="act-lista"></div><div class="conteo" id="conteo"></div><div id="filas"></div></main>`;
  pintarAntiguedadLista(seccion);
  let t;
  document.getElementById('q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { lista.texto = e.target.value; cargarFilas(true); }, 350); });
  document.getElementById('lab')?.addEventListener('click', () => elegirLabs(() => {
    const b = document.getElementById('lab');
    b.textContent = `${etiquetaLabs(labsSel())} ▾`;
    b.classList.toggle('activo', labsSel().length > 0);
    cargarFilas(true);
  }));
  document.getElementById('estado').addEventListener('change', (e) => { lista.estado = e.target.value; cargarFilas(true); });
  alCambiarLugar('lugar-lista', () => cargarFilas(true));
  document.getElementById('rec').onclick = () => cargarFilas(true);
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
  el.className = 'act-lista act' + (a.ambar ? ' ambar' : '');
  el.innerHTML = `<span class="punto"></span>${esc(a.texto)}${a.ambar ? ' · los datos pueden no estar al día' : ''}`;
}

async function cargarFilas(desdeCero) {
  const L = lista, cont = document.getElementById('filas');
  if (!cont) return;
  if (desdeCero) { L.filas = []; cont.innerHTML = '<div class="esq"></div>'.repeat(5); }
  const sinFiltro = !L.texto.trim() && !labsDeLista(L).length;
  const claveCache = `tc_lista_${L.seccion}_${lugarActual() || 'todos'}_${L.estado || 'todos'}`;
  try {
    const r = await rest(`movil_filas?${consultaFilas({ seccion: L.seccion, texto: L.texto, laboratorio: labsDeLista(L), filtros: filtrosConsulta(L.seccion, { lugar: lugarActual(), estado: L.estado }), desde: L.filas.length, cuantos: POR_PAGINA })}`, { contar: true });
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
      document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión · datos de las ${hora(c.t)}</div>`;
    } else {
      document.getElementById('aviso').innerHTML = `<div class="aviso">Sin conexión. Intenta de nuevo en un momento.</div>`;
      if (desdeCero) cont.innerHTML = '';
      return;
    }
  }
  pintarFilas();
}

function pintarFilas() {
  const L = lista;
  document.getElementById('conteo').innerHTML = `<span>${L.total.toLocaleString('es-PE')} resultado${L.total === 1 ? '' : 's'}</span><span>Mostrando ${L.filas.length}</span>`;
  const cont = document.getElementById('filas');
  if (!L.filas.length) {
    cont.innerHTML = `<div class="vacio">${L.texto || labsDeLista(L).length || L.estado || lugarActual() ? 'Nada coincide con los filtros elegidos.' : 'No hay nada pendiente aquí. 🎉'}</div>`;
    return;
  }
  cont.innerHTML = L.filas.map((f, i) => {
    const r = resumen(L.seccion, f.datos);
    return `<button class="fila" data-i="${i}">
      <div class="fila-top"><b>${esc(r.titulo)}</b>${r.estado ? `<span class="estado ${claseEstado(r.estado)}">${esc(r.estado)}</span>` : ''}</div>
      <div class="sub">${esc(r.sub)}</div>
      ${r.chips.length ? `<div class="chips">${r.chips.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}
    </button>`;
  }).join('') + (L.filas.length < L.total ? `<button class="mas" id="mas">Ver ${Math.min(POR_PAGINA, L.total - L.filas.length)} más</button>` : '');
  cont.querySelectorAll('.fila').forEach(b => b.onclick = () => {
    const f = L.filas[Number(b.dataset.i)];
    sessionStorage.setItem('tc_det', JSON.stringify(f));
    location.hash = `#/s/${L.seccion}/${encodeURIComponent(f.clave)}`;
  });
  const mas = document.getElementById('mas');
  if (mas) mas.onclick = () => { mas.disabled = true; mas.textContent = 'Cargando...'; cargarFilas(false); };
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
  numero_factura: 'Factura', anulado: 'Anulado', motivo_anulado: 'Motivo de anulación', fecha_acepta: 'Aceptación',
  UltimaFecha: 'Última calibración', TotalHistorico: 'Equipos (histórico)', Avance: 'Avance', breakdown: 'Por tipo', CRM_Estado: 'Gestión',
  CRM_ProximoSeguimiento: 'Próximo seguimiento', CRM_UltimoContacto: 'Último contacto', TransferidoDe: 'Transferido de',
};
const etiqueta = (k) => ETIQUETAS[k] || String(k).replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
function valor(v) {
  if (v === true) return 'Sí';
  if (v === false) return 'No';
  if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => `${etiqueta(k)}: ${valor(x)}`).join(' · ');
  return String(v);
}
const dinero = (v) => typeof v === 'number' ? `S/ ${v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : valor(v);

async function pantallaDetalle(seccion, clave) {
  if (!(perfil.secciones || []).includes(seccion)) { location.hash = ''; return; }
  let fila = null;
  try { const g = JSON.parse(sessionStorage.getItem('tc_det') || 'null'); if (g && g.clave === clave) fila = g; } catch { /* nada */ }
  $app.innerHTML = encabezado({ titulo: TITULOS[seccion], sub: 'Detalle', atras: true }) + `<main id="det"><div class="esq" style="height:280px"></div></main>`;
  let montos = null;
  try {
    const filtro = `seccion=eq.${seccion}&clave=eq.${encodeURIComponent(clave)}`;
    const [f, m] = await Promise.all([
      fila ? null : rest(`movil_filas?${filtro}&select=clave,datos`),
      perfil.rol === 'superusuario' ? rest(`movil_montos?${filtro}&select=datos`) : null,
    ]);
    if (f) fila = f.data[0];
    montos = m?.data?.[0]?.datos || null;
  } catch (err) {
    if (err instanceof SinSesion) return salir('Tu sesión venció. Vuelve a entrar.');
  }
  const cont = document.getElementById('det');
  if (!fila) { cont.innerHTML = '<div class="vacio">No se encontró este registro (pudo cambiar). Vuelve a la lista.</div>'; return; }
  const d = fila.datos || {}, r = resumen(seccion, d);
  const kv = Object.entries(d).filter(([k]) => k !== 'items').map(([k, v]) => `<div class="k">${esc(etiqueta(k))}</div><div class="v">${esc(valor(v))}</div>`).join('');
  const mkv = montos ? Object.entries(montos).filter(([k]) => k !== 'items').map(([k, v]) => `<div class="k">${esc(etiqueta(k))}</div><div class="v dinero">${esc(dinero(v))}</div>`).join('') : '';
  const items = Array.isArray(d.items) ? d.items.map((it, i) => {
    const p = montos?.items?.[i]?.precio;
    return `<div class="item"><div class="fila-top"><b>${esc(it.item_etiqueta ? `Ítem ${it.item_etiqueta} · ` : '')}${esc(it.equipo || '')}</b>
        <span class="estado ${claseEstado(it.estado)}">${esc(it.estado || '')}</span></div>
      <div class="chips">${[it.laboratorio, it.numero_certificado && `Cert. ${it.numero_certificado}`, it.fecha_calibracion && `Cal. ${it.fecha_calibracion}`,
        it.fecha_entrega && `Entregado ${it.fecha_entrega}`, it.calibrador, p != null && dinero(p)].filter(Boolean).map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div></div>`;
  }).join('') : '';
  cont.innerHTML = `<div class="det">
      <div class="det-hd"><div class="fila-top"><b>${esc(r.titulo)}</b>${r.estado ? `<span class="estado ${claseEstado(r.estado)}">${esc(r.estado)}</span>` : ''}</div><div class="sub">${esc(r.sub)}</div></div>
      <div class="kv">${kv}</div>
      ${mkv ? `<div class="sec-t">Montos</div><div class="kv">${mkv}</div>` : ''}
      ${items ? `<div class="sec-t">Ítems (${d.items.length})</div>${items}` : ''}
    </div>`;
}

// ------------------------------------------------------------------ arranque y rutas
function enrutar() {
  if (!perfil) return;
  if (perfil.debe_cambiar_clave) return pantallaCambioClave();
  localStorage.setItem('tc_uso', String(Date.now()));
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
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
arrancar();
