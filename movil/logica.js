// TC Consulta — lógica sin DOM (probada con node --test tests/movil/).

export const TITULOS = {
  equipos: 'Equipos por calibrar / certificar',
  seguimiento: 'Seguimiento general',
  envio: 'Envío de certificados',
  recalibraciones: 'Recalibraciones',
  prioridades: 'Prioridades',
  mantenimientos: 'Mantenimientos',
  programaciones: 'Programaciones de campo',
  tareas: 'Tareas de laboratorio',
  salidas: 'Control de salidas',
  facturacion: 'Facturación y cobranzas',
  solicitudes: 'Solicitudes de prioridad',
  limitaciones: 'Limitaciones de servicio',
  // Paneles de indicadores (movil_paneles): mismos nombres que el menú del dashboard.
  p_kpis: 'KPIs', p_insights: 'Insights', p_indicadores: 'Indicadores', p_produccion: 'Producción', p_ranking: 'Clasificación',
  p_eficacia: 'Eficacia de prioridades', p_pendientes_anio: 'Gráfico de pendientes', p_objetivos: 'Objetivos',
  p_crm: 'Supervisión CRM', p_proformas: 'Seguimiento de proformas', p_eficiencia: 'Eficiencia de ejecutivos',
  p_estrategia: 'Estrategia comercial', p_perdidas: 'Pérdidas', p_crecimiento: 'Crecimiento', p_radar: 'Radar de oportunidades',
  p_marketing: 'Marketing',
};

export function normalizar(t) {
  return String(t ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');
}

export function usuarioACorreo(usuario) {
  return `${String(usuario ?? '').trim().toLowerCase()}@movil.tc`;
}

// Minutos sin actualizar para marcar ámbar: 2 x frecuencia de subida + 10 (todas las listas: 60 min desde el 23/12/2026).
export const LIMITE_AMBAR = { equipos: 130, seguimiento: 130, envio: 130, recalibraciones: 130, prioridades: 130, mantenimientos: 130,
  programaciones: 130, tareas: 130, salidas: 130, facturacion: 130, solicitudes: 130, limitaciones: 130,
  // Paneles: el doble de su frecuencia de subida (movil_paneles.PANELES) más 10 min.
  p_kpis: 40, p_produccion: 40, p_ranking: 40, p_insights: 250, p_indicadores: 250, p_eficacia: 130, p_pendientes_anio: 130,
  p_crm: 130, p_proformas: 130, p_eficiencia: 130, p_objetivos: 490, p_estrategia: 490, p_perdidas: 490, p_crecimiento: 490,
  p_radar: 490, p_marketing: 490 };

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
  if (/anula|rechazad|no se pudo|estancad|vencid|sin atencion/.test(s)) return 'bad';
  if (/^enviado|certificado$|calibrado y cert|cierre total|completad|^aprobado|^programado|^contado|\d+ enviados?$/.test(s)) return 'ok';
  if (/pendiente|^por |pago|sin gestion|sin certificado|por enviar/.test(s)) return 'warn';
  return 'info';
}

