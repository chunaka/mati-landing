// Reglas de la tienda: precios, totales, validaciones del checkout y estados del pedido.
// No toca archivos ni el navegador, así se usa igual en el servidor, en los
// componentes y en las pruebas (test/tienda.test.mjs). El pago y el stock los
// decide el backend; aquí solo hay ayudas para mostrar y validar antes de enviar.
import { productos, tienda } from './contenido.js';

// Estados del pedido: son los del enum del backend. `clase` es el sufijo del
// estilo `.estado-<clase>` (app/tienda.css).
export const ESTADOS = {
  CREADO: { nombre: 'Creado', clase: 'creado', texto: 'Recibimos tu pedido y estamos confirmando el pago.' },
  CONFIRMADO: {
    nombre: 'Confirmado',
    clase: 'confirmado',
    texto: 'Recibimos tu pago. Tu Mati quedó reservada en la preventa.'
  },
  EN_DESPACHO: { nombre: 'En despacho', clase: 'despacho', texto: 'Tu pedido ya salió. Sigue la guía con la transportadora.' },
  ENTREGADO: { nombre: 'Entregado', clase: 'entregado', texto: 'Tu pedido llegó. ¡Que disfrutes tu Mati!' },
  CANCELADO: { nombre: 'Cancelado', clase: 'cancelado', texto: 'El pedido se canceló y no queda ningún cobro pendiente.' }
};

// El camino feliz de un pedido, para la línea de tiempo.
export const PASOS_PEDIDO = ['CREADO', 'CONFIRMADO', 'EN_DESPACHO', 'ENTREGADO'];

export const nombreEstado = (estado) => ESTADOS[estado]?.nombre || estado;

// Quién hizo cada cambio en el historial.
export const ACTORES = { SISTEMA: 'Mati', CLIENTE: 'El cliente', ADMIN: 'Operación' };

// Lo que puede hacer el cliente dueño del pedido (el backend vuelve a validarlo).
export function accionesCliente(pedido) {
  return {
    cancelar: pedido?.estado === 'CONFIRMADO',
    recibido: pedido?.estado === 'EN_DESPACHO'
  };
}

// Transiciones que un administrador puede pedir desde cada estado.
const TRANSICIONES_ADMIN = {
  CONFIRMADO: ['EN_DESPACHO', 'CANCELADO'],
  EN_DESPACHO: ['ENTREGADO']
};
export const transicionesAdmin = (estado) => TRANSICIONES_ADMIN[estado] || [];

// Texto del botón de cada transición del administrador.
export const ETIQUETA_TRANSICION = {
  EN_DESPACHO: 'Despachar pedido',
  ENTREGADO: 'Marcar como entregado',
  CANCELADO: 'Cancelar pedido'
};

// Nota del último paso hacia CANCELADO: el motivo (p. ej. pago rechazado).
export function motivoCancelacion(pedido) {
  const h = [...(pedido?.historial || [])].reverse().find((x) => x.hacia === 'CANCELADO');
  return h?.nota || null;
}

// Línea de tiempo REAL: cada cambio del historial y, después, en gris, los
// pasos del camino feliz que todavía no ocurren (si el pedido sigue abierto).
export function lineaDeTiempo(pedido) {
  const hechos = (pedido?.historial || []).map((h) => ({
    estado: h.hacia,
    nombre: nombreEstado(h.hacia),
    hecho: true,
    fecha: h.creadoEn,
    actor: ACTORES[h.actorRol] || h.actorRol,
    nota: h.nota || ''
  }));
  const abierto = pedido && pedido.estado !== 'CANCELADO' && pedido.estado !== 'ENTREGADO';
  const pendientes = abierto
    ? PASOS_PEDIDO.slice(PASOS_PEDIDO.indexOf(pedido.estado) + 1).map((estado) => ({
        estado,
        nombre: nombreEstado(estado),
        hecho: false
      }))
    : [];
  return [...hechos, ...pendientes];
}

