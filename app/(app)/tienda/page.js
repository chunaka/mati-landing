import Tienda from '../../../components/Tienda';
import { api } from '../../../lib/api';
import { tienda } from '../../../lib/contenido';
import { formatoCOP, unirCatalogo } from '../../../lib/tienda';

export const metadata = { title: 'Tienda · Mati' };

// El stock cambia con cada compra: la página se arma en cada visita.
export const dynamic = 'force-dynamic';

export default async function PaginaTienda() {
  let productos = [];
  let falla = '';
  try {
    productos = unirCatalogo(await api('/productos'));
  } catch (e) {
    falla = e.message;
  }

  return (
    <>
      <main className="pagina-tienda">
        <div className="head">
          <span className="eyebrow">Preventa · Primeras unidades</span>
          <h1>Reserva tu Mati</h1>
          <p>
            Paga hoy con precio de preventa y recíbela en la primera tanda de producción. Envío gratis desde{' '}
            {formatoCOP(tienda.envioGratisDesde)}.
          </p>
        </div>
        {falla ? (
          <section className="vacio">
            <h2>No pudimos cargar la tienda</h2>
            <p>{falla}</p>
          </section>
        ) : (
          <Tienda productos={productos} />
        )}
      </main>
    </>
  );
}
