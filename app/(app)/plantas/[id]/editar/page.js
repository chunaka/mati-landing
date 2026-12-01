import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import FormPlanta from '../../../../../components/FormPlanta';
import { esProtegida } from '../../../../../lib/plantas';
import { usuarioActual } from '../../../../../lib/sesion';
import { plantasDe } from '../../../../../lib/usuarios';

export const metadata = { title: 'Editar planta · Mati' };

export default async function EditarPlanta({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/plantas/${encodeURIComponent(id)}/editar`);
  const planta = (await plantasDe(usuario.id)).find((m) => m.id === id);
  if (!planta) notFound();
  if (esProtegida(planta)) redirect(`/plantas/${id}`);

  const { nombre, especie, ubicacion, codigo, especiePersonal, riegoCada } = planta;

  return (
    <main className="pagina-app pagina-form">
      <div className="auth-head">
        <Link href={`/plantas/${id}`} className="volver" aria-label={`Volver a ${nombre}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <h1>Editar a {nombre}</h1>
      </div>
      <FormPlanta planta={{ id, nombre, especie, ubicacion, codigo, especiePersonal, riegoCada }} />
    </main>
  );
}