// Código que ve la persona (el id interno sirve de respaldo).
export const codigoPedido = (p) => p?.codigo || p?.id;

export const METODOS_PAGO = {
  tarjeta: 'Tarjeta de crédito o débito',
  pse: 'PSE',
  nequi: 'Nequi'
};

export const formatoCOP = (n) => '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Une el catálogo del backend (precio, preventa, stock) con los textos de contenido.js.
// Un producto que el backend no lista no se vende; stock null = sin límite.
export function unirCatalogo(listaApi) {
  if (!Array.isArray(listaApi)) return [];
  return listaApi.map((a) => {
    const texto = productos.find((p) => p.id === a.id) || {};
    return {
      color: 'leaf',
      incluye: [],
      ...texto,
      id: a.id,
      nombre: a.nombre,
      precio: a.precio,
      precioPreventa: a.precioPreventa ?? null,
      stock: a.stock ?? null
    };
  });
}

export const buscarProducto = (id, catalogo = productos) => catalogo.find((p) => p.id === id);

export const precioActual = (p) => p.precioPreventa ?? p.precio;

// Deja el carrito limpio: solo productos que existen, cantidades enteras entre
// 1 y el máximo, y una línea por producto.
export function normalizarCarrito(items, catalogo = productos) {
  if (!Array.isArray(items)) return [];
  const cantidades = new Map();
  for (const item of items) {
    if (!item || !buscarProducto(item.id, catalogo)) continue;
    const n = Math.floor(Number(item.cantidad));
    if (!Number.isFinite(n) || n < 1) continue;
    cantidades.set(item.id, (cantidades.get(item.id) || 0) + n);
  }
  return [...cantidades].map(([id, cantidad]) => ({ id, cantidad: Math.min(cantidad, tienda.maxPorProducto) }));
}

// El backend recalcula todo al pagar; esto es el resumen que se ve antes.
export function calcularTotales(items, catalogo = productos) {
  const lineas = normalizarCarrito(items, catalogo).map(({ id, cantidad }) => {
    const p = buscarProducto(id, catalogo);
    const precioUnitario = precioActual(p);
    return {
      id,
      nombre: p.nombre,
      cantidad,
      precioUnitario,
      precioLista: p.precio,
      subtotal: precioUnitario * cantidad
    };
  });
  const subtotal = lineas.reduce((s, l) => s + l.subtotal, 0);
  const ahorro = lineas.reduce((s, l) => s + (l.precioLista - l.precioUnitario) * l.cantidad, 0);
  const envio = subtotal === 0 || subtotal >= tienda.envioGratisDesde ? 0 : tienda.envio;
  return { lineas, subtotal, ahorro, envio, total: subtotal + envio };
}

const soloDigitos = (s) => String(s || '').replace(/\D/g, '');

export const DEPARTAMENTOS = [
  'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá D.C.', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá',
  'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila',
  'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda',
  'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada'
];

// Cédula de ciudadanía: de 6 a 10 dígitos.
export const documentoValido = (d) => /^\d{6,10}$/.test(soloDigitos(d));

export const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c || '').trim());

export function validarEnvio(v) {
  const errores = {};
  if (String(v.nombre || '').trim().length < 3) errores.nombre = 'Escribe el nombre de quien recibe.';
  if (!correoValido(v.correo)) errores.correo = 'Revisa el correo, parece incompleto.';
  if (!documentoValido(v.documento)) errores.documento = 'La cédula son de 6 a 10 dígitos, sin puntos.';
  if (!/^3\d{9}$/.test(soloDigitos(v.celular))) errores.celular = 'Escribe un celular de 10 dígitos que empiece por 3.';
  if (!DEPARTAMENTOS.includes(v.departamento)) errores.departamento = 'Elige el departamento.';
  if (String(v.ciudad || '').trim().length < 3) errores.ciudad = 'Escribe la ciudad.';
  if (String(v.direccion || '').trim().length < 6) errores.direccion = 'Escribe la dirección completa.';
  return errores;
}

