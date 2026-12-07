import { useEffect, useRef, useState } from 'react';
import { claseBotonSecundario } from '@/components/campos/Campo';
import { esFalloDeCarga } from '@/lib/carga-diferida';
import type { Imagen } from '@/types/actividad';

/**
 * **El logo que mandaron con el formulario público de emprendimientos** — pedido
 * del dueño del 2026-11-30.
 *
 * El objeto vive en `propuestas/`, que solo lee un admin (`storage.rules`), así
 * que la URL se pide al montar. «Usar como foto» lo baja y lo vuelve a subir a
 * la galería por `promoverImagenDePropuesta` —el mismo camino que el flyer de
 * una propuesta al convertirla— y le avisa al formulario que, al guardar, la
 * ficha suelta `logoPropuesto`. El original sin dueño lo borra el barrido de
 * `retencion-flyers`.
 *
 * Los `import()` son los de siempre: `subir-imagen` es el único dueño de
 * `firebase/storage` y traerlo al árbol estático deshace el corte del bundle.
 */
export function LogoPropuesto({
  storagePath,
  onUsar,
  automatico = false,
}: {
  storagePath: string;
  onUsar: (imagen: Imagen) => void;
  /**
   * B-2259 — pasarlo a la ficha **sin esperar el botón**, apenas se trae. Lo pide
   * el formulario cuando la ficha no tiene imagen: el logo que mandaron es la
   * imagen, y el paso manual hacía que se publicaran fichas sin logo. Si el
   * admin cancela, la copia que quedó sin dueño la barre `limpieza-imagenes`.
   */
  automatico?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [usando, setUsando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const { urlDeImagenDePropuesta } = await import('@/lib/subir-imagen');
        const u = await urlDeImagenDePropuesta(storagePath);
        if (vivo) setUrl(u);
      } catch (e) {
        if (vivo) {
          setFallo(
            esFalloDeCarga(e)
              ? 'No se pudo cargar esa parte del panel. Recargá la página para ver el logo.'
              : 'El logo que mandaron ya no está.',
          );
        }
      }
    })();
    return () => {
      vivo = false;
    };
  }, [storagePath]);

  const yaAutomatico = useRef(false);
  useEffect(() => {
    if (!automatico || !url || yaAutomatico.current) return;
    yaAutomatico.current = true;
    void usar();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, con la URL ya traída
  }, [automatico, url]);

  const usar = async () => {
    setUsando(true);
    setFallo(null);
    try {
      const { promoverImagenDePropuesta } = await import('@/lib/subir-imagen');
      const { imagen } = await promoverImagenDePropuesta(storagePath);
      onUsar(imagen);
    } catch (e) {
      setFallo(
        esFalloDeCarga(e)
          ? 'No se pudo cargar esa parte del panel. Recargá la página y probá de nuevo.'
          : 'No se pudo poner el logo en la ficha. Probá con «Usar como logo» en un rato.',
      );
    } finally {
      setUsando(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="inline-block">
          <img
            src={url}
            alt="El logo que mandaron con el formulario"
            className="max-h-40 max-w-[16rem] border border-tinta/20 object-contain"
          />
        </a>
      )}
      {!url && !fallo && <span className="text-tinta/65">Trayendo el logo…</span>}
      {fallo && (
        <span className="text-tinta/65" role="alert">
          {fallo}
        </span>
      )}
      {url && (
        <button
          type="button"
          className={claseBotonSecundario}
          disabled={usando}
          onClick={() => void usar()}
        >
          {usando ? 'Poniéndolo como logo…' : 'Usar como logo'}
        </button>
      )}
    </div>
  );
}
