import Link from 'next/link';
import { api } from '../../../../lib/api';
import { exigirAdmin, tokenActual } from '../../../../lib/sesion';
import { ESTADOS, PASOS_PEDIDO, codigoPedido, fechaLarga, formatoCOP } from '../../../../lib/tienda';

export const metadata = { title: 'Operación · Pedidos · Mati' };
export const dynamic = 'force-dynamic';

// Estados que se pueden filtrar: el camino feliz y los cancelados.
const FILTROS = [...PASOS_PEDIDO, 'CANCELADO'];

export default async function BandejaPedidos({ searchParams }) {
  await exigirAdmin('/admin/pedidos');
  const pedido = (await searchParams)?.estado;
  const estado = FILTROS.includes(pedido) ? pedido : '';

  let datos = { contadores: {}, pedidos: [] };
  let falla = '';
  try {
    datos = await api('/admin/pedidos', { token: await tokenActual(), query: { estado } });
  } catch (e) {
    falla = e.message;
  }
  const total = Object.values(datos.contadores || {}).reduce((s, n) => s + n, 0);

  return (
    <main className="pagina-tienda">
      <div className="head">
        <span className="eyebrow">Operación</span>
        <h1>Pedidos</h1>
        <p>{total} {total === 1 ? 'pedido' : 'pedidos'} en total. Filtra por estado para ver qué falta por atender.</p>
      </div>

      <nav className="filtros-estado" aria-label="Filtrar por estado">
        <Link href="/admin/pedidos" className={!estado ? 'activo' : undefined} aria-current={!estado ? 'page' : undefined}>
          Todos <span>{total}</span>
        </Link>
        {FILTROS.map((e) => (
          <Link
            key={e}
            href={`/admin/pedidos?estado=${e}`}
            className={estado === e ? 'activo' : undefined}
            aria-current={estado === e ? 'page' : undefined}
          >
            {ESTADOS[e].nombre} <span>{datos.contadores?.[e] ?? 0}</span>
          </Link>
        ))}
      </nav>

      {falla && (
        <p className="aviso" role="alert">
          {falla}
        </p>
      )}

      {!falla && datos.pedidos.length === 0 ? (
        <section className="vacio">
          <h2>No hay pedidos {estado ? `en estado ${ESTADOS[estado].nombre.toLowerCase()}` : 'todavía'}</h2>
        </section>
      ) : (
        <div className="tabla-scroll">
          <table className="tabla-pedidos">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Fecha</th>
                <th>Productos</th>
                <th>Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {datos.pedidos.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/pedidos/${encodeURIComponent(codigoPedido(p))}`}>
                      <b>{codigoPedido(p)}</b>
                    </Link>
                  </td>
                  <td>
                    {p.nombre}
                    <small>{p.ciudad}</small>
                  </td>
                  <td>{fechaLarga(p.creadoEn, true)}</td>
                  <td>{p.items.map((l) => `${l.cantidad} × ${l.nombre}`).join(', ')}</td>
                  <td>{formatoCOP(p.total)}</td>
                  <td>
                    <span className={`estado estado-${ESTADOS[p.estado]?.clase}`}>{ESTADOS[p.estado]?.nombre || p.estado}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
