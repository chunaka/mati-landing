'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { api } from '../lib/api';
import { CUENTAS_DEMO } from '../lib/contenido';
import { COOKIE, DURACION_SESION, tokenActual, usuarioActual } from '../lib/sesion';
import { codigoPedido, erroresDelBackend, normalizarCarrito, rutaInterna, validarEnvio, validarPago } from '../lib/tienda';
import {
  actualizarPlanta,
  borrarCuidado,
  crearPlanta,
  eliminarPlanta,
  posponerRecordatorio,
  registrarCuidado
} from '../lib/materas';
import { diaDe } from '../lib/cuidados';
import { guardarEstado } from '../lib/estados';

const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

const destinoSeguro = (valor, otro = '/plantas') => rutaInterna(String(valor || '')) || otro;

// El JWT del backend va en una cookie httpOnly: el navegador nunca lo lee.
async function abrirSesion(token) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DURACION_SESION
  });
}

export async function registrar(_estado, form) {
  const valores = {
    nombre: String(form.get('nombre') || ''),
    correo: String(form.get('correo') || ''),
    contrasena: String(form.get('contrasena') || '')
  };
  const errores = {};
  if (valores.nombre.trim().length < 2) errores.nombre = 'Escribe tu nombre.';
  if (!correoValido(valores.correo.trim())) errores.correo = 'Revisa el correo, parece incompleto.';
  if (valores.contrasena.length < 8) errores.contrasena = 'Debe tener mínimo 8 caracteres.';
  if (!form.get('terminos')) errores.terminos = 'Necesitamos que aceptes para crear la cuenta.';

  const { contrasena, ...visibles } = valores;
  if (Object.keys(errores).length) return { errores, valores: visibles };

  let sesion;
  try {
    sesion = await api('/auth/registro', { method: 'POST', body: valores });
  } catch (e) {
    // 409: el correo ya existe. Un 400 con `errores` trae el mensaje de cada campo.
    return { errores: e.status === 409 || !e.errores ? { correo: e.message } : e.errores, valores: visibles };
  }

  await abrirSesion(sesion.token);
  redirect(destinoSeguro(form.get('siguiente')));
}

export async function ingresar(_estado, form) {
  const correo = String(form.get('correo') || '');
  const contrasena = String(form.get('contrasena') || '');
  if (!correo.trim() || !contrasena) {
    return { error: 'Escribe tu correo y tu contraseña.', valores: { correo } };
  }

  let sesion;
  try {
    sesion = await api('/auth/login', { method: 'POST', body: { correo, contrasena } });
  } catch (e) {
    return { error: e.message, valores: { correo } };
  }

  await abrirSesion(sesion.token);
  redirect(destinoSeguro(form.get('siguiente')));
}

export async function salir() {
  (await cookies()).delete(COOKIE);
  redirect('/');
}

// Entra con un clic a una cuenta demo (por perfil de consumidor, o la pública
// 'visitante' si no se indica). El tipo 'admin' entra al panel de operación.
export async function entrarDemo(formOtipo) {
  let tipo;
  let siguiente;
  if (typeof formOtipo === 'string') {
    tipo = formOtipo;
  } else if (formOtipo?.get) {
    tipo = formOtipo.get('tipo');
    siguiente = formOtipo.get('siguiente');
  }
  const permitidos = ['viajero', 'familia', 'botanica', 'negocio', 'visitante', 'admin'];
  tipo = permitidos.includes(tipo) ? tipo : 'viajero';

  let sesion;
  try {
    sesion = await api(`/auth/demo/${tipo}`, { method: 'POST' });
  } catch (e) {
    redirect(`/ingresar?error=${encodeURIComponent(e.message)}`);
  }
  await abrirSesion(sesion.token);

  if (tipo === 'admin') redirect(destinoSeguro(siguiente, '/admin/pedidos'));
  // Sin destino, va directo a la planta de ese perfil, que es la que se muestra en la presentación.
  const cuenta = CUENTAS_DEMO.find((c) => c.tipo === tipo);
  redirect(destinoSeguro(siguiente, cuenta ? `/plantas/${cuenta.matera.id}` : '/plantas'));
}

// MIS PLANTAS

// Crea una planta, o la edita si el formulario trae su id.
export async function guardarPlanta(_estado, form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/plantas');

  const id = String(form.get('id') || '');
  const valores = {
    nombre: String(form.get('nombre') || ''),
    especie: String(form.get('especie') || ''),
    ubicacion: String(form.get('ubicacion') || ''),
    codigo: String(form.get('codigo') || ''),
    especiePersonal: String(form.get('especiePersonal') || ''),
    riegoCada: String(form.get('riegoCada') || ''),
    ultimoRiego: id ? '' : String(form.get('ultimoRiego') || '')
  };
  const r = id ? await actualizarPlanta(usuario.id, id, valores) : await crearPlanta(usuario.id, valores);
  if (r.errores) return { errores: r.errores, valores };
  if (r.error) return { error: r.error, errores: {}, valores };

  redirect(`/plantas/${r.planta.id}`);
}

