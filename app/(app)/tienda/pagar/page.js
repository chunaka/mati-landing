import Link from 'next/link';
import Checkout from '../../../../components/Checkout';
import { api } from '../../../../lib/api';
import { usuarioActual } from '../../../../lib/sesion';
import { unirCatalogo } from '../../../../lib/tienda';
import { entrarDemo } from '../../../acciones';

export const metadata = { title: 'Pagar · Mati' };

const AQUI = '/tienda/pagar';

export const dynamic = 'force-dynamic';

export default async function Pagar() {
  const usuario = await usuarioActual();
  let productos = [];
  let falla = '';
  if (usuario) {
    try {
      productos = unirCatalogo(await api('/productos'));
    } catch (e) {
      falla = e.message;
    }
  }

  return (
    <>
      <main className="pagina-tienda">
        <div className="head">
          <span className="eyebrow">Checkout</span>
          <h1>Termina tu compra</h1>
        </div>

        {usuario && falla ? (
          <section className="vacio">
            <h2>No pudimos cargar tu pedido</h2>
            <p>{falla}</p>
          </section>
        ) : usuario ? (
          <Checkout
            productos={productos}
            nombreUsuario={usuario.demo ? '' : usuario.nombre}
            correoUsuario={usuario.esDemo ? '' : usuario.correo}
          />
        ) : (
          // Para pagar hace falta una cuenta: ahí quedan el pedido y su historial.
          <section className="vacio">
            <h2>Entra para pagar</h2>
            <p>Con tu cuenta guardamos el pedido y puedes seguir su estado en “Mis pedidos”.</p>
            <Link href={`/ingresar?siguiente=${AQUI}`} className="btn btn-main btn-block">
              Iniciar sesión
            </Link>
            <Link href={`/registro?siguiente=${AQUI}`} className="btn btn-ghost btn-block">
              Crear cuenta
            </Link>
            <form action={entrarDemo}>
              <input type="hidden" name="siguiente" value={AQUI} />
              <button className="enlace-sutil">o sigue con la cuenta demo →</button>
            </form>
          </section>
        )}
      </main>
    </>
  );
}
