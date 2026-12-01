import Link from 'next/link';
import { redirect } from 'next/navigation';
import FormPlanta from '../../../../components/FormPlanta';
import { DIAS_ATRAS, diaDe, sumarDias } from '../../../../lib/cuidados';
import { MAX_PLANTAS } from '../../../../lib/plantas';
import { usuarioActual } from '../../../../lib/sesion';
import { plantasDe } from '../../../../lib/usuarios';

export const metadata = { title: 'Agregar planta · Mati' };

export default async function NuevaPlanta() {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/plantas/nueva');
  if ((await plantasDe(usuario.id)).length >= MAX_PLANTAS) redirect('/plantas');

  return (
    <main className="pagina-app pagina-form">
      <div className="auth-head">
        <Link href="/plantas" className="volver" aria-label="Volver a mis plantas">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <h1>Agregar planta</h1>
      </div>
      <p className="auth-sub">Cuéntanos quién vive en la matera para que sepa cómo cuidarla.</p>
      <FormPlanta hoy={diaDe(new Date())} minimo={sumarDias(diaDe(new Date()), -DIAS_ATRAS)} />
    </main>
  );
}
