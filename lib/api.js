// Cliente único del backend de Mati. Solo para el servidor (páginas y acciones):
// el navegador nunca ve el token, que vive en la cookie httpOnly `mati_sesion`.

export function urlBase() {
  const base = process.env.BACKEND_INTERNAL_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
  return base.replace(/\/+$/, '');
}

// Error con el mensaje del backend. status: código HTTP; errores: { campo: mensaje } en los 400.
export class ErrorApi extends Error {
  constructor(message, status, errores) {
    super(message);
    this.name = 'ErrorApi';
    this.status = status;
    this.errores = errores || null;
  }
}

// El backend manda `message` como texto o como lista de textos.
export function mensajeDe(cuerpo, estado) {
  const m = cuerpo?.message;
  if (Array.isArray(m)) return m.join(' ');
  if (typeof m === 'string' && m) return m;
  return estado ? `El servidor respondió ${estado}.` : 'No pudimos comunicarnos con el servidor.';
}

export async function api(ruta, { token, method, body, query } = {}) {
  const url = new URL(urlBase() + (ruta.startsWith('/') ? ruta : `/${ruta}`));
  for (const [k, v] of Object.entries(query || {})) if (v) url.searchParams.set(k, v);

  let res;
  try {
    res = await fetch(url, {
      method: method || (body ? 'POST' : 'GET'),
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    });
  } catch {
    throw new ErrorApi('No pudimos comunicarnos con el servidor. Intenta de nuevo en un momento.', 0);
  }

  const texto = await res.text();
  let cuerpo = null;
  try {
    cuerpo = texto ? JSON.parse(texto) : null;
  } catch {
    cuerpo = null;
  }
  if (!res.ok) throw new ErrorApi(mensajeDe(cuerpo, res.status), res.status, cuerpo?.errores);
  return cuerpo;
}
