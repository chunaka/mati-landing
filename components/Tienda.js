'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { guardarCarrito, leerCarrito, unidades } from '../lib/carrito';
import { tienda } from '../lib/contenido';
import { calcularTotales, formatoCOP, precioActual } from '../lib/tienda';

// Catálogo y carrito. productos llega del backend (GET /productos): precio, preventa y stock (null = sin límite).
export default function Tienda({ productos }) {
  const [carrito, setCarrito] = useState([]);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    setCarrito(leerCarrito());
    setListo(true);
  }, []);

  const cantidadDe = (id) => carrito.find((i) => i.id === id)?.cantidad || 0;

  const cambiar = (id, delta) => {
    const actual = cantidadDe(id);
    const quedan = productos.find((p) => p.id === id)?.stock;
    const tope = Math.min(tienda.maxPorProducto, quedan ?? Infinity);
    const nueva = Math.max(0, Math.min(tope, actual + delta));
    const resto = carrito.filter((i) => i.id !== id);
    setCarrito(guardarCarrito(nueva ? [...resto, { id, cantidad: nueva }] : resto));
  };

  const totales = calcularTotales(carrito, productos);
  const faltaEnvioGratis = tienda.envioGratisDesde - totales.subtotal;

  return (
    <div className="tienda">
      <div className="productos">
        {productos.map((p) => {
          const quedan = p.stock;
          const agotado = quedan === 0;
          const enCarrito = cantidadDe(p.id);
          const tope = Math.min(tienda.maxPorProducto, quedan ?? Infinity);
          return (
            <article key={p.id} className={`producto producto-${p.color}${p.destacado ? ' producto-destacado' : ''}`}>
              <div className="producto-top">
                <span className="producto-etiqueta">{p.etiqueta}</span>
                {quedan != null && (
                  <span className={`producto-cupo${quedan <= 10 ? ' cupo-bajo' : ''}`}>
                    {agotado ? 'Agotado' : `Quedan ${quedan}`}
                  </span>
                )}
              </div>
              <h3>{p.nombre}</h3>
              <p className="producto-resumen">{p.resumen}</p>

              <div className="producto-precio">
                <b>{formatoCOP(precioActual(p))}</b>
                {p.precioPreventa != null && (
                  <>
                    <s>{formatoCOP(p.precio)}</s>
                    <span className="producto-descuento">Preventa −{formatoCOP(p.precio - p.precioPreventa)}</span>
                  </>
                )}
              </div>

              <ul className="producto-incluye">
                {(p.incluye || []).map((x) => (
                  <li key={x}>{x}</li>
                ))}
                {p.noIncluye?.map((x) => (
                  <li key={x} className="no-incluye">
                    {x}
                  </li>
                ))}
              </ul>

              {enCarrito > 0 ? (
                <div className="cantidad" role="group" aria-label={`Cantidad de ${p.nombre}`}>
                  <button type="button" onClick={() => cambiar(p.id, -1)} aria-label="Quitar uno">
                    −
                  </button>
                  <span aria-live="polite">{enCarrito} en el carrito</span>
                  <button type="button" onClick={() => cambiar(p.id, 1)} disabled={enCarrito >= tope} aria-label="Agregar uno">
                    +
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-main btn-block"
                  onClick={() => cambiar(p.id, 1)}
                  disabled={agotado || !listo}
                >
                  {agotado ? 'Agotado' : 'Agregar al carrito'}
                </button>
              )}
            </article>
          );
        })}
      </div>

      <aside className="carrito" aria-label="Tu carrito">
        <h2>Tu carrito</h2>
        {totales.lineas.length === 0 ? (
          <p className="carrito-vacio">Todavía no has agregado nada.</p>
        ) : (
          <>
            <ul className="carrito-lineas">
              {totales.lineas.map((l) => (
                <li key={l.id}>
                  <span>
                    {l.cantidad} × {l.nombre}
                  </span>
                  <b>{formatoCOP(l.subtotal)}</b>
                </li>
              ))}
            </ul>
            <Resumen totales={totales} />
            {faltaEnvioGratis > 0 && (
              <p className="carrito-nota">Te faltan {formatoCOP(faltaEnvioGratis)} para el envío gratis.</p>
            )}
            <Link href="/tienda/pagar" className="btn btn-main btn-block">
              Ir a pagar · {unidades(carrito)} {unidades(carrito) === 1 ? 'producto' : 'productos'}
            </Link>
          </>
        )}
        <small className="carrito-pie">{tienda.despacho}</small>
      </aside>
    </div>
  );
}

export function Resumen({ totales }) {
  return (
    <dl className="resumen">
      <div>
        <dt>Subtotal</dt>
        <dd>{formatoCOP(totales.subtotal)}</dd>
      </div>
      <div>
        <dt>Envío</dt>
        <dd>{totales.envio ? formatoCOP(totales.envio) : 'Gratis'}</dd>
      </div>
      <div className="resumen-total">
        <dt>Total</dt>
        <dd>{formatoCOP(totales.total)}</dd>
      </div>
      {totales.ahorro > 0 && (
        <div className="resumen-ahorro">
          <dt>Ahorras con la preventa</dt>
          <dd>{formatoCOP(totales.ahorro)}</dd>
        </div>
      )}
    </dl>
  );
}
