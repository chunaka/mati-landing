import Link from 'next/link';
import { notFound } from 'next/navigation';
import VaciarCarrito from '../../../../components/VaciarCarrito';
import { ErrorApi, api } from '../../../../lib/api';
import { tienda } from '../../../../lib/contenido';
import { exigirSesion, tokenActual } from '../../../../lib/sesion';
import {
  ESTADOS,
  accionesCliente,
  codigoPedido,
  describirPago,
  fechaLarga,
  formatoCOP,
  lineaDeTiempo,
  motivoCancelacion
} from '../../../../lib/tienda';
import { cancelar, confirmarRecibido } from '../../../acciones';

export const metadata = { title: 'Pedido · Mati' };
export const dynamic = 'force-dynamic';

export default async function DetallePedido({ params, searchParams }) {
  const { id } = await params;
  const consulta = await searchParams;
  await exigirSesion(`/pedidos/${encodeURIComponent(id)}`);

  let pedido;
  try {
    pedido = await api(`/pedidos/${encodeURIComponent(id)}`, { token: await tokenActual() });
  } catch (e) {
    if (e instanceof ErrorApi && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }

  const estado = ESTADOS[pedido.estado] || { nombre: pedido.estado, clase: 'creado', texto: '' };
  const acciones = accionesCliente(pedido);
  const compra = consulta?.compra; // 'ok' o 'rechazada' justo después de pagar
  const aviso = typeof consulta?.aviso === 'string' ? consulta.aviso : '';
  const motivo = pedido.estado === 'CANCELADO' ? motivoCancelacion(pedido) : null;
  const rechazado = compra === 'rechazada' && pedido.estado === 'CANCELADO';
  const recienPagado = compra === 'ok' && pedido.estado === 'CONFIRMADO';
  const codigo = codigoPedido(pedido);

  return (
    <>
      {recienPagado && <VaciarCarrito />}
      <main className="pagina-tienda pagina-estrecha">
        <Link href="/pedidos" className="enlace-sutil">
          ← Mis pedidos
        </Link>

        {aviso && (
          <p className="aviso" role="alert">
            {aviso}
          </p>
        )}

        <section className={`confirmacion confirmacion-${estado.clase}`}>
          <span className="confirmacion-icono" aria-hidden="true">
            {pedido.estado === 'CANCELADO' ? (rechazado ? '!' : '↺') : '✓'}
          </span>
          <div>
            <span className="eyebrow">Pedido {codigo}</span>
            <h1>{recienPagado ? '¡Listo, tu Mati está reservada!' : rechazado ? 'Pago rechazado' : estado.nombre}</h1>
            <p>{rechazado ? 'El pago no se aprobó y no se te cobró nada. Puedes intentarlo de nuevo.' : estado.texto}</p>
            {motivo && <p className="confirmacion-motivo">{motivo}</p>}
          </div>
        </section>

        <ol className="linea-tiempo" aria-label="Historial del pedido">
          {lineaDeTiempo(pedido).map((paso, i) => (
            <li
              key={`${paso.estado}-${i}`}
              className={[paso.hecho ? 'hecho' : '', paso.estado === 'CANCELADO' ? 'cancelado' : ''].filter(Boolean).join(' ') || undefined}
            >
              <span className="punto" />
              <b>{paso.nombre}</b>
              {paso.hecho && (
                <>
                  <small>{fechaLarga(paso.fecha, true)}</small>
                  <small>{paso.actor}</small>
                  {paso.nota && <small className="nota">{paso.nota}</small>}
                </>
              )}
              {!paso.hecho && paso.estado === 'EN_DESPACHO' && <small>{tienda.despacho}</small>}
            </li>
          ))}
        </ol>

        <div className="detalle-grid">
          <section className="detalle-caja">
            <h2>Productos</h2>
            <ul className="carrito-lineas">
              {pedido.items.map((l) => (
                <li key={l.id}>
                  <span>
                    {l.cantidad} × {l.nombre}
                    <small>{formatoCOP(l.precioUnitario)} c/u</small>
                  </span>
                  <b>{formatoCOP(l.precioUnitario * l.cantidad)}</b>
                </li>
              ))}
            </ul>
            <dl className="resumen">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatoCOP(pedido.subtotal)}</dd>
              </div>
              <div>
                <dt>Envío</dt>
                <dd>{pedido.envio ? formatoCOP(pedido.envio) : 'Gratis'}</dd>
              </div>
              <div className="resumen-total">
                <dt>Total</dt>
                <dd>{formatoCOP(pedido.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="detalle-caja">
            <h2>Pago</h2>
            <dl className="datos">
              <dt>Método</dt>
              <dd>{describirPago(pedido)}</dd>
              {pedido.referenciaPago && (
                <>
                  <dt>Referencia</dt>
                  <dd>
                    <code>{pedido.referenciaPago}</code>
                  </dd>
                </>
              )}
              <dt>Fecha</dt>
              <dd>{fechaLarga(pedido.creadoEn, true)}</dd>
            </dl>

            <h2>Envío</h2>
            <dl className="datos">
              <dt>Recibe</dt>
              <dd>{pedido.nombre}</dd>
              <dt>Celular</dt>
              <dd>{pedido.celular}</dd>
              <dt>Dirección</dt>
              <dd>
                {pedido.direccion}, {pedido.ciudad}, {pedido.departamento}
              </dd>
              {pedido.notas && (
                <>
                  <dt>Notas</dt>
                  <dd>{pedido.notas}</dd>
                </>
              )}
              {pedido.transportadora && (
                <>
                  <dt>Transportadora</dt>
                  <dd>{pedido.transportadora}</dd>
                </>
              )}
              {pedido.guia && (
                <>
                  <dt>Guía</dt>
                  <dd>
                    <code>{pedido.guia}</code>
                  </dd>
                </>
              )}
            </dl>
          </section>
        </div>

        <div className="detalle-acciones">
          {rechazado && (
            <Link href="/tienda/pagar" className="btn btn-main">
              Intentar de nuevo
            </Link>
          )}
          {acciones.recibido && (
            <form action={confirmarRecibido}>
              <input type="hidden" name="id" value={codigo} />
              <button className="btn btn-main">Confirmar que lo recibí</button>
            </form>
          )}
          {acciones.cancelar && (
            <form action={cancelar}>
              <input type="hidden" name="id" value={codigo} />
              <button className="btn btn-ghost">Cancelar pedido</button>
            </form>
          )}
          <Link href="/plantas" className="btn btn-ghost">
            Ir a mis plantas
          </Link>
        </div>
      </main>
    </>
  );
}
