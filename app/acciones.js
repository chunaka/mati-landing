'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { api } from '../lib/api';
import { CUENTAS_DEMO } from '../lib/contenido';
import { COOKIE, DURACION_SESION, tokenActual, usuarioActual } from '../lib/sesion';
import { cancelarPedido, crearPedido } from '../lib/pedidos';
import { rutaInterna, validarEnvio, validarPago } from '../lib/tienda';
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

// Paga el carrito con la pasarela simulada y crea el pedido.
// El carrito llega como JSON; los precios se recalculan en lib/tienda.js.
export async function pagar(_estado, form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/tienda/pagar');

  let items = [];
  try {
    items = JSON.parse(texto(form, 'carrito'));
  } catch {
    items = [];
  }

  const envio = {
    nombre: texto(form, 'nombre'),
    telefono: texto(form, 'telefono'),
    ciudad: texto(form, 'ciudad'),
    direccion: texto(form, 'direccion'),
    notas: texto(form, 'notas')
  };
  const metodo = texto(form, 'metodo');
  const pago = {
    titular: texto(form, 'titular'),
    numero: texto(form, 'numero'),
    vencimiento: texto(form, 'vencimiento'),
    cvv: texto(form, 'cvv'),
    banco: texto(form, 'banco'),
    celularNequi: texto(form, 'celularNequi')
  };

  // Lo que se devuelve para rellenar el formulario si hay errores (sin datos de la tarjeta).
  const valores = { ...envio, metodo, titular: pago.titular, banco: pago.banco, celularNequi: pago.celularNequi };
  const errores = { ...validarEnvio(envio), ...validarPago(metodo, pago) };
  if (Object.keys(errores).length) return { errores, valores };

  const r = await crearPedido(usuario.id, { items, envio, metodo, pago });
  if (r.error) return { error: r.error, errores: {}, valores };

  redirect(`/pedidos/${r.pedido.id}`);
}

export async function cancelar(form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/pedidos');
  const id = texto(form, 'id');
  await cancelarPedido(usuario.id, id);
  redirect(`/pedidos/${encodeURIComponent(id)}`);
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
