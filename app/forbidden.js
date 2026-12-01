import Link from 'next/link';

export const metadata = { title: 'Sin permiso · Mati' };

export default function SinPermiso() {
  return (
    <main className="pagina-tienda pagina-estrecha">
      <section className="vacio">
        <h1>No tienes permiso</h1>
        <p>Esta sección es solo para el equipo de operación de Mati.</p>
        <Link href="/plantas" className="btn btn-main">
          Ir a mis plantas
        </Link>
      </section>
    </main>
  );
}
