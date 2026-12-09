// TC Consulta — lógica sin DOM (probada con node --test tests/movil/).

export const TITULOS = {
  equipos: 'Equipos por calibrar / certificar',
  seguimiento: 'Seguimiento general',
  envio: 'Envío de certificados',
  recalibraciones: 'Recalibraciones',
};

export function normalizar(t) {
  return String(t ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');
}

export function usuarioACorreo(usuario) {
  return `${String(usuario ?? '').trim().toLowerCase()}@movil.tc`;
}

// Minutos sin actualizar para marcar ámbar: 2 x frecuencia de subida + 10 (equipos/envío/recal 15 min, seguimiento 60).
export const LIMITE_AMBAR = { equipos: 40, seguimiento: 130, envio: 40, recalibraciones: 40 };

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

export function consultaFilas({ seccion, texto = '', laboratorio = '', filtros = [], desde = 0, cuantos = 50 }) {
  const p = new URLSearchParams();
  p.set('select', 'clave,datos');
  p.set('seccion', `eq.${seccion}`);
  const ps = palabras(texto);
  if (ps.length) p.set('and', `(${ps.map(w => `texto.ilike.*${w}*`).join(',')})`);
  const labs = (Array.isArray(laboratorio) ? laboratorio : [laboratorio]).map(normalizar).filter(Boolean);
  if (labs.length === 1) p.set('laboratorio_norm', `eq.${labs[0]}`);
  else if (labs.length > 1) p.set('laboratorio_norm', `in.(${labs.map(l => `"${l.replace(/"/g, '')}"`).join(',')})`);
  for (const [k, v] of filtros) p.append(k, v);
  p.set('order', 'orden.desc,clave.asc');
  p.set('offset', String(desde));
  p.set('limit', String(cuantos));
  return p.toString();
}

const _dias = n => (n || n === 0) && n !== '' ? `${n} día${Number(n) === 1 ? '' : 's'}` : '';

// Color del estado: ok (terminado), warn (falta algo), bad (anulado/problema), info (en gestión).
export function tonoEstado(t) {
  const s = normalizar(t);
  if (!s) return '';
  if (/anula|rechazad|no se pudo/.test(s)) return 'bad';
  if (/^enviado|certificado$|calibrado y cert|cierre total|\d+ enviados?$/.test(s)) return 'ok';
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
  recalibraciones: [['Cliente', ['Empresa', 'Ejecutiva', 'TotalHistorico', 'UltimaFecha', 'Avance', 'breakdown']],
    ['Gestión', ['CRM_Estado', 'CRM_UltimoContacto', 'CRM_ProximoSeguimiento', 'TransferidoDe']]],
};
const _OCULTOS = new Set(['items', 'lugar_vista']);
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

export function filtrosConsulta(seccion, { lugar = '', estado = '' } = {}) {
  const f = FILTROS[seccion];
  if (!f) return [];
  const out = [];
  if (LUGARES.includes(lugar)) out.push([f.lugar, `eq.${lugar}`]);
  else if (f.lugarSiempre) out.push([f.lugar, 'eq.Todos']);
  const e = f.estados.find(o => o.id === estado);
  if (e) out.push([e.p, e.v]);
  return out;
}

export function etiquetaLabs(sel) {
  if (!sel || !sel.length) return 'Todos los labs';
  return sel.length === 1 ? sel[0] : `${sel[0]} +${sel.length - 1}`;
}
