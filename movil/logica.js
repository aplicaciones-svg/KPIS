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

export function consultaFilas({ seccion, texto = '', laboratorio = '', desde = 0, cuantos = 50 }) {
  const p = new URLSearchParams();
  p.set('select', 'clave,datos');
  p.set('seccion', `eq.${seccion}`);
  const ps = palabras(texto);
  if (ps.length) p.set('and', `(${ps.map(w => `texto.ilike.*${w}*`).join(',')})`);
  if (laboratorio) p.set('laboratorio_norm', `eq.${normalizar(laboratorio)}`);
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
