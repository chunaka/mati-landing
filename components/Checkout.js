'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { pagar } from '../app/acciones';
import { leerCarrito } from '../lib/carrito';
import { tienda } from '../lib/contenido';
import { DEPARTAMENTOS, METODOS_PAGO, calcularTotales, formatoCOP, normalizarCarrito } from '../lib/tienda';
import { Resumen } from './Tienda';

// Agrupa los dígitos de la tarjeta de 4 en 4 mientras se escriben.
const formatoTarjeta = (v) =>
  v
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

const formatoVencimiento = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

function Campo({ nombre, etiqueta, error, ayuda, children, ...props }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      {children || <input name={nombre} aria-invalid={!!error} {...props} />}
      {error ? <small className="error">{error}</small> : ayuda && <small>{ayuda}</small>}
    </label>
  );
}

export default function Checkout({ productos, nombreUsuario, correoUsuario }) {
  const [estado, accion, enviando] = useActionState(pagar, { errores: {}, valores: {} });
  const [carrito, setCarrito] = useState(null);
  const [metodo, setMetodo] = useState(estado.valores?.metodo || 'tarjeta');
  const [numero, setNumero] = useState('');
  const [vencimiento, setVencimiento] = useState('');
  const e = estado.errores || {};
  const v = estado.valores || {};

  useEffect(() => setCarrito(normalizarCarrito(leerCarrito(), productos)), [productos]);

  if (carrito === null) return <p className="checkout-cargando">Cargando tu carrito…</p>;

  const totales = calcularTotales(carrito, productos);
  if (!totales.lineas.length) {
    return (
      <section className="vacio">
        <h2>Tu carrito está vacío</h2>
        <p>Elige tu Mati en la tienda y vuelve aquí para pagar.</p>
        <Link href="/tienda" className="btn btn-main">
          Ir a la tienda
        </Link>
      </section>
    );
  }

  return (
    <form action={accion} className="checkout" noValidate>
      <input type="hidden" name="carrito" value={JSON.stringify(carrito)} />
      <input type="hidden" name="metodo" value={metodo} />

      <div className="checkout-pasos">
        {estado.error && (
          <p className="aviso" role="alert">
            {estado.error}
          </p>
        )}

        <fieldset className="checkout-bloque">
          <legend>
            <span className="n">1</span> Datos de envío
          </legend>
          <Campo nombre="nombre" etiqueta="Quién recibe" autoComplete="name" defaultValue={v.nombre ?? nombreUsuario} error={e.nombre} />
          <div className="campos-2">
            <Campo nombre="correo" etiqueta="Correo" type="email" inputMode="email" autoComplete="email" defaultValue={v.correo ?? correoUsuario} error={e.correo} ayuda="Aquí te avisamos del estado del pedido." />
            <Campo nombre="documento" etiqueta="Cédula (CC)" inputMode="numeric" autoComplete="off" placeholder="1088123456" maxLength={10} defaultValue={v.documento} error={e.documento} />
          </div>
          <div className="campos-2">
            <Campo nombre="celular" etiqueta="Celular" type="tel" inputMode="tel" autoComplete="tel" placeholder="300 123 4567" defaultValue={v.celular} error={e.celular} />
            <Campo etiqueta="Departamento" error={e.departamento}>
              <select key={`dep-${v.departamento || ""}`} name="departamento" defaultValue={v.departamento || ''} aria-invalid={!!e.departamento} autoComplete="address-level1">
                <option value="" disabled>
                  Elige el departamento
                </option>
                {DEPARTAMENTOS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Campo>
          </div>
          <div className="campos-2">
            <Campo nombre="ciudad" etiqueta="Ciudad" autoComplete="address-level2" placeholder="Pereira" defaultValue={v.ciudad} error={e.ciudad} />
            <Campo nombre="direccion" etiqueta="Dirección" autoComplete="street-address" placeholder="Cra 7 # 20-15, apto 302" defaultValue={v.direccion} error={e.direccion} />
          </div>
          <Campo nombre="notas" etiqueta="Indicaciones (opcional)" placeholder="Portería, horario de entrega…" defaultValue={v.notas} maxLength={200} />
        </fieldset>

        <fieldset className="checkout-bloque">
          <legend>
            <span className="n">2</span> Pago
          </legend>
          <div className="metodos" role="radiogroup" aria-label="Método de pago">
            {Object.entries(METODOS_PAGO).map(([id, nombre]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={metodo === id}
                className={`metodo${metodo === id ? ' activo' : ''}`}
                onClick={() => setMetodo(id)}
              >
                {nombre}
              </button>
            ))}
          </div>
          {e.metodo && <small className="error">{e.metodo}</small>}

          {metodo === 'tarjeta' && (
            <>
              <Campo nombre="titular" etiqueta="Nombre en la tarjeta" autoComplete="cc-name" defaultValue={v.titular} error={e.titular} />
              <Campo
                nombre="numero"
                etiqueta="Número de la tarjeta"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="4242 4242 4242 4242"
                value={numero}
                onChange={(ev) => setNumero(formatoTarjeta(ev.target.value))}
                error={e.numero}
              />
              <div className="campos-2">
                <Campo
                  nombre="vencimiento"
                  etiqueta="Vence"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="MM/AA"
                  value={vencimiento}
                  onChange={(ev) => setVencimiento(formatoVencimiento(ev.target.value))}
                  error={e.vencimiento}
                />
                <Campo nombre="cvv" etiqueta="CVV" inputMode="numeric" autoComplete="cc-csc" maxLength={4} placeholder="123" error={e.cvv} />
              </div>
            </>
          )}

          {metodo === 'pse' && (
            <Campo etiqueta="Banco" error={e.banco}>
              <select key={`banco-${v.banco || ""}`} name="banco" defaultValue={v.banco || ''} aria-invalid={!!e.banco}>
                <option value="" disabled>
                  Elige tu banco
                </option>
                {tienda.bancosPse.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Campo>
          )}

          {metodo === 'nequi' && (
            <Campo
              nombre="celularNequi"
              etiqueta="Celular de tu cuenta Nequi"
              type="tel"
              inputMode="tel"
              placeholder="300 123 4567"
              defaultValue={v.celularNequi}
              error={e.celularNequi}
              ayuda="Te llegaría una notificación para aprobar el pago."
            />
          )}

          <div className="pago-prueba">
            <b>Pasarela de pagos simulada</b>
            <span>No se cobra dinero real ni se guarda el número de la tarjeta.</span>
            <span>
              Aprobada: <code>{tienda.tarjetasPrueba.aprobada}</code> · Rechazada: <code>{tienda.tarjetasPrueba.rechazada}</code>
            </span>
            <span>Cualquier vencimiento futuro y cualquier CVV de 3 dígitos.</span>
          </div>
        </fieldset>
      </div>

      <aside className="carrito checkout-resumen">
        <h2>Tu pedido</h2>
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
        <button className="btn btn-main btn-block" disabled={enviando}>
          {enviando ? 'Procesando el pago…' : `Pagar ${formatoCOP(totales.total)}`}
        </button>
        <Link href="/tienda" className="enlace-sutil">
          ← Cambiar productos
        </Link>
        <small className="carrito-pie">{tienda.despacho}</small>
      </aside>
    </form>
  );
}
