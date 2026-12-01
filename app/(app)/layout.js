import Link from 'next/link';
import Header from '../../components/Header';
import NavApp from '../../components/NavApp';
import { api } from '../../lib/api';
import { esAdmin, tokenActual, usuarioActual } from '../../lib/sesion';
import { salir } from '../acciones';

// Diseño de la app web (Mis plantas, Tienda, Mis pedidos).
// Con sesión: menú lateral en computador y pestañas abajo en celular.
// Sin sesión (alguien mirando la tienda): el header de la landing.
export default async function LayoutApp({ children }) {
  const usuario = await usuarioActual();

  if (!usuario) {
    return (
      <>
        <Header />
        {children}
      </>
    );
  }

  // El contador de la campana. Si el backend no responde, la app sigue sin él.
  let noLeidas = 0;
  try {
    noLeidas = (await api('/notificaciones', { token: await tokenActual() })).noLeidas || 0;
  } catch {
    noLeidas = 0;
  }
  const admin = esAdmin(usuario);

  const iniciales = usuario.nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="shell">
      <aside className="shell-lateral">
        <Link href="/plantas" className="site-logo" aria-label="Mati - Mis plantas">
          <span className="logo-emoji">🌱</span>
          <span className="logo-text">Mati</span>
          <span className="logo-badge">APP</span>
        </Link>

        <NavApp variante="lateral" noLeidas={noLeidas} admin={admin} />

        <div className="shell-usuario">
          <span className="shell-avatar" aria-hidden="true">
            {iniciales}
          </span>
          <div>
            <b>{usuario.nombre}</b>
            <span>{admin ? 'Administrador' : usuario.demo ? 'Cuenta demo' : usuario.correo}</span>
          </div>
        </div>
        <Link href="/" className="shell-enlace">
          Conoce Mati
        </Link>
        <form action={salir}>
          <button className="shell-enlace">Cerrar sesión</button>
        </form>
      </aside>

      <header className="shell-barra">
        <Link href="/plantas" className="site-logo" aria-label="Mati - Mis plantas">
          <span className="logo-emoji">🌱</span>
          <span className="logo-text">Mati</span>
        </Link>
        <form action={salir}>
          <button className="btn btn-ghost btn-sm">Salir</button>
        </form>
      </header>

      <div className="shell-contenido">{children}</div>

      <NavApp variante="pestanas" noLeidas={noLeidas} admin={admin} />
    </div>
  );
}
