// Sesión: la cookie httpOnly `mati_sesion` guarda el JWT del backend.
// Solo se usa en el servidor.
import { cache } from 'react';
import { cookies } from 'next/headers';
import { forbidden, redirect } from 'next/navigation';
import { api } from './api.js';

export const COOKIE = 'mati_sesion';
export const DURACION_SESION = 60 * 60 * 24 * 7; // segundos; el JWT del backend manda

export async function tokenActual() {
  return (await cookies()).get(COOKIE)?.value || null;
}

// Perfil del backend, una vez por petición. Si el token no sirve, no hay sesión.
const perfil = cache(async (token) => {
  try {
    const u = await api('/auth/perfil', { token });
    // `demo` y `tipo` son los nombres que usan las pantallas de plantas.
    return { ...u, demo: !!u.esDemo, tipo: u.tipoDemo };
  } catch {
    return null;
  }
});

export async function usuarioActual() {
  const token = await tokenActual();
  return token ? perfil(token) : null;
}

export const esAdmin = (usuario) => usuario?.rol === 'ADMIN';

// Para las páginas que piden sesión: sin ella, manda a ingresar y vuelve a `siguiente`.
export async function exigirSesion(siguiente = '/plantas') {
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=${encodeURIComponent(siguiente)}`);
  return usuario;
}

// Solo ADMIN. Un cliente ve el 403 de la app (app/forbidden.js).
export async function exigirAdmin(siguiente = '/admin/pedidos') {
  const usuario = await exigirSesion(siguiente);
  if (!esAdmin(usuario)) forbidden();
  return usuario;
}
