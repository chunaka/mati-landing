import Link from 'next/link';
import { api } from '../../../lib/api';
import { exigirSesion, tokenActual } from '../../../lib/sesion';
import { fechaLarga } from '../../../lib/tienda';
import { marcarLeida, marcarLeidas } from '../../acciones';

export const metadata = { title: 'Avisos · Mati' };
export const dynamic = 'force-dynamic';

export default async function Notificaciones() {
  await exigirSesion('/notificaciones');
  let datos = { noLeidas: 0, notificaciones: [] };
  let falla = '';
  try {
    datos = await api('/notificaciones', { token: await tokenActual() });
  } catch (e) {
    falla = e.message;
  }

  return (
    <main className="pagina-tienda pagina-estrecha">
      <div className="head">
        <span className="eyebrow">Avisos</span>
        <h1>Notificaciones</h1>
        <p>
          {datos.noLeidas
            ? `Tienes ${datos.noLeidas} ${datos.noLeidas === 1 ? 'aviso sin leer' : 'avisos sin leer'}.`
            : 'Estás al día con tus pedidos.'}
        </p>
      </div>

      {falla && (
        <p className="aviso" role="alert">
          {falla}
        </p>
      )}

      {datos.noLeidas > 0 && (
        <form action={marcarLeidas} className="notif-acciones">
          <button className="btn btn-ghost btn-sm">Marcar todas como leídas</button>
        </form>
      )}

      {!falla && datos.notificaciones.length === 0 ? (
        <section className="vacio">
          <h2>No tienes avisos</h2>
          <p>Cuando cambie el estado de uno de tus pedidos, te avisamos aquí.</p>
          <Link href="/tienda" className="btn btn-main">
            Ir a la tienda
          </Link>
        </section>
      ) : (
        <ul className="lista-notif">
          {datos.notificaciones.map((n) => (
            <li key={n.id} className={n.leida ? 'leida' : 'nueva'}>
              <div>
                <b>{n.titulo}</b>
                <p>{n.mensaje}</p>
                <small>
                  {fechaLarga(n.creadoEn, true)}
                  {n.pedidoId && (
                    <>
                      {' · '}
                      <Link href={`/pedidos/${encodeURIComponent(n.pedidoId)}`}>Ver pedido</Link>
                    </>
                  )}
                </small>
              </div>
              {!n.leida && (
                <form action={marcarLeida}>
                  <input type="hidden" name="id" value={n.id} />
                  <button className="btn btn-ghost btn-sm">Marcar como leída</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
