import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import BarraDemo from '../../../../components/BarraDemo';
import BotonEliminar from '../../../../components/BotonEliminar';
import CuidadosPlanta from '../../../../components/CuidadosPlanta';
import MateraDemo from '../../../../components/MateraDemo';
import { esProtegida, nombreEspecie } from '../../../../lib/plantas';
import { claveEstado, leerEstado } from '../../../../lib/estados';
import { tokenActual, usuarioActual } from '../../../../lib/sesion';
import { plantasDe } from '../../../../lib/usuarios';

export const metadata = { title: 'Mi planta · Mati' };

export default async function DetallePlanta({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/plantas/${encodeURIComponent(id)}`);
  const planta = (await plantasDe(usuario.id)).find((m) => m.id === id);
  if (!planta) notFound();
  const protegida = esProtegida(planta);
  // Solo las cuentas demo usan la matera simulada; las reales anotan sus cuidados.
  const guardado = usuario.demo ? await leerEstado(claveEstado(usuario, await tokenActual(), id)) : null;

  return (
    <main className="pagina-app app-ancha">
      <BarraDemo usuario={usuario} />

      <header className="app-encabezado">
        <div>
          <Link href="/plantas" className="enlace-sutil">
            ← Mis plantas
          </Link>
          <h1>{planta.nombre}</h1>
          <p>
            {nombreEspecie(planta)} · {planta.ubicacion}
            {planta.codigo ? (
              <>
                {' · Matera '}
                <code>{planta.codigo}</code>
              </>
            ) : (
              ' · Sin matera conectada'
            )}
          </p>
        </div>
        {protegida ? (
          <span className="planta-etiqueta">Planta de la demo · no se puede editar</span>
        ) : (
          <div className="app-head-acciones">
            <Link href={`/plantas/${id}/editar`} className="btn btn-ghost btn-sm">
              Editar
            </Link>
            <BotonEliminar id={id} nombre={planta.nombre} />
          </div>
        )}
      </header>

      {usuario.demo ? (
        <>
          <p className="aviso-demo">
            <b>Vista previa con sensores.</b> En la cuenta demo ves cómo funcionará la app con la matera conectada: los
            datos de humedad, pH y luz son simulados. En una cuenta real anotas los cuidados de tu planta y la app
            calcula su estado con las fechas reales.
          </p>
          <MateraDemo
            matera={planta}
            inicial={guardado?.sim || null}
            actividadInicial={guardado?.actividad || []}
            guardadoInicial={guardado?.guardado || null}
          />
        </>
      ) : (
        <CuidadosPlanta planta={planta} />
      )}
    </main>
  );
}
