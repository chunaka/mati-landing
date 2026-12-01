'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { EVENTO_CARRITO, leerCarrito, unidades } from '../lib/carrito';

const ICONOS = {
  plantas: (
    <path d="M12 21v-8m0 0c0-4 3-7 8-7 0 4-3 7-8 7Zm0 0c0-3.5-2.5-6-7-6 0 3.5 2.5 6 7 6ZM7 21h10" />
  ),
  tienda: (
    <>
      <path d="M6 6h15l-1.5 9h-12z" />
      <path d="M6 6 5 3H2" />
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
    </>
  ),
  pedidos: (
    <>
      <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
      <path d="m3 8 9 5 9-5M12 13v8" />
    </>
  ),
  campana: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 21h4" />
    </>
  ),
  operacion: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  )
};

const SECCIONES = [
  { href: '/plantas', nombre: 'Mis plantas', icono: 'plantas' },
  { href: '/tienda', nombre: 'Tienda', icono: 'tienda' },
  { href: '/pedidos', nombre: 'Mis pedidos', icono: 'pedidos' },
  { href: '/notificaciones', nombre: 'Avisos', icono: 'campana' }
];

// Solo para el rol ADMIN.
const SECCION_ADMIN = { href: '/admin/pedidos', nombre: 'Operación', icono: 'operacion' };

function Icono({ id }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONOS[id]}
    </svg>
  );
}

// Menú de la app. variante: "lateral" (computador) o "pestanas" (celular).
// noLeidas: contador de la campana. admin: muestra el enlace a Operación.
export default function NavApp({ variante, noLeidas = 0, admin = false }) {
  const ruta = usePathname();
  const [enCarrito, setEnCarrito] = useState(0);

  useEffect(() => {
    const actualizar = () => setEnCarrito(unidades(leerCarrito()));
    actualizar();
    window.addEventListener(EVENTO_CARRITO, actualizar);
    window.addEventListener('storage', actualizar);
    return () => {
      window.removeEventListener(EVENTO_CARRITO, actualizar);
      window.removeEventListener('storage', actualizar);
    };
  }, []);

  return (
    <nav className={`nav-app nav-${variante}`} aria-label="Secciones de la app">
      {(admin ? [...SECCIONES, SECCION_ADMIN] : SECCIONES).map((s) => {
        const activa = ruta === s.href || ruta.startsWith(s.href + '/');
        return (
          <Link key={s.href} href={s.href} className={activa ? 'activa' : undefined} aria-current={activa ? 'page' : undefined}>
            <span className="nav-icono">
              <Icono id={s.icono} />
              {s.icono === 'tienda' && enCarrito > 0 && <span className="nav-contador">{enCarrito}</span>}
              {s.icono === 'campana' && noLeidas > 0 && (
                <span className="nav-contador" aria-label={`${noLeidas} avisos sin leer`}>
                  {noLeidas > 9 ? '9+' : noLeidas}
                </span>
              )}
            </span>
            <span>{s.nombre}</span>
          </Link>
        );
      })}
    </nav>
  );
}