// Qué muestra cada fila de la lista: título, OT/ítem, cliente, estado (con su tono) y datos cortos.
// ── Agrupado por OT (2026-12-11): equipos, prioridades y mantenimientos llegan una fila por OT y laboratorio con
// 'items' adentro (movil_exportar.agrupar_por_ot), igual que el dashboard agrupado por orden.
export const AGRUPADAS = new Set(['equipos', 'prioridades', 'mantenimientos']);
const GRUPO = {
  equipos: { eq: 'Equipo', cli: 'Cliente', lab: 'Laboratorio', est: 'Estado' },
  prioridades: { eq: 'Instrumento', cli: 'Empresa', lab: 'Laboratorio', est: 'Estado' },
  mantenimientos: { eq: 'Instrumento', cli: 'Empresa', lab: 'LaboratorioPredominante' },
};
const _p2 = n => String(n).padStart(2, '0');
function _contar(items, campo) {
  const m = new Map();
  for (const it of items) { const k = String(it[campo] || '').trim(); if (k) m.set(k, (m.get(k) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1]);
}
function _resumenGrupo(seccion, d) {
  const g = GRUPO[seccion], items = d.items;
  const eqs = _contar(items, g.eq);
  const titulo = eqs.slice(0, 2).map(([k, n]) => n > 1 ? `${k} ×${n}` : k).join(' · ') + (eqs.length > 2 ? ` · +${eqs.length - 2} más` : '');
  const ests = g.est ? _contar(items, g.est) : [];
  const estado = !g.est ? '' : (d.estados || []).length === 1 ? d.estados[0]
    : ests.map(([k, n]) => `${n} ${k.toLowerCase()}`).join(' · ');
  const n = d.n || items.length;
  return { titulo: titulo || 'Equipos', ot: d.OT, n, cliente: d[g.cli], estado,
    chips: [d[g.lab], d.Tipo, _dias(d.DiasEnCola), (d.metrologos || []).join(', '), d.is_urgente ? 'Urgente' : '',
      d['Servicio Express?'] === 'Sí' ? 'Express' : ''] };
}

// Vista de un ítem dentro de la OT agrupada (detalle).
export function itemVista(seccion, it) {
  const g = GRUPO[seccion] || {}, etq = it.ItemEtiqueta ?? it.Item;
  return { etq: etq != null && etq !== '' ? `Ítem ${etq}` : 'Ítem', titulo: it[g.eq] || '', estado: (g.est && it[g.est]) || '',
    chips: [it.Metrologo && it.Metrologo !== 'N/A' ? it.Metrologo : '', Number(it.Cantidad) > 1 ? `Cant. ${it.Cantidad}` : '',
      it.NumeroCertificado ? `Cert. ${it.NumeroCertificado}` : '', _fecha(it.FechaSolicitada) ? `Para el ${_fecha(it.FechaSolicitada)}` : '',
      it.Especificacion ? String(it.Especificacion).split(/\r?\n/)[0].slice(0, 70) : ''].filter(Boolean) };
}

// Filtros rápidos (como las tarjetas Vencidos / Vencen hoy / Prioridades del dashboard). 'vence' = 'AAAA-MM-DDTHH:MM'.
export const RAPIDOS = { equipos: ['vencidos', 'hoy', 'prioridades'], mantenimientos: ['vencidos', 'hoy'], prioridades: ['vencidos', 'hoy'] };
export const RAPIDO_TXT = { vencidos: 'Vencidos', hoy: 'Vencen hoy', prioridades: 'Prioridades' };
export function isoLocal(d) {
  return `${d.getFullYear()}-${_p2(d.getMonth() + 1)}-${_p2(d.getDate())}T${_p2(d.getHours())}:${_p2(d.getMinutes())}`;
}
export function filtrosRapido(rapido, ahora = new Date()) {
  const ya = isoLocal(ahora);
  if (rapido === 'vencidos') return [['datos->>vence', `lt.${ya}`]];
  if (rapido === 'hoy') return [['datos->>vence', `gte.${ya}`], ['datos->>vence', `lte.${ya.slice(0, 10)}T23:59`]];
  if (rapido === 'prioridades') return [['datos->>is_urgente', 'eq.true']];
  return [];
}
const _DIAS_SEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export function etiquetaVence(iso, ahora = new Date()) {
  if (!iso) return null;
  const v = new Date(iso);
  if (isNaN(v)) return null;
  if (v < ahora) {
    const min = Math.floor((ahora - v) / 60000);
    return { t: `Vencido hace ${min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`}`, tono: 'bad' };
  }
  const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dd = Math.round((dia(v) - dia(ahora)) / 86400000), hm = `${_p2(v.getHours())}:${_p2(v.getMinutes())}`;
  if (dd === 0) return { t: `Vence hoy ${hm}`, tono: 'warn' };
  if (dd === 1) return { t: `Vence mañana ${hm}`, tono: '' };
  return { t: `Vence ${_DIAS_SEM[v.getDay()]} ${_p2(v.getDate())}/${_p2(v.getMonth() + 1)}`, tono: '' };
}

export function resumen(seccion, d) {
  d = d || {};
  let r;
  if (AGRUPADAS.has(seccion) && Array.isArray(d.items)) {
    r = _resumenGrupo(seccion, d);
  } else if (seccion === 'equipos') {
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
  } else if (seccion === 'mantenimientos') {
    r = { titulo: d.Instrumento || 'Equipo', ot: d.OT, item: d.Item, cliente: d.Empresa, estado: '',
      chips: [d.LaboratorioPredominante, _dias(d.DiasEnCola), d.Origen] };
  } else if (seccion === 'programaciones') {
    const est = { programado: 'Programado', pendiente: 'Pendiente', sin_atencion: 'Sin atención' }[d.estado] || d.estado || '';
    const prog = _fecha(d.fecha_programacion);
    r = { titulo: d.empresa || `OT ${d.ot}`, ot: d.ot, item: '', cliente: d.equipos, estado: est,
      chips: [prog ? `Programado ${prog}` : '', _dias(d.dias_desde_ingreso), d.total ? `${d.total} equipos` : ''] };
  } else if (seccion === 'tareas') {
    const est = d.completada ? 'Completada' : d.anulada ? 'Anulada' : d.vencida ? 'Vencida' : 'Pendiente';
    r = { titulo: d.equipo || 'Tarea', ot: d.ot, item: d.item_proforma, cliente: d.metrologo, estado: est,
      chips: [d.laboratorio, d.fecha_compromiso ? `Compromiso ${_fecha(d.fecha_compromiso) || d.fecha_compromiso}${d.hora_compromiso ? ' ' + d.hora_compromiso : ''}` : '', d.grupo] };
  } else if (seccion === 'salidas' || seccion === 'facturacion') {
    const items = Array.isArray(d.items) ? d.items : [];
    const cat = String(d.categoria || '').replace(/\.?\s*PENDIENTE DE DOCUMENTO/i, '').toLowerCase().replace(/^./, c => c.toUpperCase());
    r = { titulo: d.empresa || `OT ${d.ot}`, ot: d.ot, item: '', cliente: d.ejecutivo,
      estado: seccion === 'facturacion' ? cat : `${items.length} ítem${items.length === 1 ? '' : 's'} sin salida`,
      chips: [d.proforma_numero ? `Proforma ${d.proforma_numero}` : '', _dias(d.dias_transcurridos), d.orden_compra ? `OC ${d.orden_compra}` : ''] };
  } else if (seccion === 'solicitudes') {
    const para = _fecha(d.FechaSolicitada);
    r = { titulo: d.Instrumento || 'Ítem', ot: d.OT, item: d.Item, cliente: d.Empresa, estado: d.EstadoSolicitud || '',
      chips: [d.Laboratorio, d.Ejecutiva, para ? `Para el ${para}` : ''] };
  } else if (seccion === 'limitaciones') {
    r = { titulo: d.instrumento || 'Equipo', ot: d.ot, item: d.item, cliente: d.limitacion, estado: 'Limitación',
      chips: [d.laboratorio, d.metrologo, d.ejecutiva] };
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
  mantenimientos: [['Ingreso', 'Fecha']],
  programaciones: [['Ingreso', 'fecha_ingreso'], ['Programación', 'fecha_programacion']],
  tareas: [['Asignada', 'fecha_asignacion'], ['Compromiso', 'fecha_compromiso']],
  salidas: [['Ingreso', 'fecha_ingreso'], ['Aceptación', 'fecha_acepta']],
  facturacion: [['Ingreso', 'fecha_ingreso'], ['Aceptación', 'fecha_acepta']],
  solicitudes: [['Registro', 'FechaRegistro'], ['Aprobación', 'FechaAprobacion'], ['Ingreso', 'FechaIngreso'], ['Resolución', 'FechaResolucion']],
  limitaciones: [['Registro', 'fecha_hora']],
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
  mantenimientos: [['Equipo', ['Especificacion', 'LaboratorioPredominante', 'DiasEnCola', 'DiasTranscurridos', 'Origen']]],
  programaciones: [['Programación', ['equipos', 'total', 'tiempo_planificacion', 'dias_desde_ingreso', 'fecha_ingreso_hora']], ['Notas', ['observacion']]],
  tareas: [['Tarea', ['grupo', 'laboratorio', 'metrologo', 'asignado_por', 'hora_compromiso', 'minutos_restantes', 'vencida', 'completada', 'anulada']],
    ['Notas', ['justificacion', 'nota', 'observacion_item']]],
  salidas: [['Orden', ['proforma_numero', 'lugar_ot', 'origen', 'dias_transcurridos']], ['Personas', ['ejecutivo']]],
  facturacion: [['Orden', ['proforma_numero', 'categoria', 'tiene_oc', 'orden_compra', 'total_items', 'lugar_ot', 'origen', 'dias_transcurridos']],
    ['Personas', ['ejecutivo']]],
  solicitudes: [['Solicitud', ['Laboratorio', 'Express', 'FechaSolicitada', 'FechaOriginal', 'SolicitadoPorRol', 'Usuario', 'AprobadoPor', 'MotivoRechazo']],
    ['Personas', ['Ejecutiva']], ['Notas', ['Observaciones']]],
  limitaciones: [['Limitación', ['limitacion', 'laboratorio', 'metrologo', 'ejecutiva']]],
  prioridades: [['Prioridad', ['OT', 'Item', 'Instrumento', 'Laboratorio', 'Estado', 'Express', 'Origen', 'FechaSolicitada']],
    ['Personas', ['Empresa', 'Ejecutiva']]],
  recalibraciones: [['Cliente', ['Empresa', 'Ejecutiva', 'TotalHistorico', 'UltimaFecha', 'Avance', 'breakdown']],
    ['Gestión', ['CRM_Estado', 'CRM_UltimoContacto', 'CRM_ProximoSeguimiento', 'TransferidoDe']]],
};
const _OCULTOS = new Set(['items', 'lugar_vista', 'FechaIngresoISO', 'estados', 'metrologos', 'n', 'vence']);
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
      { id: 'Por Calibrar', t: 'Por calibrar', p: 'datos->estados', v: 'cs.["Por Calibrar"]' },
      { id: 'Por Certificar', t: 'Por certificar', p: 'datos->estados', v: 'cs.["Por Certificar"]' },
      { id: 'anulacion', t: 'Anulación incompleta', p: 'datos->estados', v: 'cs.["Anulación Incompleta"]' },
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
  mantenimientos: { lugar: 'datos->>Lugar', estados: [] },
  programaciones: {
    lugar: null,
    estados: [
      { id: 'programado', t: 'Programadas', p: 'datos->>estado', v: 'eq.programado' },
      { id: 'pendiente', t: 'Pendientes de programar', p: 'datos->>estado', v: 'eq.pendiente' },
      { id: 'sin_atencion', t: 'Sin atención', p: 'datos->>estado', v: 'eq.sin_atencion' },
    ],
  },
  tareas: {
    lugar: null,
    estados: [
      { id: 'pendientes', t: 'Pendientes', pv: [['datos->>completada', 'eq.false'], ['datos->>anulada', 'eq.false']] },
      { id: 'vencidas', t: 'Vencidas', pv: [['datos->>vencida', 'eq.true'], ['datos->>completada', 'eq.false'], ['datos->>anulada', 'eq.false']] },
      { id: 'completadas', t: 'Completadas', p: 'datos->>completada', v: 'eq.true' },
    ],
  },
  salidas: { lugar: null, estados: [] },
  facturacion: {
    lugar: 'datos->>lugar_ot',
    estados: [
      { id: 'contado', t: 'Contado', p: 'datos->>categoria', v: 'eq.CONTADO' },
      { id: 'credito', t: 'Crédito', p: 'datos->>categoria', v: 'ilike.*CR_DITO*' }   // con o sin tilde,
    ],
  },
  solicitudes: {
    lugar: null,
    estados: [
      { id: 'pendiente', t: 'Pendientes de aprobación', p: 'datos->>EstadoSolicitud', v: 'eq.Pendiente Aprobacion' },
      { id: 'Aprobado', t: 'Aprobadas', p: 'datos->>EstadoSolicitud', v: 'eq.Aprobado' },
      { id: 'Rechazado', t: 'Rechazadas', p: 'datos->>EstadoSolicitud', v: 'eq.Rechazado' },
      { id: 'Anulado', t: 'Anuladas', p: 'datos->>EstadoSolicitud', v: 'eq.Anulado' },
    ],
  },
  limitaciones: { lugar: null, estados: [] },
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
const CAMPO_METROLOGO = { equipos: 'metrologos', seguimiento: 'metrologo' };   // equipos: lista de la OT agrupada
const CAMPO_URGENTE = { equipos: 'is_urgente' };
const ORDEN_ES_DIAS = new Set(['equipos', 'seguimiento', 'envio', 'prioridades', 'mantenimientos', 'programaciones', 'salidas', 'facturacion']);
export const TIENE_FILTRO = {
  metrologo: (s) => s in CAMPO_METROLOGO, urgente: (s) => s in CAMPO_URGENTE, atraso: (s) => ORDEN_ES_DIAS.has(s),
  periodo: (s) => AGRUPADAS.has(s),
};

// Período por fecha de ingreso (datos.ingreso = 'AAAA-MM-DD', solo en las secciones agrupadas por OT).
export const PERIODOS = [['', 'Todos los años'], ['anio', 'Este año'], ['12m', 'Últimos 12 meses'], ['previos', 'Años anteriores']];
export function filtrosPeriodo(periodo, hoy = new Date()) {
  const a = hoy.getFullYear();
  if (periodo === 'anio') return [['datos->>ingreso', `gte.${a}-01-01`]];
  if (periodo === 'previos') return [['datos->>ingreso', `lt.${a}-01-01`]];
  if (periodo === '12m') {
    const d = new Date(hoy.getFullYear() - 1, hoy.getMonth(), hoy.getDate());
    return [['datos->>ingreso', `gte.${isoLocal(d).slice(0, 10)}`]];
  }
  return [];
}

export function filtrosConsulta(seccion, { lugar = '', estado = '', ejecutiva = '', metrologo = '', urgente = false, atrasoMin = 0, periodo = '' } = {}) {
  const f = FILTROS[seccion];
  if (!f) return [];
  const out = [];
  if (f.lugar && LUGARES.includes(lugar)) out.push([f.lugar, `eq.${lugar}`]);
  else if (f.lugarSiempre) out.push([f.lugar, 'eq.Todos']);
  const e = f.estados.find(o => o.id === estado);
  if (e) out.push(...(e.pv || [[e.p, e.v]]));
  if (ejecutiva) out.push(['ejecutiva_norm', `eq.${normalizar(ejecutiva)}`]);
  if (metrologo && CAMPO_METROLOGO[seccion]) out.push(AGRUPADAS.has(seccion)
    ? [`datos->${CAMPO_METROLOGO[seccion]}`, `cs.${JSON.stringify([metrologo])}`]
    : [`datos->>${CAMPO_METROLOGO[seccion]}`, `eq.${metrologo}`]);
  if (urgente && CAMPO_URGENTE[seccion]) out.push([`datos->>${CAMPO_URGENTE[seccion]}`, 'eq.true']);
  if (atrasoMin > 0 && ORDEN_ES_DIAS.has(seccion)) out.push(['orden', `gte.${Number(atrasoMin)}`]);
  if (periodo && AGRUPADAS.has(seccion)) out.push(...filtrosPeriodo(periodo));
  return out;
}

// Días de atraso a destacar (0 = no destacar): más de LIMITE_ATRASO días.
const LIMITE_ATRASO = { equipos: 15, seguimiento: 15, envio: 10, prioridades: 3, mantenimientos: 15, programaciones: 7, salidas: 10, facturacion: 30 };
const CAMPO_DIAS = { equipos: 'DiasEnCola', seguimiento: 'dias_en_proceso', envio: 'dias_transcurridos', mantenimientos: 'DiasEnCola',
  programaciones: 'dias_desde_ingreso', salidas: 'dias_transcurridos', facturacion: 'dias_transcurridos' };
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
export const CORTO = { equipos: 'Equipos', seguimiento: 'Segui­miento', envio: 'Envío', recalibraciones: 'Recali­braciones', prioridades: 'Priori­dades',
  mantenimientos: 'Mante­nimientos', programaciones: 'Progra­maciones', tareas: 'Tareas', salidas: 'Salidas', facturacion: 'Factu­ración',
  solicitudes: 'Solici­tudes', limitaciones: 'Limita­ciones',
  p_kpis: 'KPIs', p_insights: 'Insights', p_indicadores: 'Indica­dores', p_produccion: 'Produc­ción', p_ranking: 'Clasifi­cación',
  p_eficacia: 'Eficacia', p_pendientes_anio: 'Pen­dientes', p_objetivos: 'Obje­tivos', p_crm: 'CRM', p_proformas: 'Proformas',
  p_eficiencia: 'Eficien­cia', p_estrategia: 'Estra­tegia', p_perdidas: 'Pérdidas', p_crecimiento: 'Creci­miento', p_radar: 'Radar',
  p_marketing: 'Marke­ting' };

// Áreas del menú "Secciones" (mismos nombres que el menú del dashboard).
// Mismas áreas que el menú del dashboard.
export const AREAS = [
  { t: 'Operaciones', secciones: ['equipos', 'prioridades', 'tareas', 'mantenimientos', 'programaciones', 'limitaciones'] },
  { t: 'Seguimiento', secciones: ['seguimiento'] },
  { t: 'Certificados y salidas', secciones: ['envio', 'salidas'] },
  { t: 'Comercial', secciones: ['recalibraciones', 'solicitudes'] },
  { t: 'Facturación', secciones: ['facturacion'] },
  { t: 'Indicadores', secciones: ['p_kpis', 'p_insights', 'p_indicadores', 'p_produccion', 'p_ranking', 'p_eficacia', 'p_pendientes_anio', 'p_objetivos'] },
  { t: 'Análisis comercial', secciones: ['p_crm', 'p_proformas', 'p_eficiencia', 'p_estrategia', 'p_perdidas', 'p_crecimiento', 'p_radar', 'p_marketing'] },
];

// Una opción del menú: lista (#/s/x) o panel de indicadores (#/p/x, guardado como p_x en los permisos).
export const esPanel = (clave) => String(clave).startsWith('p_');
export const enlace = (clave) => esPanel(clave) ? `#/p/${String(clave).slice(2)}` : `#/s/${clave}`;

// Tabla de un panel: filtra por texto en cualquier columna (sin tildes ni mayúsculas).
export function filtrarTabla(filas, texto) {
  const p = palabras(texto);
  if (!p.length) return filas;
  return filas.filter(f => { const t = normalizar(f.join(' ')); return p.every(x => t.includes(x)); });
}

// Número de un panel con separador de miles; los no numéricos quedan como vienen.
export function formatoValor(v, u = '') {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'number' ? v : null;
  const t = n === null ? String(v) : n.toLocaleString('es-PE', { maximumFractionDigits: 1 });
  return u === '%' ? `${t} %` : (u ? `${t} ${u}` : t);
}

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
  if ((m = h.match(/^#\/p\/(\w+)$/))) return [ini, { t: CORTO['p_' + m[1]] || m[1], h: null }];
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

// Pedido "actualizar ahora" (2026-12-11): respuesta de movil_pedir_actualizacion / movil_estado_pedido.
// La PC exportadora deja un latido cada minuto; si pasan más de 3 min sin él, se da por apagada.
export const LATIDO_MAX_MS = 3 * 60000;
export function estadoPedido(r) {
  if (!r) return { fase: 'apagada' };
  const t = x => (x ? new Date(x).getTime() : NaN);
  if (r.atendido && !(t(r.pedido) > t(r.atendido))) return { fase: 'listo' };
  const ahora = Number.isFinite(t(r.ahora)) ? t(r.ahora) : Date.now();
  if (!r.latido || ahora - t(r.latido) > LATIDO_MAX_MS) return { fase: 'apagada' };
  return { fase: 'esperando' };
}
