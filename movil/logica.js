// TC Consulta — lógica sin DOM (probada con node --test tests/movil/).

export const TITULOS = {
  equipos: 'Equipos por calibrar / certificar',
  seguimiento: 'Seguimiento general',
  envio: 'Envío de certificados',
  recalibraciones: 'Recalibraciones',
  prioridades: 'Prioridades',
};

export function normalizar(t) {
  return String(t ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');
}

export function usuarioACorreo(usuario) {
  return `${String(usuario ?? '').trim().toLowerCase()}@movil.tc`;
}

// Minutos sin actualizar para marcar ámbar: 2 x frecuencia de subida + 10 (equipos/envío/recal 15 min, seguimiento 60).
export const LIMITE_AMBAR = { equipos: 40, seguimiento: 130, envio: 40, recalibraciones: 40, prioridades: 40 };

export function antiguedad(iso, ahora = new Date(), limite = 60) {
  if (!iso) return { texto: 'Sin datos aún', ambar: true };
  const min = Math.max(0, Math.floor((ahora.getTime() - new Date(iso).getTime()) / 60000));
  const t = min < 1 ? 'instantes' : min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`;
  return { texto: `Actualizado hace ${t}`, ambar: min > limite };
}

function palabras(texto) {
  // Solo letras/números/punto/guion: nada que rompa la sintaxis de filtros de PostgREST.
  return normalizar(String(texto ?? '').replace(/[^\p{L}\p{N}.\-\s]/gu, ' ')).split(' ').filter(Boolean).slice(0, 6);
}

export function filtrar(filas, texto, campos) {
  const ps = palabras(texto);
  if (!ps.length) return filas;
  return filas.filter(f => {
    const h = normalizar(campos.map(c => f[c] ?? '').join(' '));
    return ps.every(p => h.includes(p));
  });
}

export function consultaFilas({ seccion, texto = '', laboratorio = '', filtros = [], orden = 'antiguos', desde = 0, cuantos = 50 }) {
  const p = new URLSearchParams();
  p.set('select', 'clave,datos');
  p.set('seccion', `eq.${seccion}`);
  const ps = palabras(texto);
  if (ps.length) p.set('and', `(${ps.map(w => `texto.ilike.*${w}*`).join(',')})`);
  const labs = (Array.isArray(laboratorio) ? laboratorio : [laboratorio]).map(normalizar).filter(Boolean);
  if (labs.length === 1) p.set('laboratorio_norm', `eq.${labs[0]}`);
  else if (labs.length > 1) p.set('laboratorio_norm', `in.(${labs.map(l => `"${l.replace(/"/g, '')}"`).join(',')})`);
  for (const [k, v] of filtros) p.append(k, v);
  p.set('order', orden === 'recientes' ? 'orden.asc,clave.asc' : 'orden.desc,clave.asc');   // orden = días: mayor = más antiguo
  p.set('offset', String(desde));
  p.set('limit', String(cuantos));
  return p.toString();
}

const _dias = n => (n || n === 0) && n !== '' ? `${n} día${Number(n) === 1 ? '' : 's'}` : '';

// Color del estado: ok (terminado), warn (falta algo), bad (anulado/problema), info (en gestión).
export function tonoEstado(t) {
  const s = normalizar(t);
  if (!s) return '';
  if (/anula|rechazad|no se pudo|estancad/.test(s)) return 'bad';
  if (/^enviado|certificado$|calibrado y cert|cierre total|completado|\d+ enviados?$/.test(s)) return 'ok';
  if (/pendiente|^por |pago|sin gestion|sin certificado|por enviar/.test(s)) return 'warn';
  return 'info';
}

// Qué muestra cada fila de la lista: título, OT/ítem, cliente, estado (con su tono) y datos cortos.
export function resumen(seccion, d) {
  d = d || {};
  let r;
  if (seccion === 'equipos') {
    r = { titulo: d.Equipo || d.Instrumento || 'Equipo', ot: d.OT, item: d.ItemEtiqueta, cliente: d.Cliente, estado: d.Estado || '',
      chips: [d.Laboratorio, _dias(d.DiasEnCola), d.Metrologo, d.is_urgente ? 'Urgente' : '', d['Servicio Express?'] === 'Sí' ? 'Express' : ''] };
  } else if (seccion === 'seguimiento') {
    r = { titulo: d.instrumento || 'Ítem', ot: d.ot, item: d.item, cliente: d.empresa, estado: d.estado || '',
      chips: [d.laboratorio, _dias(d.dias_en_proceso), d.numero_certificado, d.metrologo] };
  } else if (seccion === 'envio') {
    const items = Array.isArray(d.items) ? d.items : [];
    const pend = items.filter(i => i.estado !== 'Enviado' && !i.anulado).length;
    r = { titulo: d.empresa || `OT ${d.ot}`, ot: d.ot, item: '', cliente: d.ejecutivo,
      estado: pend ? `${pend} de ${items.length} por enviar` : `${items.length} enviado${items.length === 1 ? '' : 's'}`,
      chips: [d.proforma_numero ? `Proforma ${d.proforma_numero}` : '', _dias(d.dias_transcurridos)] };
  } else if (seccion === 'prioridades') {
    const para = _fecha(d.FechaSolicitada);
    r = { titulo: d.Instrumento || 'Ítem', ot: d.OT, item: d.Item, cliente: d.Empresa, estado: d.Estado || '',
      chips: [d.Laboratorio, d.Ejecutiva, d.Express === true ? 'Express' : '', para ? `Para el ${para}` : ''] };
  } else {
    r = { titulo: d.Empresa || 'Cliente', ot: '', item: '', cliente: d.Ejecutiva, estado: d.CRM_Estado || 'Sin gestión',
      chips: [d.TotalHistorico ? `${d.TotalHistorico} equipos` : '', d.UltimaFecha ? `Última ${d.UltimaFecha}` : '',
        d.CRM_ProximoSeguimiento ? `Seguir ${d.CRM_ProximoSeguimiento}` : ''] };
  }
  r.chips = r.chips.filter(Boolean);
  r.tono = tonoEstado(r.estado);
  return r;
}

// Tramos de la barra de composición del inicio (ids de FILTROS[seccion].estados).
export const DESGLOSE = {
  equipos: ['Por Calibrar', 'Por Certificar', 'anulacion'],
  seguimiento: ['pendientes', 'Certificado', 'Anulado'],
  envio: ['lab', 'sincert', 'listo', 'pago'],
  recalibraciones: ['sin', 'Pendiente', 'Contactado', 'Cierre Parcial', 'Cierre Total', 'Rechazado'],
  prioridades: ['Estancado', 'En Proceso', 'Completado'],
};

const _fecha = (v) => {
  const s = String(v || '');
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;           // misma forma en todas las secciones: dd/mm/aaaa
  const m = s.match(/\d{1,2}\/\d{1,2}\/\d{4}/);
  return m ? m[0] : null;
};
const TIEMPO = {
  equipos: [['Ingreso', 'FechaIngreso'], ['Calibración', 'FechaCalibracion'], ['Certificación', 'FechaCertificacion']],
  seguimiento: [['Ingreso', 'fecha_ingreso'], ['Calibración', 'fecha_calibracion'], ['Certificación', 'fecha_certificacion'],
    ['Salida', 'fecha_salida'], ['Pago', 'fecha_pagado']],
  envio: [['Ingreso', 'fecha_ingreso'], ['Aceptación', 'fecha_acepta']],
  recalibraciones: [],
  prioridades: [['Ingreso', 'FechaIngreso'], ['Calibración', 'FechaCalibracion'], ['Certificación', 'FechaCertificacion'],
    ['Envío', 'FechaEnvio'], ['Salida', 'FechaSalida']],
};
export function lineaTiempo(seccion, d) {
  return (TIEMPO[seccion] || []).map(([t, k]) => ({ t, fecha: _fecha((d || {})[k]) }));
}

const GRUPOS = {
  equipos: [['Equipo', ['OT', 'ItemEtiqueta', 'N_Equipo', 'Equipo', 'Laboratorio', 'Estado', 'Servicio', 'Servicio Express?', 'is_urgente', 'Acreditado', 'NumeroCertificado', 'Cantidad', 'CantCert', 'Lugar', 'DiasEnCola', 'Fecha solicitada']],
    ['Personas', ['Cliente', 'Ejecutiva', 'Metrologo', 'Certifica']], ['Notas', ['Observacion', 'AvisoLaboratorio']]],
  seguimiento: [['Ítem', ['ot', 'item', 'proforma', 'instrumento', 'laboratorio', 'estado', 'numero_certificado', 'cantidad', 'lugar_ot', 'dias_en_proceso']],
    ['Personas', ['empresa', 'ejecutiva', 'metrologo', 'certifica']], ['Comercial', ['pagado', 'numero_factura', 'anulado', 'motivo_anulado']],
    ['Notas', ['observacion_item']]],
  envio: [['Orden', ['ot', 'proforma_numero', 'lugar_ot', 'dias_transcurridos']], ['Personas', ['empresa', 'ejecutivo']]],
  prioridades: [['Prioridad', ['OT', 'Item', 'Instrumento', 'Laboratorio', 'Estado', 'Express', 'Origen', 'FechaSolicitada']],
    ['Personas', ['Empresa', 'Ejecutiva']]],
  recalibraciones: [['Cliente', ['Empresa', 'Ejecutiva', 'TotalHistorico', 'UltimaFecha', 'Avance', 'breakdown']],
    ['Gestión', ['CRM_Estado', 'CRM_UltimoContacto', 'CRM_ProximoSeguimiento', 'TransferidoDe']]],
};
const _OCULTOS = new Set(['items', 'lugar_vista', 'FechaIngresoISO']);
export function gruposDetalle(seccion, d) {
  d = d || {};
  const enTiempo = new Set((TIEMPO[seccion] || []).map(x => x[1]));
  const usados = new Set();
  const out = [];
  for (const [titulo, ks] of GRUPOS[seccion] || []) {
    const campos = ks.filter(k => k in d && !enTiempo.has(k)).map(k => (usados.add(k), [k, d[k]]));
    if (campos.length) out.push({ titulo, campos });
  }
  const resto = Object.keys(d).filter(k => !usados.has(k) && !enTiempo.has(k) && !_OCULTOS.has(k)).map(k => [k, d[k]]);
  if (resto.length) out.push({ titulo: 'Otros datos', campos: resto });
  return out;
}

// Filtros por sección (pedido 2026-12-09: lugar Campo/Laboratorio y estado). Cada opción = parámetro PostgREST p=v.
export const LUGARES = ['Laboratorio', 'Campo'];
const _cs = (estado) => `cs.[{"estado":"${estado}"}]`;
export const FILTROS = {
  equipos: {
    lugar: 'datos->>Lugar',
    estados: [
      { id: 'Por Calibrar', t: 'Por calibrar', p: 'datos->>Estado', v: 'eq.Por Calibrar' },
      { id: 'Por Certificar', t: 'Por certificar', p: 'datos->>Estado', v: 'eq.Por Certificar' },
      { id: 'anulacion', t: 'Anulación incompleta', p: 'datos->>Estado', v: 'eq.Anulación Incompleta' },
    ],
  },
  seguimiento: {
    lugar: 'datos->>lugar_ot',
    estados: [
      { id: 'pendientes', t: 'Pendientes (sin certificar)', p: 'datos->>estado', v: 'in.(Pendiente,Calibrado)' },
      { id: 'Certificado', t: 'Certificado', p: 'datos->>estado', v: 'eq.Certificado' },
      { id: 'Anulado', t: 'Anulado', p: 'datos->>estado', v: 'eq.Anulado' },
    ],
  },
  envio: {
    lugar: 'datos->>lugar_ot',
    estados: [
      { id: 'lab', t: 'Con ítems en laboratorio', p: 'datos->items', v: _cs('Pendiente Laboratorio') },
      { id: 'listo', t: 'Listos para enviar', p: 'datos->items', v: _cs('Calibrado y Certificado') },
      { id: 'sincert', t: 'Calibrados sin certificado', p: 'datos->items', v: _cs('Calibrado sin certificado') },
      { id: 'pago', t: 'Pendientes de pago', p: 'datos->items', v: _cs('Pendiente de Pago') },
    ],
  },
  prioridades: {
    lugar: null,
    estados: [
      { id: 'activas', t: 'Activas (en proceso o estancadas)', p: 'datos->>Estado', v: 'in.(En Proceso,Estancado)' },
      { id: 'Estancado', t: 'Estancadas', p: 'datos->>Estado', v: 'eq.Estancado' },
      { id: 'En Proceso', t: 'En proceso', p: 'datos->>Estado', v: 'eq.En Proceso' },
      { id: 'Completado', t: 'Completadas', p: 'datos->>Estado', v: 'eq.Completado' },
    ],
  },
  recalibraciones: {
    lugar: 'datos->>lugar_vista', lugarSiempre: true,   // se sube una vista por lugar (Todos/Laboratorio/Campo)
    estados: [
      { id: 'sin', t: 'Sin gestión', p: 'datos->>CRM_Estado', v: 'is.null' },
      { id: 'Pendiente', t: 'Pendiente', p: 'datos->>CRM_Estado', v: 'eq.Pendiente' },
      { id: 'Contactado', t: 'Contactado', p: 'datos->>CRM_Estado', v: 'eq.Contactado' },
      { id: 'Cierre Parcial', t: 'Cierre parcial', p: 'datos->>CRM_Estado', v: 'eq.Cierre Parcial' },
      { id: 'Cierre Total', t: 'Cierre total', p: 'datos->>CRM_Estado', v: 'eq.Cierre Total' },
      { id: 'Rechazado', t: 'Rechazado', p: 'datos->>CRM_Estado', v: 'eq.Rechazado' },
    ],
  },
};

// Campo del metrólogo y de "urgente" por sección; secciones cuyo 'orden' son días (para el filtro de atrasados).
const CAMPO_METROLOGO = { equipos: 'Metrologo', seguimiento: 'metrologo' };
const CAMPO_URGENTE = { equipos: 'is_urgente' };
const ORDEN_ES_DIAS = new Set(['equipos', 'seguimiento', 'envio', 'prioridades']);
export const TIENE_FILTRO = {
  metrologo: (s) => s in CAMPO_METROLOGO, urgente: (s) => s in CAMPO_URGENTE, atraso: (s) => ORDEN_ES_DIAS.has(s),
};

export function filtrosConsulta(seccion, { lugar = '', estado = '', ejecutiva = '', metrologo = '', urgente = false, atrasoMin = 0 } = {}) {
  const f = FILTROS[seccion];
  if (!f) return [];
  const out = [];
  if (f.lugar && LUGARES.includes(lugar)) out.push([f.lugar, `eq.${lugar}`]);
  else if (f.lugarSiempre) out.push([f.lugar, 'eq.Todos']);
  const e = f.estados.find(o => o.id === estado);
  if (e) out.push([e.p, e.v]);
  if (ejecutiva) out.push(['ejecutiva_norm', `eq.${normalizar(ejecutiva)}`]);
  if (metrologo && CAMPO_METROLOGO[seccion]) out.push([`datos->>${CAMPO_METROLOGO[seccion]}`, `eq.${metrologo}`]);
  if (urgente && CAMPO_URGENTE[seccion]) out.push([`datos->>${CAMPO_URGENTE[seccion]}`, 'eq.true']);
  if (atrasoMin > 0 && ORDEN_ES_DIAS.has(seccion)) out.push(['orden', `gte.${Number(atrasoMin)}`]);
  return out;
}

// Días de atraso a destacar (0 = no destacar): más de LIMITE_ATRASO días.
const LIMITE_ATRASO = { equipos: 15, seguimiento: 15, envio: 10, prioridades: 3 };
const CAMPO_DIAS = { equipos: 'DiasEnCola', seguimiento: 'dias_en_proceso', envio: 'dias_transcurridos' };
export function atraso(seccion, d) {
  const n = Number((d || {})[CAMPO_DIAS[seccion]]);
  return LIMITE_ATRASO[seccion] && Number.isFinite(n) && n > LIMITE_ATRASO[seccion] ? n : 0;
}

// Búsqueda en todas las secciones permitidas a la vez.
export function consultaGlobal({ texto, secciones, cuantos = 60 }) {
  const ps = palabras(texto);
  if (!ps.length) return null;
  const p = new URLSearchParams();
  p.set('select', 'seccion,clave,datos');
  p.set('seccion', `in.(${secciones.join(',')})`);
  p.set('and', `(${ps.map(w => `texto.ilike.*${w}*`).join(',')})`);
  p.set('order', 'seccion.asc,orden.desc');
  p.set('limit', String(cuantos));
  return p.toString();
}

// Todo lo de una OT exacta, en todas las secciones (equipos/prioridades usan 'OT'; seguimiento/envío 'ot').
export const CAMPO_OT = ['OT', 'ot'];
export const limpiarOT = (ot) => String(ot ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
export function consultaOT(ot, secciones) {
  const o = limpiarOT(ot);
  const p = new URLSearchParams();
  p.set('select', 'seccion,clave,datos');
  p.set('seccion', `in.(${secciones.join(',')})`);
  p.set('or', `(${CAMPO_OT.map(c => `datos->>${c}.eq.${o}`).join(',')})`);
  p.set('order', 'seccion.asc,clave.asc');
  p.set('limit', '300');
  return p.toString();
}

// Indicadores del día (seguimiento trae las fechas en formato AAAA-MM-DD).
export function consultaHoy(campo, hoy = new Date()) {
  const iso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const p = new URLSearchParams();
  p.set('select', 'clave');
  p.set('seccion', 'eq.seguimiento');
  p.set(`datos->>${campo}`, `eq.${iso}`);
  p.set('limit', '1');
  return p.toString();
}

// Texto para compartir por WhatsApp: qué es, en qué va y sus fechas.
export function textoCompartir(seccion, d) {
  const r = resumen(seccion, d);
  const cab = [r.ot ? `OT ${r.ot}` : '', r.item ? `ítem ${r.item}` : ''].filter(Boolean).join(', ');
  const lineas = [`${cab ? cab + ': ' : ''}${r.titulo}`];
  if (r.cliente) lineas.push(r.cliente);
  if (r.estado) lineas.push(`Estado: ${r.estado}`);
  for (const x of lineaTiempo(seccion, d)) lineas.push(`${x.t}: ${x.fecha || 'pendiente'}`);
  return lineas.join('\n');
}

export function etiquetaLabs(sel) {
  if (!sel || !sel.length) return 'Todos los labs';
  return sel.length === 1 ? sel[0] : `${sel[0]} +${sel.length - 1}`;
}

// ---------------------------------------------------------------- navegación
export const CORTO = { equipos: 'Equipos', seguimiento: 'Seguimiento', envio: 'Envío', recalibraciones: 'Recalibraciones', prioridades: 'Prioridades' };

// Áreas del menú "Secciones" (mismos nombres que el menú del dashboard).
export const AREAS = [
  { t: 'Operaciones', secciones: ['equipos', 'prioridades', 'seguimiento'] },
  { t: 'Certificados', secciones: ['envio'] },
  { t: 'Comercial', secciones: ['recalibraciones'] },
];

// Ruta visible (migas de pan): cada nivel anterior se puede tocar para saltar directo.
export function migas(hash, extra = {}) {
  const h = String(hash || '');
  const ini = { t: 'Inicio', h: '#/' };
  let m;
  if ((m = h.match(/^#\/s\/(\w+)\/(.+)$/))) {
    return [ini, { t: CORTO[m[1]] || m[1], h: `#/s/${m[1]}` }, { t: extra.ot ? `OT ${extra.ot}` : 'Detalle', h: null }];
  }
  if ((m = h.match(/^#\/s\/(\w+)$/))) return [ini, { t: CORTO[m[1]] || m[1], h: null }];
  if ((m = h.match(/^#\/ot\/(.+)$/))) return [ini, { t: `OT ${decodeURIComponent(m[1])}`, h: null }];
  if ((m = h.match(/^#\/buscar\/(.+)$/))) return [ini, { t: 'Buscar', h: '#/buscar' }, { t: `“${decodeURIComponent(m[1])}”`, h: null }];
  if (h === '#/buscar') return [ini, { t: 'Buscar', h: null }];
  if (h === '#/secciones') return [ini, { t: 'Secciones', h: null }];
  if (h === '#/seguidas') return [ini, { t: 'Seguidas', h: null }];
  return [];
}

export function recordarBusqueda(lista, q) {
  const v = String(q || '').trim();
  if (!v) return lista;
  return [v, ...(lista || []).filter(x => x.toLowerCase() !== v.toLowerCase())].slice(0, 8);
}

// ---------------------------------------------------------------- movimientos (inicio, estilo "movimientos" de una billetera)
const _iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const EVENTOS = [['fecha_salida', 'Salió'], ['fecha_certificacion', 'Certificado'], ['fecha_calibracion', 'Calibrado'], ['fecha_ingreso', 'Ingresó']];

export function consultaMovimientos(hoy = new Date()) {
  const dias = [_iso(hoy), _iso(new Date(hoy.getTime() - 864e5))].join(',');
  const p = new URLSearchParams();
  p.set('select', 'clave,datos');
  p.set('seccion', 'eq.seguimiento');
  p.set('or', `(${EVENTOS.slice().reverse().map(([c]) => `datos->>${c}.in.(${dias})`).join(',')})`);
  p.set('limit', '60');
  return p.toString();
}

// [{t: 'Hoy'|'Ayer', eventos: [{tipo, ot, item, titulo, cliente, clave}]}]; dentro del día, lo más avanzado primero.
export function eventosDia(filas, hoy = new Date()) {
  const dias = [[_iso(hoy), 'Hoy'], [_iso(new Date(hoy.getTime() - 864e5)), 'Ayer']];
  return dias.map(([iso, t]) => ({
    t,
    eventos: EVENTOS.flatMap(([campo, tipo]) => (filas || [])
      .filter(f => String(f.datos?.[campo] || '').slice(0, 10) === iso)
      .map(f => ({ tipo, ot: f.datos.ot, item: f.datos.item, titulo: f.datos.instrumento, cliente: f.datos.empresa, clave: f.clave }))),
  })).filter(g => g.eventos.length);
}
