import { claseMarcoDeBanner } from '@/components/sitio/estilos';
import type { PiezaDeBanner } from '@/types/publicidad';

/**
 * La vista previa de una pieza, **con el mismo marco que el sitio**
 * (`claseMarcoDeBanner`): lo que se aprueba en el panel es lo que sale.
 */
export function MarcoDeBanner({ pieza, alt }: { pieza: PiezaDeBanner | null; alt: string }) {
  if (!pieza) {
    return <p className="text-xs text-tinta/65">Falta esta pieza.</p>;
  }
  return (
    <div className={claseMarcoDeBanner}>
      <img
        src={pieza.url}
        alt={alt}
        width={pieza.ancho}
        height={pieza.alto}
        className="block h-auto w-full"
      />
    </div>
  );
}
