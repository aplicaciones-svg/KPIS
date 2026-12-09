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

const _junta = (...xs) => xs.filter(x => x !== undefined && x !== null && x !== '').join(' · ');
const _dias = n => (n || n === 0) && n !== '' ? `${n} día${Number(n) === 1 ? '' : 's'}` : '';

// Qué muestra cada tarjeta de la lista: título, subtítulo, estado y etiquetas cortas.
export function resumen(seccion, d) {
  d = d || {};
  if (seccion === 'equipos') {
    return {
      titulo: d.Equipo || d.Instrumento || 'Equipo',
      sub: _junta(`OT ${d.OT}`, d.ItemEtiqueta ? `ítem ${d.ItemEtiqueta}` : '', d.Cliente),
      estado: d.Estado || '',
      chips: [d.Laboratorio, _dias(d.DiasEnCola), d.Metrologo, d.is_urgente ? 'Urgente' : '', d['Servicio Express?'] === 'Sí' ? 'Express' : ''].filter(Boolean),
    };
  }
  if (seccion === 'seguimiento') {
    return {
      titulo: d.instrumento || 'Ítem',
      sub: _junta(`OT ${d.ot}`, d.item ? `ítem ${d.item}` : '', d.empresa),
      estado: d.estado || '',
      chips: [d.laboratorio, _dias(d.dias_en_proceso), d.numero_certificado, d.metrologo].filter(Boolean),
    };
  }
  if (seccion === 'envio') {
    const items = Array.isArray(d.items) ? d.items : [];
    const pend = items.filter(i => i.estado !== 'Enviado' && !i.anulado).length;
    return {
      titulo: d.empresa || `OT ${d.ot}`,
      sub: _junta(`OT ${d.ot}`, d.proforma_numero ? `Proforma ${d.proforma_numero}` : '', d.ejecutivo),
      estado: pend ? `${pend} de ${items.length} por enviar` : `${items.length} enviado${items.length === 1 ? '' : 's'}`,
      chips: [_dias(d.dias_transcurridos), d.fecha_ingreso ? `Ingreso ${d.fecha_ingreso}` : ''].filter(Boolean),
    };
  }
  return {
    titulo: d.Empresa || 'Cliente',
    sub: _junta(d.Ejecutiva, d.UltimaFecha ? `Última ${d.UltimaFecha}` : ''),
    estado: d.CRM_Estado || 'Sin gestión',
    chips: [d.TotalHistorico ? `${d.TotalHistorico} equipos` : '', d.CRM_ProximoSeguimiento ? `Seguir ${d.CRM_ProximoSeguimiento}` : ''].filter(Boolean),
  };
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
