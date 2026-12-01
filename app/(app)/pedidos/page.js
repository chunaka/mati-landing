import Link from 'next/link';
import { api } from '../../../lib/api';
import { exigirSesion, tokenActual } from '../../../lib/sesion';
import { codigoPedido, ESTADOS, fechaLarga, formatoCOP } from '../../../lib/tienda';

export const metadata = { title: 'Mis pedidos · Mati' };
export const dynamic = 'force-dynamic';

export default async function MisPedidos() {
  const usuario = await exigirSesion('/pedidos');
  let pedidos = [];
  let falla = '';
  try {
    pedidos = await api('/pedidos/mios', { token: await tokenActual() });
  } catch (e) {
    falla = e.message;
  }

  return (
    <>
      <main className="pagina-tienda pagina-estrecha">
        <div className="head">
          <span className="eyebrow">Hola, {usuario.nombre.split(' ')[0]}</span>
          <h1>Mis pedidos</h1>
        </div>

        {falla ? (
          <p className="aviso" role="alert">
            {falla}
          </p>
        ) : pedidos.length === 0 ? (
          <section className="vacio">
            <h2>Todavía no tienes pedidos</h2>
            <p>Cuando compres tu Mati, aquí podrás ver el pago y el estado del envío.</p>
            <Link href="/tienda" className="btn btn-main">
              Ir a la tienda
            </Link>
          </section>
        ) : (
          <ul className="lista-pedidos">
            {pedidos.map((p) => (
              <li key={p.id}>
                <Link href={`/pedidos/${encodeURIComponent(codigoPedido(p))}`} className="fila-pedido">
                  <div>
                    <b>Pedido {codigoPedido(p)}</b>
                    <span>
                      {fechaLarga(p.creadoEn)} · {p.items.map((l) => `${l.cantidad} × ${l.nombre}`).join(', ')}
                    </span>
                  </div>
                  <div className="fila-pedido-der">
                    <span className={`estado estado-${ESTADOS[p.estado]?.clase}`}>{ESTADOS[p.estado]?.nombre || p.estado}</span>
                    <b>{formatoCOP(p.total)}</b>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
