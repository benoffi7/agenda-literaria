/**
 * Organizador siempre; tallerista o autor invitado según el tipo (§11), y el
 * libro presentado en presentación y charla (DEC-1).
 */
import { useEffect, useRef, useState } from 'react';
import { Seccion, TextoConSugerencias } from '@/components/admin/campos-del-panel';
import { Campo, claseInput } from '@/components/campos/Campo';
import { handleInstagram } from '@/lib/enlaceSeguro';
import { muestraLibro } from '@/lib/formulario/condicionales';
import { avisoDelFormulario } from '@/lib/organizadorDeRelleno';
import { opcionDeOrganizador } from '@/lib/formulario/organizador';
import { useOpciones } from '@/components/admin/useOpciones';
import { useContactoDeOrganizador } from '@/components/admin/useContactoDeOrganizador';
import { slugify } from '@/lib/slugify';
import type { RolDelPanel } from '@/lib/rolDelPanel';
import type { PropsSeccion } from '@/components/admin/formulario/PropsSeccion';

type Props = PropsSeccion & {
  /** Roadmap 2.6 — para leer, con lo que esta cuenta puede ver, el contacto de sus otras actividades. */
  rol: RolDelPanel;
  ciudad?: string;
  esTaller: boolean;
  esCharla: boolean;
  /** "Tallerista" o "Autor o autora invitada", según el tipo. */
  nombrePersona: string;
};

/**
 * Lo que se lee debajo de los dos campos de Instagram. Es la ayuda corta de un
 * campo puntual, así que va en la prop `ayuda` de `Campo` y no en `ayuda.ts`
 * (regla de proceso, `docs/05-patrones.md`): se lee al lado del campo, que es
 * donde importa.
 *
 * **Nombra las dos ramas, y la segunda no es un adorno.** Lo señaló el
 * `auditor-privacidad`: una ayuda que promete solo «queda casabrandon» convierte
 * «no pasó nada» en «el sistema lo revisó y estaba bien», y el valor que el
 * saneador no reconoce es exactamente el que sale **crudo** a la descripción del
 * evento de Calendar (B-1145) y al pie del posteo para redes (B-1142). Antes de
 * B-1144 ver el link pegado tal cual no significaba nada; con media ayuda pasaría
 * a significar lo contrario de lo que pasa. La corrección al vuelo no puede
 * comerse la única señal que queda, porque D-767 ya decidió que acá no se frena
 * nada.
 */
const AYUDA_INSTAGRAM =
  'Podés pegar el link del perfil: al salir del campo queda «casabrandon». ' +
  'Si no lo reconocemos, te lo avisamos acá abajo — revisalo, se publica tal cual.';

/**
 * **El cartel de lo que el saneador no reconoce** — B-1190, D-900.
 *
 * D-767 decidió «no frenar», no «no avisar». Hasta B-1190 la única señal de un
 * valor que `handleInstagram` no entiende era que el campo **no cambiaba**, y
 * desde B-1144 eso se lee al revés: con un campo que se corrige solo, «quedó
 * como lo pegué» parece «ya estaba bien». Y ese valor sale crudo al pie del
 * posteo para redes (B-1142). El cartel pone la evidencia donde pasa el caso.
 *
 * **No bloquea nada**: no es un `error` de `Campo` —ése marca
 * `data-campo-con-error` y el scroll de B-184 lo trataría como un rechazo— sino
 * un hijo más, con el estilo de la advertencia de `CoordenadasSede`. Va con
 * `role="status"` y no `alert` porque aparece también al abrir una actividad
 * que ya lo tenía guardado, y un `alert` al montar interrumpe al lector de
 * pantalla por algo que nadie acaba de hacer.
 *
 * La condición es la de `conHandle` dada vuelta: hay texto y el saneador
 * devuelve `null`, o sea que se va a guardar —y publicar— tal cual.
 */
const AVISO_INSTAGRAM_NO_RECONOCIDO =
  'No lo reconocimos como una cuenta de Instagram: se va a publicar tal cual.';

const instagramNoReconocido = (valor: string): boolean =>
  valor.trim() !== '' && handleInstagram(valor) === null;

/**
 * El cartel de abajo del campo. **No aparece mientras se tipea**: a medio
 * escribir, `instagram.com/ca` todavía no es nada, y un aviso que se prende y
 * se apaga tecla por tecla es ruido — el mismo argumento por el que el saneo va
 * en el `onBlur`. Se muestra con el valor asentado: después de salir del campo,
 * o desde el vamos si la actividad ya lo traía guardado.
 */
