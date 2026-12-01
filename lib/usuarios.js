// Plantas de cada cuenta. Solo se usa en el servidor.
//
// Las cuentas, sesiones y pedidos viven en el backend (PostgreSQL). Aquí solo
// queda lo que el backend todavía no guarda: las plantas de "Mis plantas", sus
// cuidados y el estado de la matera simulada. Todo va en un archivo JSON
// (data/usuarios.json), asociado al `id` del usuario del backend.
// En Coolify la carpeta DATA_DIR debe ser un volumen persistente.
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CUENTAS_DEMO } from './contenido.js';
import { MATERA_DEMO } from './matera.js';

const carpeta = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const archivo = path.join(carpeta, 'usuarios.json');

// Cola simple para que dos escrituras seguidas no se pisen.
let cola = Promise.resolve();

// La planta de las cuentas demo que se usa en la presentación: siempre existe,
// va primera y no se puede editar ni borrar (lib/plantas.js). El backend conserva
// los ids de las cuentas demo ('demo' y 'demo-<tipo>').
function vitrinaDe(usuarioId) {
  if (usuarioId === 'demo') return MATERA_DEMO;
  return CUENTAS_DEMO.find((c) => usuarioId === `demo-${c.tipo}`)?.matera || null;
}

// Devuelve la entrada de plantas del usuario, creándola si hace falta.
export function entradaDe(datos, usuarioId) {
  let entrada = datos.usuarios.find((u) => u.id === usuarioId);
  if (!entrada) {
    entrada = { id: usuarioId, materas: [] };
    datos.usuarios.push(entrada);
  }
  entrada.materas ||= [];
  const vitrina = vitrinaDe(usuarioId);
  if (vitrina) {
    const actual = entrada.materas.find((m) => m.id === vitrina.id);
    if (actual) actual.protegida = true;
    else entrada.materas.unshift({ ...vitrina, protegida: true });
  }
  return entrada;
}

async function leer() {
  try {
    const datos = JSON.parse(await readFile(archivo, 'utf8'));
    datos.usuarios ||= [];
    return datos;
  } catch (e) {
    if (e.code === 'ENOENT') return { usuarios: [] };
    throw e;
  }
}

const existe = (ruta) => access(ruta).then(() => true, () => false);

// Solo se guardan plantas y estados: nada de contraseñas, sesiones ni pedidos
// (eso lo trae el backend; el JSON antiguo se importa con `npm run importar:json`).
async function guardar(datos) {
  const limpio = {
    usuarios: datos.usuarios.map(({ id, materas }) => ({ id, materas: materas || [] })),
    estados: datos.estados || {}
  };
  await mkdir(carpeta, { recursive: true });
  // Si el archivo aún trae datos del formato antiguo (cuentas, pedidos), se
  // respalda una vez antes de limpiarlo, para poder importarlo después (RF-9).
  const legado = path.join(carpeta, 'usuarios.legado.json');
  if ((datos.pedidos || datos.sesiones || datos.usuarios.some((u) => u.contrasena)) && !(await existe(legado))) {
    await writeFile(legado, await readFile(archivo, 'utf8').catch(() => JSON.stringify(datos)));
  }
  const temporal = `${archivo}.${process.pid}.tmp`;
  await writeFile(temporal, JSON.stringify(limpio, null, 2));
  await rename(temporal, archivo);
}

function modificar(cambio) {
  const tarea = cola.then(async () => {
    const datos = await leer();
    const resultado = await cambio(datos);
    await guardar(datos);
    return resultado;
  });
  cola = tarea.catch(() => {});
  return tarea;
}

// Plantas de una cuenta (con la planta de la demo si es una cuenta demo).
export async function plantasDe(usuarioId) {
  const datos = await leer();
  return entradaDe(datos, usuarioId).materas;
}

export { leer as leerDatos, modificar as modificarDatos };