// La pantalla de la matera llama a esta acción con cada cambio: el estado
// completo de la simulación y las acciones que hizo la persona.
// Devuelve { actividad, guardado } o { error }.
export async function sincronizarPlanta(plantaId, texto, eventos = []) {
  const token = await tokenActual();
  const usuario = await usuarioActual();
  if (!usuario) return { error: 'Tu sesión terminó. Vuelve a entrar para guardar los cambios.' };
  return guardarEstado(usuario, token, String(plantaId), texto, Array.isArray(eventos) ? eventos : []);
}

export async function borrarPlanta(form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/plantas');
  await eliminarPlanta(usuario.id, String(form.get('id') || ''));
  redirect('/plantas');
}

// TIENDA

const texto = (form, campo) => String(form.get(campo) || '');

const soloDigitos = (s) => String(s || '').replace(/\D/g, '');

// Llama al backend con la sesión. Si el token ya no sirve (401), manda a ingresar.
async function conSesion(ruta, opciones, siguiente) {
  const token = await tokenActual();
  if (!token) redirect(`/ingresar?siguiente=${encodeURIComponent(siguiente)}`);
  try {
    return await api(ruta, { ...opciones, token });
  } catch (e) {
    if (e.status === 401) redirect(`/ingresar?siguiente=${encodeURIComponent(siguiente)}`);
    throw e;
  }
}

// Paga el carrito: crea el pedido en el backend, que valida, descuenta el stock,
// cobra con la pasarela simulada y devuelve el pedido ya CONFIRMADO o CANCELADO.
// El carrito llega como JSON; los precios los pone el backend.
export async function pagar(_estado, form) {
  if (!(await usuarioActual())) redirect('/ingresar?siguiente=/tienda/pagar');

  let carrito = [];
  try {
    carrito = normalizarCarrito(JSON.parse(texto(form, 'carrito')));
  } catch {
    carrito = [];
  }

  const comprador = {
    nombre: texto(form, 'nombre').trim(),
    documento: soloDigitos(texto(form, 'documento')),
    correo: texto(form, 'correo').trim(),
    celular: soloDigitos(texto(form, 'celular')),
    departamento: texto(form, 'departamento'),
    ciudad: texto(form, 'ciudad').trim(),
    direccion: texto(form, 'direccion').trim()
  };
  const notas = texto(form, 'notas').trim().slice(0, 200);
  if (notas) comprador.notas = notas;

  const metodo = texto(form, 'metodo');
  const datosPago = {
    titular: texto(form, 'titular'),
    numero: texto(form, 'numero'),
    vencimiento: texto(form, 'vencimiento'),
    cvv: texto(form, 'cvv'),
    banco: texto(form, 'banco'),
    celularNequi: texto(form, 'celularNequi')
  };

  // Lo que se devuelve para rellenar el formulario si hay errores (sin datos de la tarjeta).
  const valores = {
    ...comprador,
    notas,
    metodo,
    titular: datosPago.titular,
    banco: datosPago.banco,
    celularNequi: datosPago.celularNequi
  };

  // Las validaciones del cliente son una ayuda: la última palabra la tiene el backend.
  const errores = { ...validarEnvio(comprador), ...validarPago(metodo, datosPago) };
  if (!carrito.length) return { error: 'Tu carrito está vacío.', errores: {}, valores };
  if (Object.keys(errores).length) return { errores, valores };

  const pago =
    metodo === 'tarjeta'
      ? {
          metodo,
          titular: datosPago.titular.trim(),
          numero: soloDigitos(datosPago.numero),
          vencimiento: datosPago.vencimiento.trim(),
          cvv: datosPago.cvv
        }
      : metodo === 'pse'
        ? { metodo, banco: datosPago.banco }
        : { metodo, celularNequi: soloDigitos(datosPago.celularNequi) };

  let pedido;
  try {
    pedido = await conSesion(
      '/pedidos',
      { method: 'POST', body: { items: carrito.map((i) => ({ productoId: i.id, cantidad: i.cantidad })), comprador, pago } },
      '/tienda/pagar'
    );
  } catch (e) {
    // 400: errores por campo. 409: sin cupo. Otros: mensaje general.
    const { campos, otros } = erroresDelBackend(e.errores);
    const general = e.status === 400 && Object.keys(campos).length ? otros.join(' ') || '' : e.message;
    return { error: general, errores: campos, valores };
  }

  // Pago rechazado: el pedido queda CANCELADO y el carrito se conserva para reintentar.
  redirect(`/pedidos/${encodeURIComponent(codigoPedido(pedido))}?compra=${pedido.estado === 'CONFIRMADO' ? 'ok' : 'rechazada'}`);
}