// Los errores 400 del backend vienen con claves como "comprador.celular" o
// "pago.numero". Los deja con el nombre de cada campo del formulario y separa
// los que no pertenecen a ningún campo (p. ej. "items.0.cantidad").
export function erroresDelBackend(errores) {
  const campos = {};
  const otros = [];
  for (const [clave, mensaje] of Object.entries(errores || {})) {
    const m = /^(?:comprador|pago)\.([A-Za-z]+)$/.exec(clave);
    if (m) campos[m[1]] = mensaje;
    else otros.push(mensaje);
  }
  return { campos, otros };
}

// Algoritmo de Luhn: el que usan las tarjetas reales para su dígito de control.
export function luhnValido(numero) {
  const d = soloDigitos(numero);
  if (d.length < 13 || d.length > 19) return false;
  let suma = 0;
  for (let i = 0; i < d.length; i++) {
    let x = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      x *= 2;
      if (x > 9) x -= 9;
    }
    suma += x;
  }
  return suma % 10 === 0;
}

export function marcaTarjeta(numero) {
  const d = soloDigitos(numero);
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'American Express';
  return 'Tarjeta';
}

// vencimiento en formato MM/AA. ahora se pasa para poder probarlo.
export function vencimientoValido(vencimiento, ahora = new Date()) {
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(vencimiento || '').trim());
  if (!m) return false;
  const mes = Number(m[1]);
  const anio = 2000 + Number(m[2]);
  if (mes < 1 || mes > 12) return false;
  // La tarjeta sirve hasta el último día de su mes de vencimiento.
  return new Date(anio, mes, 1) > ahora;
}

export function validarPago(metodo, v, ahora = new Date()) {
  const errores = {};
  if (!METODOS_PAGO[metodo]) {
    errores.metodo = 'Elige cómo quieres pagar.';
    return errores;
  }
  if (metodo === 'tarjeta') {
    if (String(v.titular || '').trim().length < 3) errores.titular = 'Escribe el nombre como aparece en la tarjeta.';
    if (!luhnValido(v.numero)) errores.numero = 'El número de la tarjeta no es válido.';
    if (!vencimientoValido(v.vencimiento, ahora)) errores.vencimiento = 'Usa el formato MM/AA y una fecha que no haya pasado.';
    if (!/^\d{3,4}$/.test(String(v.cvv || ''))) errores.cvv = 'El CVV son 3 o 4 dígitos.';
  }
  if (metodo === 'pse' && !tienda.bancosPse.includes(v.banco)) errores.banco = 'Elige tu banco.';
  if (metodo === 'nequi' && !/^3\d{9}$/.test(soloDigitos(v.celularNequi))) {
    errores.celularNequi = 'Escribe el celular de tu cuenta Nequi.';
  }
  return errores;
}

// Cómo pagó, según lo que guarda el backend (nunca el número completo).
export function describirPago(pedido) {
  const metodo = pedido?.metodoPago;
  if (metodo === 'tarjeta') return pedido.ultimos4 ? `Tarjeta terminada en ${pedido.ultimos4}` : 'Tarjeta';
  if (metodo === 'pse') return 'PSE';
  if (metodo === 'nequi') return 'Nequi';
  return METODOS_PAGO[metodo] || metodo || 'Sin pago registrado';
}

// Ruta interna segura para volver después de iniciar sesión, o null.
// Evita que un enlace ?siguiente=//otro-sitio.com mande al usuario fuera.
export function rutaInterna(valor) {
  const s = typeof valor === 'string' ? valor : '';
  const barraInvertida = String.fromCharCode(92);
  return s.startsWith('/') && !s.startsWith('//') && !s.includes(barraInvertida) ? s : null;
}

// Fecha en hora de Colombia, por ejemplo "28 de noviembre de 2026, 3:15 p. m.".
export const fechaLarga = (iso, conHora = false) =>
  new Date(iso).toLocaleString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(conHora ? { hour: 'numeric', minute: '2-digit' } : {}),
    timeZone: 'America/Bogota'
  });
