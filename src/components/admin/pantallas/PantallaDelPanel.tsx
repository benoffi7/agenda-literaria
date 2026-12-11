import type { ComponentType, Dispatch, ReactNode, SetStateAction } from 'react';
import {
  ActividadFormulario,
  DatosFaltantesPanel,
  BoletinPanel,
  CalendarioActividades,
  EfemeridesPanel,
  EstadisticasPanel,
  PlacasDeLaAgendaPanel,
  HistorialActividad,
  ListaActividades,
  PANELES_DE_DIRECTORIO,
  PropuestasPanel,
  PublicidadPanel,
  ReportesPanel,
  RevisarPanel,
  TaxonomiasPanel,
  type PropsDeBandeja,
} from '@/components/admin/pantallas/diferidas';
import { directorioDeFicha, directorioPorId, type IdDirectorio } from '@/lib/directorios';
import { PestaniasDeEspacios } from '@/components/admin/PestaniasDeEspacios';
import { rutaDeDetalle } from '@/lib/rutasPublicas';

/**
 * Las pestañas de Espacios, a la vista solo con una bandeja abierta; con el
 * formulario de una ficha, escondidas.
 *
 * B-2252 — **siempre el mismo elemento.** Antes, con el formulario abierto,
 * devolvía un fragmento en lugar de `PestaniasDeEspacios`: otro tipo de
 * elemento, así que React remontaba la bandeja entera al abrir y al cerrar una
 * ficha, y se perdía la suscripción viva que B-901 promete (relectura y una
 * medición `*-abrir` de más).
 */
function EnEspacios({
  actual,
  oculta,
  irA,
  children,
}: {
  actual: IdDirectorio;
  oculta: boolean;
  irA: (id: IdDirectorio) => void;
  children: ReactNode;
}) {
  return (
    <PestaniasDeEspacios actual={actual} irA={irA} oculta={oculta}>
      {children}
    </PestaniasDeEspacios>
  );
}
import type {
  DestinoDeVolver,
  PosicionDelCalendario,
  Vista,
} from '@/components/admin/pantallas/vista';
// B-919 — puro: la misma pregunta que decide los botones de la fila del listado.
import { esSoloLectura } from '@/lib/formulario/autoria';
import type { Filtros, Orden } from '@/lib/filtrosActividades';
import type { FormatoDeHora } from '@/lib/formatoDeHora';
import type { RolDelPanel } from '@/lib/rolDelPanel';
import type { VistaDelPanel } from '@/lib/vistaDelPanel';
import type { Conversion } from '@/components/admin/PropuestasPanel';
import type { User } from 'firebase/auth';

/**
 * **El router de pantallas del panel** — M-17.
 *
 * Monta la pantalla de `vista` y nada más. El estado vive en el chasis
 * (`AdminApp.tsx`), porque es el único componente que sobrevive a un cambio de
 * vista —el formulario, el listado y la bandeja se desmontan—, y llega acá con
 * sus setters tal cual: los handlers de abajo son los mismos que estaban
 * escritos en el chasis, y la salida del formulario sigue pasando por
 * `salirDe` (B-35).
 *
 * Las pantallas entran todas por `import()` (`diferidas.tsx`), así que este
 * módulo no suma nada de Firestore al chunk del login (B-09, D-51).
 */
interface Props {
  vista: Vista;
  usuario: User;
  rol: RolDelPanel;
  ciudad: string;
  vistaDelPanel: VistaDelPanel;
  formatoDeHora: FormatoDeHora;
  filtros: Filtros;
  setFiltros: Dispatch<SetStateAction<Filtros>>;
  orden: Orden;
  setOrden: Dispatch<SetStateAction<Orden>>;
  version: number;
  setVersion: Dispatch<SetStateAction<number>>;
  volverA: DestinoDeVolver;
  posicionDelCalendario: PosicionDelCalendario;
  setPosicionDelCalendario: Dispatch<SetStateAction<PosicionDelCalendario>>;
  setVolverA: Dispatch<SetStateAction<DestinoDeVolver>>;
  setVista: Dispatch<SetStateAction<Vista>>;
  setEtiquetasSinRegistrar: Dispatch<SetStateAction<readonly string[]>>;
  setFalloAlAceptar: Dispatch<SetStateAction<string | null>>;
  salirDe: (accion: () => void) => void;
  destinoDeVolver: () => Vista;
  /**
   * B-2243 — el aviso de unos segundos después de guardar. `href` es la página
   * pública cuando la hay («Ver en el sitio»); `null` si no.
   */
  avisarGuardado: (href: string | null) => void;
}