function AvisoInstagram({ id, valor, editando }: { id: string; valor: string; editando: boolean }) {
  if (editando || !instagramNoReconocido(valor)) return null;
  return (
    <p id={id} role="status" className="text-xs font-medium text-tinta/70">
      <span aria-hidden>⚠</span> {AVISO_INSTAGRAM_NO_RECONOCIDO}
    </p>
  );
}

/**
 * **El Instagram se corrige al salir del campo** — B-1144, D-767.
 *
 * Quien pega `https://www.instagram.com/casabrandon/?igsh=…` —el botón
 * «Compartir» de Instagram, que es la forma real en que se copia una cuenta—
 * ve `casabrandon` en cuanto sale del campo. El saneador es `handleInstagram`,
 * el mismo de las cuatro guías, de la ficha pública (B-1141) y de la bandeja de
 * propuestas: acá no hay un regex propio, porque una segunda implementación del
 * alfabeto del handle es la clase de bug de B-88.
 *
 * ── Esto no inventa una regla: muestra la que ya existe ────────────────────
 * `formADocumento` normaliza este mismo campo con este mismo saneador desde
 * B-928 (`lib/actividades.ts`, `conHandle`). O sea que lo guardado ya salía
 * como handle; lo que faltaba era **verlo antes de guardar**. Por eso la
 * corrección vive acá y no en `lib/formulario/`: la regla del modelo ya está
 * escrita del otro lado, y esto es su eco en la pantalla. Es el principio de
 * `CoordenadasSede` con `parsearCoordenadas` —el `onBlur` aplica una función
 * pura de `lib/` y el componente sigue siendo presentación—, con el mecanismo
 * cambiado porque allá hay un buffer `texto` que se vacía al acertar y acá el
 * campo **es** el valor del formulario: lo que evita reescribir de más no es el
 * buffer sino la comparación de abajo.
 *
 * ── Lo que el saneador no entiende NO se toca, y es a propósito ────────────
 * `handleInstagram` devuelve `null` para lo que no reconoce —«Casa Brandon /
 * IG», un handle con una barra adentro, un link a un posteo—. En ese caso el
 * campo **queda exactamente como se tipeó**: no se borra, no se recorta y no se
 * frena nada. Borrarlo sería perder la única copia de lo que alguien escribió
 * para castigar un formato, y dejaría a quien edita sin saber qué corregir; es
 * el mismo criterio que `conHandle` al guardar y que `arrobaInstagram` al
 * mostrar. Si aparece un valor así, se publica igual: la actividad sale, y en
 * la ficha ese texto se muestra sin arroba y sin link. Lo que sí pasa desde
 * B-1190 es un cartel debajo del campo —`AvisoInstagram`, arriba—: no frenar
 * no es lo mismo que no avisar.
 *
 * ── El caso en que el saneador entendía de más — B-1160, ya cerrado ───────
 * Hasta B-1160, `handleInstagram` cortaba por `?`/`#` cualquier valor, y
 * `casa#brandon` quedaba en `casa`: **la cuenta de otra persona**. Desde B-1160
 * el corte va solo detrás de `instagram.com/`, así que ese valor queda como se
 * tipeó. El arreglo fue del saneador y no de acá —una guarda local habría sido
 * la segunda implementación del alfabeto del handle—, y el test de
 * `tests/seccionQuien.render.test.tsx` fija el caso ya dado vuelta.
 *
 * ── El costo aceptado, escrito acá para que no se lea como un descuido ─────
 * D-767 — este campo queda con un criterio **distinto** del de las cuatro guías
 * (librerías, bibliotecas, lugares, suscripciones), que sí frenan cuando el
 * Instagram no es un handle — y frenan **todo guardado**, no solo el publicado:
 * la regla de su `superRefine` corre igual para guardar y para publicar, y
 * `firestore.rules` rechaza la misma forma en cualquier escritura, así que allá
 * ni un borrador se guarda (B-1541). Son dos criterios para el mismo dato en el
 * mismo panel: acá se corrige, allá se frena. La tabla de los criterios es
 * `docs/03-modelo-de-datos.md` § «Los campos de Instagram, campo por campo».
 * El dueño eligió esto el 2026-09-22, con el costo a la vista y contra
 * la recomendación, porque publicar una actividad no puede depender de cómo se
 * tipeó una cuenta de Instagram. No es una inconsistencia que quedó: es la
 * decisión.
 *
 * ── La expresión es la misma que la de `conHandle`, letra por letra ───────
 * `handleInstagram(crudo) ?? crudo.trim()`, y eso incluye el `.trim()` del
 * caso no reconocido. Lo señaló el `auditor-trampas`: con `?? crudo` a secas,
 * «Casa Brandon / IG » se quedaba con el espacio en pantalla y lo perdía al
 * guardar, así que el campo mostraba una cosa y el documento guardaba otra. Es
 * cosmético, pero un campo que miente sobre lo que va a guardar es justo lo que
 * este ítem vino a cerrar: la promesa acá es **lo que ves es lo que se
 * guarda**, y para eso las dos expresiones tienen que ser la misma. Sacar el
 * texto no es tocarlo: no se pierde nada de lo que alguien escribió.
 *
 * Solo escribe si el saneado difiere de lo tipeado. Un blur que no cambia nada
 * no toca el formulario, así que tabular por encima del campo no dispara el
 * «hay cambios sin guardar» de `useFormularioSucio` ni el autoguardado — la
 * misma precaución que el docblock de `GaleriaEditor` sobre medir al abrir.
 */
