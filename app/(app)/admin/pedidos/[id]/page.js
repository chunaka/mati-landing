import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ErrorApi, api } from '../../../../../lib/api';
import { exigirAdmin, tokenActual } from '../../../../../lib/sesion';
import {
  ESTADOS,
  ETIQUETA_TRANSICION,
  codigoPedido,
  describirPago,
  fechaLarga,
  formatoCOP,
  lineaDeTiempo,
  motivoCancelacion,
  transicionesAdmin
} from '../../../../../lib/tienda';
import { cambiarEstado } from '../../../../acciones';

export const metadata = { title: 'Operación · Pedido · Mati' };
export const dynamic = 'force-dynamic';

export default async function DetallePedidoAdmin({ params, searchParams }) {
  const { id } = await params;
  const consulta = await searchParams;
  await exigirAdmin(`/admin/pedidos/${encodeURIComponent(id)}`);

  let pedido;
  try {
    pedido = await api(`/pedidos/${encodeURIComponent(id)}`, { token: await tokenActual() });
  } catch (e) {
    if (e instanceof ErrorApi && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }

  const estado = ESTADOS[pedido.estado] || { nombre: pedido.estado, clase: 'creado', texto: '' };
  const transiciones = transicionesAdmin(pedido.estado);
  const aviso = typeof consulta?.aviso === 'string' ? consulta.aviso : '';
  const motivo = pedido.estado === 'CANCELADO' ? motivoCancelacion(pedido) : null;
  const codigo = codigoPedido(pedido);

  return (
    <main className="pagina-tienda pagina-estrecha">
      <Link href="/admin/pedidos" className="enlace-sutil">
        ← Todos los pedidos
      </Link>

      {aviso && (
        <p className="aviso" role="alert">
          {aviso}
        </p>
      )}
      {consulta?.ok && !aviso && (
        <p className="aviso aviso-ok" role="status">
          Listo, el estado del pedido se actualizó.
        </p>
      )}

      <section className={`confirmacion confirmacion-${estado.clase}`}>
        <div>
          <span className="eyebrow">Pedido {codigo}</span>
          <h1>{estado.nombre}</h1>
          <p>
            {pedido.nombre} · {pedido.ciudad}, {pedido.departamento} · {formatoCOP(pedido.total)}
          </p>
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
          </li>
        ))}
      </ol>

      {transiciones.length > 0 && (
        <section className="detalle-caja">
          <h2>Siguiente paso</h2>
          {transiciones.map((hacia) => (
            <form key={hacia} action={cambiarEstado} className="form-transicion">
              <input type="hidden" name="id" value={codigo} />
              <input type="hidden" name="hacia" value={hacia} />
              {hacia === 'EN_DESPACHO' && (
                <div className="campos-2">
                  <label className="campo">
                    <span>Transportadora</span>
                    <input name="transportadora" required placeholder="Servientrega" maxLength={60} />
                  </label>
                  <label className="campo">
                    <span>Número de guía</span>
                    <input name="guia" required placeholder="123456789" maxLength={60} />
                  </label>
                </div>
              )}
              <label className="campo">
                <span>Nota (opcional)</span>
                <input name="nota" maxLength={200} placeholder="Queda en el historial del pedido" />
              </label>
              <button className={`btn ${hacia === 'CANCELADO' ? 'btn-ghost' : 'btn-main'}`}>{ETIQUETA_TRANSICION[hacia]}</button>
            </form>
          ))}
        </section>
      )}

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
            <dt>Creado</dt>
            <dd>{fechaLarga(pedido.creadoEn, true)}</dd>
          </dl>
        </section>

        <section className="detalle-caja">
          <h2>Comprador</h2>
          <dl className="datos">
            <dt>Nombre</dt>
            <dd>{pedido.nombre}</dd>
            <dt>Cédula</dt>
            <dd>{pedido.documento}</dd>
            <dt>Correo</dt>
            <dd>{pedido.correo}</dd>
            <dt>Celular</dt>
            <dd>{pedido.celular}</dd>
          </dl>

          <h2>Envío</h2>
          <dl className="datos">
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
            <dt>Transportadora</dt>
            <dd>{pedido.transportadora || 'Sin asignar'}</dd>
            <dt>Guía</dt>
            <dd>{pedido.guia ? <code>{pedido.guia}</code> : 'Sin asignar'}</dd>
          </dl>
        </section>
      </div>
    </main>
  );
}