export function PantallaDelPanel({
  vista,
  usuario,
  rol,
  ciudad,
  vistaDelPanel,
  formatoDeHora,
  filtros,
  setFiltros,
  orden,
  setOrden,
  version,
  setVersion,
  volverA,
  posicionDelCalendario,
  setPosicionDelCalendario,
  setVolverA,
  setVista,
  setEtiquetasSinRegistrar,
  setFalloAlAceptar,
  salirDe,
  destinoDeVolver,
  avisarGuardado,
}: Props) {
  // B-2241 — el directorio de la vista abierta, si es una bandeja o una ficha de la Guía.
  const directorio = directorioPorId(vista.tipo) ?? directorioDeFicha(vista.tipo);
  const BandejaDeDirectorio = directorio
    ? (PANELES_DE_DIRECTORIO[directorio.id] as ComponentType<PropsDeBandeja<unknown>>)
    : null;
  return (
    <>
      {/* B-2243 — la bandeja de todo lo que espera una decisión. */}
      {vista.tipo === 'revisar' && (
        <RevisarPanel
          irA={(tipo) => {
            setVolverA('revisar');
            setVista({ tipo } as Vista);
          }}
        />
      )}

      {vista.tipo === 'lista' && (
        <ListaActividades
          filtros={filtros}
          setFiltros={setFiltros}
          orden={orden}
          setOrden={setOrden}
          version={version}
          onNueva={() => {
            setVolverA('lista');
            setEtiquetasSinRegistrar([]);
            setVista({ tipo: 'nueva' });
          }}
          onEditar={(a) => {
            // Se resetea acá y no solo se setea en el calendario: si no, la
            // preferencia queda pegada y una edición desde el listado
            // devolvería al calendario.
            setVolverA('lista');
            setEtiquetasSinRegistrar([]);
            setVista({ tipo: 'editar', actividad: a });
          }}
          onDuplicar={(copia, tituloOrigen) => {
            setVolverA('lista');
            setEtiquetasSinRegistrar([]);
            setVista({ tipo: 'duplicar', copia, tituloOrigen });
          }}
          uid={usuario.uid}
          rol={rol}
          ciudad={ciudad}
          onHistorial={(a) => {
            setVolverA('lista');
            setVista({ tipo: 'historial', actividad: a });
          }}
        />
      )}

      {vista.tipo === 'historial' && (
        <HistorialActividad
          actividad={vista.actividad}
          uid={usuario.uid}
          // Restaurar es una edición del documento: el listado tiene que
          // releerlo, igual que después de guardar el formulario.
          onRestaurado={() => setVersion((v) => v + 1)}
        />
      )}

      {vista.tipo === 'calendario' && (
        <CalendarioActividades
          version={version}
          rol={rol}
          uid={usuario.uid}
          ciudad={ciudad}
          // Las actividades se abren en una pestaña nueva (`#actividad/<id>/<día>`),
          // así que el calendario no cambia la vista de esta.
          posicion={posicionDelCalendario}
          setPosicion={setPosicionDelCalendario}
        />
      )}

      {vista.tipo === 'taxonomias' && <TaxonomiasPanel />}

      {vista.tipo === 'estadisticas' && (
        <EstadisticasPanel
          onEditar={(a) => {
            // Vuelve al tablero y no al listado, con el mismo criterio que el
            // calendario: se llegó acá desde un aviso, y lo más probable es que
            // haya más de uno para atender en la misma sentada.
            setVolverA('estadisticas');
            setEtiquetasSinRegistrar([]);
            setVista({ tipo: 'editar', actividad: a });
          }}
        />
      )}

      {vista.tipo === 'boletin' && (
        <BoletinPanel
          onEditar={(a, sesion) => {
            setVolverA('boletin');
            setEtiquetasSinRegistrar([]);
            setVista({ tipo: 'editar', actividad: a, sesion });
          }}
        />
      )}

      {/* B-2260 — las placas de la agenda: lee el `events.json`, como el correo. */}
      {vista.tipo === 'placas' && <PlacasDeLaAgendaPanel />}

      {/*
        B-2233 — la bandeja de datos que faltan. Abre el formulario de cada
        ficha con `volverA` en esta pantalla: al guardar o cancelar se vuelve
        acá, que es donde está el resto de la lista.
      */}
      {vista.tipo === 'faltantes' && (
        <DatosFaltantesPanel
          onAbrir={(fila) => {
            setVolverA('faltantes');
            setEtiquetasSinRegistrar([]);
            switch (fila.seccion) {
              case 'libreria':
                return setVista({ tipo: 'libreria', ficha: fila.ficha });
              case 'biblioteca':
                return setVista({ tipo: 'biblioteca', ficha: fila.ficha });
              case 'lugar':
                return setVista({ tipo: 'lugar', ficha: fila.ficha });
              case 'emprendimiento':
                return setVista({ tipo: 'emprendimiento', ficha: fila.ficha });
              case 'feria':
                return setVista({ tipo: 'feria', ficha: fila.ficha });
              case 'actividad':
                return setVista({ tipo: 'editar', actividad: fila.ficha });
            }
          }}
        />
      )}

      {/* B-2231 — la publicidad: sus pestañas y formularios van adentro. */}
      {/* B-2251 — las dos vistas montan el mismo componente: la pestaña sobrevive. */}
      {(vista.tipo === 'publicidad' || vista.tipo === 'anuncio') && (
        <PublicidadPanel
          usuario={{ uid: usuario.uid }}
          editando={vista.tipo === 'anuncio' ? vista.editando : null}
          onAbrirFormulario={(editando) => {
            setVolverA('publicidad');
            setVista({ tipo: 'anuncio', editando });
          }}
          onGuardado={() => {
            avisarGuardado(null);
            setVista({ tipo: 'publicidad' });
          }}
          onCancelar={() => salirDe(() => setVista(destinoDeVolver()))}
        />
      )}

      {vista.tipo === 'reportes' && (
        <ReportesPanel usuario={{ uid: usuario.uid, email: usuario.email }} />
      )}

      {vista.tipo === 'propuestas' && (
        <PropuestasPanel
          usuario={{ uid: usuario.uid }}
          onConvertir={(c: Conversion) => {
            // Vuelve a la bandeja y no al listado: se llegó acá desde ahí y lo
            // más probable es que haya más de una para atender en la misma
            // sentada (mismo criterio que el tablero).
            setVolverA('propuestas');
            setEtiquetasSinRegistrar([]);
            setFalloAlAceptar(null);
            setVista({
              tipo: 'convertir',
              copia: c.copia,
              tituloOrigen: c.tituloOrigen,
              avisos: c.avisos,
              imagenNoPromovida: c.imagenNoPromovida,
              alGuardar: c.alGuardar,
            });
          }}
        />
      )}

      {/*
        B-2241 — **la bandeja de cada directorio de la Guía, en una sola rama.**
        La bandeja (`librerias`) y su formulario (`libreria`) montan el mismo
        componente a propósito: así la suscripción a la colección sigue viva
        mientras el formulario está abierto y volver a la bandeja no cuesta una
        lectura nueva (B-901). Al guardar o cancelar se vuelve a donde se vino
        (`destinoDeVolver`): la bandeja, o «Datos que faltan» si se entró por ahí.
      */}
      {directorio && BandejaDeDirectorio && (
        /*
          B-2243 — con la bandeja abierta, arriba van las pestañas de Espacios
          (una por directorio). Con el formulario de una ficha abierto no: ahí
          se sale por «Volver» o «Cancelar», que avisan si quedó algo sin guardar.
        */
        <EnEspacios
          actual={directorio.id}
          oculta={vista.tipo !== directorio.id}
          irA={(id) => setVista({ tipo: id })}
        >
        <BandejaDeDirectorio
          usuario={{ uid: usuario.uid }}
          editando={
            vista.tipo === directorio.ficha && 'ficha' in vista ? (vista.ficha ?? 'nueva') : null
          }
          onAbrirFormulario={(ficha) => {
            // Vuelve a la bandeja y no al listado: se llegó acá desde ahí, y lo
            // más probable es que haya más de una ficha que atender en la misma
            // sentada (mismo criterio que la bandeja de propuestas).
            setVolverA(directorio.id);
            setVista({ tipo: directorio.ficha, ficha } as Vista);
          }}
          onGuardado={() => {
            avisarGuardado(null);
            setVista(destinoDeVolver());
          }}
          onCancelar={() => salirDe(() => setVista(destinoDeVolver()))}
        />
        </EnEspacios>
      )}

      {/* B-959 — las efemérides: la lista y su formulario, en el mismo componente. */}
      {(vista.tipo === 'efemerides' || vista.tipo === 'efemeride') && (
        <EfemeridesPanel
          usuario={{ uid: usuario.uid }}
          editando={vista.tipo === 'efemeride' ? (vista.efemeride ?? 'nueva') : null}
          onAbrirFormulario={(efemeride) => {
            setVolverA('efemerides');
            setVista({ tipo: 'efemeride', efemeride });
          }}
          onGuardado={() => {
            avisarGuardado(null);
            setVista({ tipo: 'efemerides' });
          }}
          onCancelar={() => salirDe(() => setVista(destinoDeVolver()))}
        />
      )}

      {(vista.tipo === 'nueva' ||
        vista.tipo === 'editar' ||
        vista.tipo === 'duplicar' ||
        vista.tipo === 'convertir') && (
        <ActividadFormulario
          uid={usuario.uid}
          rol={rol}
          /*
           * B-919 — **solo al editar.** Crear y duplicar nacen con `createdBy`
           * propio, así que son escrituras que la regla acepta; lo que puede ser
           * de otro es lo que se abre desde el listado. La misma función que
           * decide si la fila muestra «Ver» o «Editar», para que las dos
           * pantallas no puedan contestar distinto (B-175).
           */
          soloLectura={
            vista.tipo === 'editar' && esSoloLectura(rol, vista.actividad, usuario.uid)
          }
          // B-921 — dónde puede cargar: `''` para el admin y el publicador general.
          ciudad={ciudad}
          vistaDelPanel={vistaDelPanel}
          formatoDeHora={formatoDeHora}
          inicial={vista.tipo === 'editar' ? vista.actividad : undefined}
          sesionAEnfocar={vista.tipo === 'editar' ? vista.sesion : undefined}
          copia={
            vista.tipo === 'duplicar' || vista.tipo === 'convertir' ? vista.copia : undefined
          }
          tituloOrigen={
            vista.tipo === 'duplicar' || vista.tipo === 'convertir'
              ? vista.tituloOrigen
              : undefined
          }
          origenDeLaCopia={vista.tipo === 'convertir' ? 'propuesta' : 'duplicado'}
          avisos={vista.tipo === 'convertir' ? vista.avisos : undefined}
          imagenNoPromovida={vista.tipo === 'convertir' ? vista.imagenNoPromovida : null}
          onCancelar={() => salirDe(() => setVista({ tipo: volverA }))}
          onGuardado={(id, sinRegistrar, slugPublicado) => {
            setVersion((v) => v + 1);
            // B-2243 — el aviso, con «Ver en el sitio» si quedó publicada.
            avisarGuardado(slugPublicado ? rutaDeDetalle(slugPublicado) : null);
            setEtiquetasSinRegistrar(sinRegistrar ?? []);
            /*
             * D-600, segundo movimiento: la actividad ya existe, así que ahora
             * —y solo ahora— la propuesta pasa a `aceptada` con su id. No se
             * espera para cambiar de vista: el guardado ya salió y dejar el
             * formulario montado mientras viaja un `update` no aporta nada.
             */
            if (vista.tipo === 'convertir') {
              void vista.alGuardar(id).catch((e: unknown) => {
                setFalloAlAceptar(
                  'La actividad se guardó, pero la propuesta quedó sin marcar como aceptada' +
                    ` (${e instanceof Error ? e.message : 'error desconocido'}).` +
                    ' Marcala a mano desde la bandeja: si no, se convierte dos veces.',
                );
              });
            }
            setVista({ tipo: volverA });
          }}
        />
      )}
    </>
  );
}