const alSalirDelInstagram = (crudo: string, guardar: (saneado: string) => void): void => {
  // La misma expresión que `conHandle` (`lib/actividades.ts`), a propósito: si
  // las dos se separan, el campo vuelve a mostrar algo distinto de lo guardado.
  const saneado = handleInstagram(crudo) ?? crudo.trim();
  if (saneado !== crudo) guardar(saneado);
};

export function SeccionQuien({
  form,
  set,
  errorDe,
  uid,
  rol,
  ciudad = '',
  esTaller,
  esCharla,
  nombrePersona,
}: Props) {
  // B-1190 — qué campo de Instagram se está tipeando ahora, para no avisar a
  // medio escribir. Uno solo alcanza: el foco está en un campo por vez.
  const [editando, setEditando] = useState<'org' | 'persona' | null>(null);
  const instagramPersona = form.tallerista?.instagram ?? '';
  /*
   * Roadmap 2.6 — si lo escrito es un organizador que ya existe y falta su
   * Instagram o su web, se ofrecen los de sus otras actividades. Solo se pide la
   * lectura cuando hay algo que ofrecer (ver `useContactoDeOrganizador`).
   */
  const { valores: organizadores } = useOpciones('organizador', uid);
  const existente = opcionDeOrganizador(form.organizador.nombre, organizadores);
  const sinInstagram = !form.organizador.instagram.trim();
  const sinWeb = !form.organizador.web.trim();
  const contacto = useContactoDeOrganizador(
    existente && (sinInstagram || sinWeb) ? existente.slug : null,
    rol,
    uid,
    ciudad,
  );
  const ofrecerInstagram = sinInstagram ? (contacto?.instagram ?? null) : null;
  const ofrecerWeb = sinWeb ? (contacto?.web ?? null) : null;
  /*
   * B-2258 — **al elegir un organizador de la lista, su contacto se completa
   * solo** (pedido del dueño del 2026-12-06; antes, roadmap 2.6, solo se ofrecía
   * con «Completar»). Tres guardas, y cada una evita un caso real:
   *
   *  - **No al abrir.** El organizador con el que se abrió la actividad no se
   *    completa solo: abrir no puede ensuciar el formulario ni disparar el
   *    autoguardado. Para ése sigue el botón «Completar». Se compara **el
   *    nombre escrito al abrir** y no la opción: la lista de organizadores llega
   *    después del primer render, y con la opción el organizador de siempre
   *    parecía «recién elegido» en cuanto la lista cargaba.
   *  - **Solo los campos vacíos.** Lo que alguien escribió no se pisa.
   *  - **Se deshace si el nombre cambia.** Tipear «Casa Brandon» y seguir a
   *    «Casa Brandon Sur» no puede dejar puesto el Instagram de la primera: lo
   *    completado se borra si sigue igual a como se puso.
   */
  const nombreAlAbrir = useRef(slugify(form.organizador.nombre));
  const completado = useRef<{ slug: string; instagram: string; web: string } | null>(null);
  const [avisoCompletado, setAvisoCompletado] = useState(false);
  const slugActual = existente?.slug ?? null;
  useEffect(() => {
    const previo = completado.current;
    if (previo && previo.slug !== slugActual) {
      completado.current = null;
      setAvisoCompletado(false);
      const instagram = form.organizador.instagram === previo.instagram ? '' : form.organizador.instagram;
      const web = form.organizador.web === previo.web ? '' : form.organizador.web;
      if (instagram !== form.organizador.instagram || web !== form.organizador.web) {
        set('organizador', { ...form.organizador, instagram, web });
        return;
      }
    }
    if (!slugActual || completado.current) return;
    if (slugify(form.organizador.nombre) === nombreAlAbrir.current) return;
    if (!ofrecerInstagram && !ofrecerWeb) return;
    const instagram = ofrecerInstagram ? ofrecerInstagram.texto : form.organizador.instagram;
    const web = ofrecerWeb ? ofrecerWeb.texto : form.organizador.web;
    completado.current = { slug: slugActual, instagram, web };
    setAvisoCompletado(true);
    set('organizador', { ...form.organizador, instagram, web });
  }, [slugActual, ofrecerInstagram, ofrecerWeb, form.organizador, set]);
  const avisoOrganizador = avisoDelFormulario(
    form.organizador.nombre,
    form.modalidades.flatMap((m) => [m.sede?.barrio ?? '', m.sede?.ciudad ?? '']).filter(Boolean),
  );
  return (
    <Seccion ancla="quien" titulo="Quién" conAyuda>
      <div className="grid gap-4 sm:grid-cols-2 @5xl:grid-cols-3">
        <Campo label="Organizador" htmlFor="org-nombre" requerido error={errorDe('organizador.nombre')}>
          {/*
            Roadmap 1.5 (B-2172) — se escribe, no se elige: la caja autocompleta
            contra `/opciones/organizador`, y al guardar `resolverOrganizador`
            reusa la opción que ya existe o da de alta la nueva.
          */}
          <TextoConSugerencias
            campo="organizador"
            uid={uid}
            id="org-nombre"
            value={form.organizador.nombre}
            onChange={(nombre) => set('organizador', { ...form.organizador, nombre })}
            avisoDeNuevo="Es nuevo: se suma a la lista de organizadores al guardar."
            describedBy={avisoOrganizador ? 'org-nombre-aviso' : undefined}
          />
          {/*
            Lo que el tablero marca al día siguiente («A conf», una cuenta, el
            barrio), dicho en el momento de cargar. No frena el guardado (D-767).
          */}
          {avisoOrganizador && (
            <p id="org-nombre-aviso" role="status" className="text-xs font-medium text-tinta/70">
              {avisoOrganizador}
            </p>
          )}
          {/*
            B-2258 — lo que se completó solo se dice, para que nada cambie a
            escondidas. El botón queda para el organizador con el que se abrió.
          */}
          {avisoCompletado && (
            <p role="status" className="text-xs text-tinta/70">
              Completamos su contacto con el de sus otras actividades. Revisalo.
            </p>
          )}
          {!avisoCompletado && (ofrecerInstagram || ofrecerWeb) && (
            <p className="text-xs text-tinta/70">
              Sus otras actividades dicen{' '}
              {[ofrecerInstagram?.texto, ofrecerWeb?.texto].filter(Boolean).join(' · ')}.{' '}
              <button
                type="button"
                className="font-medium underline underline-offset-2"
                onClick={() =>
                  set('organizador', {
                    ...form.organizador,
                    instagram: ofrecerInstagram ? ofrecerInstagram.texto : form.organizador.instagram,
                    web: ofrecerWeb ? ofrecerWeb.texto : form.organizador.web,
                  })
                }
              >
                Completar
              </button>
            </p>
          )}
        </Campo>
        <Campo label="Instagram del organizador" htmlFor="org-instagram" ayuda={AYUDA_INSTAGRAM}>
          <input
            id="org-instagram"
            className={claseInput}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={form.organizador.instagram}
            aria-describedby={
              instagramNoReconocido(form.organizador.instagram) ? 'org-instagram-aviso' : undefined
            }
            onChange={(e) => {
              setEditando('org');
              set('organizador', { ...form.organizador, instagram: e.target.value });
            }}
            // B-1144 — el saneado va al salir del campo y no en cada tecla: a
            // medio tipear, `instagram.com/ca` todavía no es nada, y recortarlo
            // mientras alguien escribe le mueve el cursor de abajo de los dedos.
            onBlur={(e) => {
              setEditando(null);
              alSalirDelInstagram(e.target.value, (handle) =>
                set('organizador', { ...form.organizador, instagram: handle }),
              );
            }}
            placeholder="@casabrandon o el link del perfil"
          />
          <AvisoInstagram
            id="org-instagram-aviso"
            valor={form.organizador.instagram}
            editando={editando === 'org'}
          />
        </Campo>
        <Campo label="Web del organizador" htmlFor="org-web" className="sm:col-span-full">
          <input
            id="org-web"
            className={claseInput}
            value={form.organizador.web}
            onChange={(e) => set('organizador', { ...form.organizador, web: e.target.value })}
            placeholder="https://…"
          />
        </Campo>
      </div>

      {(esTaller || esCharla) && (
        <div className="mt-4 border-t border-borde pt-4">
          <div className="grid gap-4 sm:grid-cols-2 @5xl:grid-cols-3">
            <Campo label={nombrePersona} htmlFor="persona-nombre">
              <input
                id="persona-nombre"
                className={claseInput}
                value={form.tallerista?.nombre ?? ''}
                onChange={(e) =>
                  set('tallerista', {
                    bio: form.tallerista?.bio ?? '',
                    instagram: form.tallerista?.instagram ?? '',
                    nombre: e.target.value,
                  })
                }
              />
            </Campo>
            <Campo label="Instagram" htmlFor="persona-instagram" ayuda={AYUDA_INSTAGRAM}>
              <input
                id="persona-instagram"
                className={claseInput}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={instagramPersona}
                aria-describedby={
                  instagramNoReconocido(instagramPersona) ? 'persona-instagram-aviso' : undefined
                }
                onChange={(e) => {
                  setEditando('persona');
                  set('tallerista', {
                    nombre: form.tallerista?.nombre ?? '',
                    bio: form.tallerista?.bio ?? '',
                    instagram: e.target.value,
                  });
                }}
                // El mismo saneo que el del organizador, y por eso pasa por la
                // misma función: son dos campos del mismo dato, y una copia acá
                // es la que se olvida de corregir el día que cambie la regla.
                onBlur={(e) => {
                  setEditando(null);
                  alSalirDelInstagram(e.target.value, (handle) =>
                    set('tallerista', {
                      nombre: form.tallerista?.nombre ?? '',
                      bio: form.tallerista?.bio ?? '',
                      instagram: handle,
                    }),
                  );
                }}
                placeholder="@casabrandon o el link del perfil"
              />
              <AvisoInstagram
                id="persona-instagram-aviso"
                valor={instagramPersona}
                editando={editando === 'persona'}
              />
            </Campo>
            <Campo label="Bio" htmlFor="persona-bio" className="sm:col-span-full">
              <textarea
                id="persona-bio"
                className={`${claseInput} min-h-20`}
                value={form.tallerista?.bio ?? ''}
                onChange={(e) =>
                  set('tallerista', {
                    nombre: form.tallerista?.nombre ?? '',
                    instagram: form.tallerista?.instagram ?? '',
                    bio: e.target.value,
                  })
                }
              />
            </Campo>
          </div>
        </div>
      )}

      {/*
        DEC-1 — el libro presentado. Aparece en presentación y charla, los dos
        tipos en los que la persona al frente es «autor o autora invitada», y
        además en cualquier actividad que ya lo tenga cargado: lo que se publica
        tiene que poder verse y borrarse desde donde se cargó.

        La condición es del modelo y vive en `formulario/condicionales.ts`
        (B-70), no acá: se importa en lugar de recibirse como prop porque
        depende del contenido del formulario y no solo del tipo, y escribirla en
        el `.tsx` es lo que hace que el campo se esconda en un caso donde el
        documento —y las dos salidas públicas— lo siguen teniendo.
      */}
      {muestraLibro(form) && (
        <div className="mt-4 border-t border-borde pt-4">
          <div className="grid gap-4 sm:grid-cols-2 @5xl:grid-cols-3">
            <Campo
              label="Libro presentado"
              htmlFor="libro-titulo"
              error={errorDe('libro.titulo')}
              ayuda="Se publica en el sitio y en el evento del calendario."
            >
              <input
                id="libro-titulo"
                className={claseInput}
                value={form.libro.titulo}
                onChange={(e) => set('libro', { ...form.libro, titulo: e.target.value })}
                placeholder="Los detectives salvajes"
              />
            </Campo>
            <Campo
              label="Autor del libro"
              htmlFor="libro-autor"
              error={errorDe('libro.autor')}
              ayuda="Solo si es distinto de la persona invitada."
            >
              <input
                id="libro-autor"
                className={claseInput}
                value={form.libro.autor}
                onChange={(e) => set('libro', { ...form.libro, autor: e.target.value })}
                placeholder="Roberto Bolaño"
              />
            </Campo>
          </div>
        </div>
      )}
    </Seccion>
  );
}