// Acciones del cliente sobre su pedido: cancelar (desde CONFIRMADO) y confirmar que lo recibió.
async function accionSobrePedido(form, accion) {
  const id = texto(form, 'id');
  const destino = `/pedidos/${encodeURIComponent(id)}`;
  try {
    await conSesion(`/pedidos/${encodeURIComponent(id)}/${accion}`, { method: 'POST' }, destino);
  } catch (e) {
    // 409: el estado ya cambió (p. ej. lo despacharon mientras tanto). Se vuelve al detalle con el aviso.
    redirect(`${destino}?aviso=${encodeURIComponent(e.message)}`);
  }
  redirect(destino);
}

export async function cancelar(form) {
  return accionSobrePedido(form, 'cancelar');
}
export async function confirmarRecibido(form) {
  return accionSobrePedido(form, 'recibido');
}

// OPERACIÓN (solo ADMIN: el backend lo vuelve a validar)

// Cambia el estado de un pedido. EN_DESPACHO pide transportadora y guía.
export async function cambiarEstado(form) {
  const id = texto(form, 'id');
  const hacia = texto(form, 'hacia');
  const destino = `/admin/pedidos/${encodeURIComponent(id)}`;
  const cuerpo = { hacia };
  const nota = texto(form, 'nota').trim();
  if (nota) cuerpo.nota = nota;
  if (hacia === 'EN_DESPACHO') {
    cuerpo.transportadora = texto(form, 'transportadora').trim();
    cuerpo.guia = texto(form, 'guia').trim();
    if (!cuerpo.transportadora || !cuerpo.guia) {
      redirect(`${destino}?aviso=${encodeURIComponent('Para despachar escribe la transportadora y el número de guía.')}`);
    }
  }
  try {
    await conSesion(`/admin/pedidos/${encodeURIComponent(id)}/estado`, { method: 'POST', body: cuerpo }, destino);
  } catch (e) {
    redirect(`${destino}?aviso=${encodeURIComponent(e.message)}`);
  }
  revalidatePath('/admin/pedidos');
  redirect(`${destino}?ok=1`);
}

// NOTIFICACIONES

// Marca una notificación como leída (o todas, con marcarLeidas).
export async function marcarLeida(form) {
  await conSesion(`/notificaciones/${encodeURIComponent(texto(form, 'id'))}/leida`, { method: 'POST' }, '/notificaciones');
  revalidatePath('/', 'layout');
}

export async function marcarLeidas() {
  await conSesion('/notificaciones/leidas', { method: 'POST' }, '/notificaciones');
  revalidatePath('/', 'layout');
}

// CUIDADOS: lo que el usuario le hace a su planta, con la fecha real.

async function usuarioOIngresar(plantaId) {
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/plantas/${encodeURIComponent(plantaId)}`);
  return usuario;
}

// Formulario "Anotar un cuidado". Devuelve { ok } o { errores, valores }.
export async function anotarCuidado(_estado, form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  const valores = {
    tipo: texto(form, 'tipo'),
    fecha: texto(form, 'fecha'),
    nota: texto(form, 'nota'),
    sitio: texto(form, 'sitio')
  };
  const r = await registrarCuidado(usuario.id, plantaId, valores);
  if (r.errores) return { errores: r.errores, valores };
  if (r.error) return { error: r.error, errores: {}, valores };
  revalidatePath(`/plantas/${plantaId}`);
  return { ok: true, anotado: r.cuidado.id, errores: {}, valores: { tipo: valores.tipo } };
}

// Botón de una alerta ("Ya la regué", "Ya le puse abono"): anota el cuidado de hoy.
export async function cuidadoDeHoy(form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  await registrarCuidado(usuario.id, plantaId, { tipo: texto(form, 'tipo'), fecha: diaDe(new Date()), nota: '' });
  revalidatePath(`/plantas/${plantaId}`);
}

export async function quitarCuidado(form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  await borrarCuidado(usuario.id, plantaId, texto(form, 'cuidado'));
  revalidatePath(`/plantas/${plantaId}`);
}

export async function posponer(form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  await posponerRecordatorio(usuario.id, plantaId, texto(form, 'tipo'));
  revalidatePath(`/plantas/${plantaId}`);
}
