// "Mis plantas": crear, editar y eliminar las plantas de una cuenta.
// Solo se usa en el servidor. Se guardan dentro de cada usuario, en
// data/usuarios.json, con la misma cola de escritura que las cuentas.
import { randomBytes } from 'node:crypto';
import { MAX_PLANTAS, esProtegida, limpiarPlanta, validarPlanta } from './plantas.js';
import { MAX_CUIDADOS, TIPOS, armarCuidado, diaDe, sumarDias, validarCuidado } from './cuidados.js';
import { borrarEstados } from './estados.js';
import { entradaDe, modificarDatos } from './usuarios.js';

const nuevoId = () => randomBytes(6).toString('hex');

// Devuelve { planta } o { errores } o { error }.
export function crearPlanta(usuarioId, valores) {
  return modificarDatos((datos) => {
    const usuario = entradaDe(datos, usuarioId);
    usuario.materas ||= [];
    if (usuario.materas.length >= MAX_PLANTAS) {
      return { error: `Puedes tener hasta ${MAX_PLANTAS} plantas por cuenta.` };
    }
    const errores = validarPlanta(valores, usuario.materas);
    if (Object.keys(errores).length) return { errores };

    const planta = { id: nuevoId(), ...limpiarPlanta(valores), creada: new Date().toISOString(), cuidados: [] };
    // Opcional al crearla: cuándo se regó por última vez, para calcular el próximo riego.
    if (valores.ultimoRiego) {
      const riego = { tipo: 'riego', fecha: valores.ultimoRiego, nota: '' };
      if (Object.keys(validarCuidado(riego)).length) return { errores: { ultimoRiego: 'Elige una fecha de los últimos 90 días.' } };
      planta.cuidados.push(armarCuidado(riego, nuevoId()));
    }
    usuario.materas.push(planta);
    return { planta };
  });
}

export function actualizarPlanta(usuarioId, id, valores) {
  return modificarDatos((datos) => {
    const usuario = entradaDe(datos, usuarioId);
    const planta = usuario.materas.find((m) => m.id === id);
    if (!planta) return { error: 'No encontramos esa planta.' };
    if (esProtegida(planta)) return { error: 'Esta planta es de la demostración y no se puede editar.' };

    const otras = usuario.materas.filter((m) => m.id !== id);
    const errores = validarPlanta(valores, otras);
    if (Object.keys(errores).length) return { errores };

    Object.assign(planta, limpiarPlanta(valores), { actualizada: new Date().toISOString() });
    if (planta.especie !== 'otra') {
      delete planta.especiePersonal;
      delete planta.riegoCada;
    }
    return { planta };
  });
}

export function eliminarPlanta(usuarioId, id) {
  return modificarDatos((datos) => {
    const usuario = entradaDe(datos, usuarioId);
    const planta = usuario.materas.find((m) => m.id === id);
    if (!planta) return { error: 'No encontramos esa planta.' };
    if (esProtegida(planta)) return { error: 'Esta planta es de la demostración y no se puede eliminar.' };
    usuario.materas = usuario.materas.filter((m) => m.id !== id);
    borrarEstados(datos, usuarioId, id);
    return { ok: true };
  });
}

// CUIDADOS (cuentas sin matera conectada)

const plantaDe = (datos, usuarioId, plantaId) =>
  entradaDe(datos, usuarioId).materas.find((m) => m.id === plantaId) || null;

// Anota un cuidado. Devuelve { cuidado } o { errores } o { error }.
export function registrarCuidado(usuarioId, plantaId, valores) {
  return modificarDatos((datos) => {
    const planta = plantaDe(datos, usuarioId, plantaId);
    if (!planta) return { error: 'No encontramos esa planta.' };
    const errores = validarCuidado(valores);
    if (Object.keys(errores).length) return { errores };

    const cuidado = armarCuidado(valores, nuevoId());
    planta.cuidados = [cuidado, ...(planta.cuidados || [])]
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(0, MAX_CUIDADOS);
    // Hacer el cuidado quita el "posponer" de ese recordatorio.
    if (planta.pospuestos?.[cuidado.tipo]) delete planta.pospuestos[cuidado.tipo];
    // Al cambiarla de sitio, la planta queda con su nueva ubicación.
    if (cuidado.tipo === 'sitio') planta.ubicacion = cuidado.sitio;
    return { cuidado };
  });
}

export function borrarCuidado(usuarioId, plantaId, cuidadoId) {
  return modificarDatos((datos) => {
    const planta = plantaDe(datos, usuarioId, plantaId);
    if (!planta?.cuidados?.some((c) => c.id === cuidadoId)) return { error: 'No encontramos ese cuidado.' };
    planta.cuidados = planta.cuidados.filter((c) => c.id !== cuidadoId);
    return { ok: true };
  });
}

// Pospone un recordatorio (riego o abono) hasta mañana.
export function posponerRecordatorio(usuarioId, plantaId, tipo) {
  return modificarDatos((datos) => {
    const planta = plantaDe(datos, usuarioId, plantaId);
    if (!planta) return { error: 'No encontramos esa planta.' };
    if (!['riego', 'abono'].includes(tipo) || !TIPOS[tipo]) return { error: 'Ese recordatorio no existe.' };
    planta.pospuestos = { ...(planta.pospuestos || {}), [tipo]: sumarDias(diaDe(new Date()), 1) };
    return { ok: true };
  });
}
