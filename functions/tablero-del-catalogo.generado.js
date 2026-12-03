// GENERADO por `npm run generar:tablero` desde src/lib/tableroDelCatalogo.ts — no editar a mano.
// B-379, D-1297. Lo ata tests/tablero-del-catalogo.test.ts.
// @ts-nocheck — el tipado vive en el .ts de origen.


// functions/slugify.js
var slugify = (s) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// functions/geografia.js
var SLUG_CABA = "caba";
var PROVINCIAS = [
  { slug: SLUG_CABA, label: "Ciudad Aut\xF3noma de Buenos Aires" },
  { slug: "buenos-aires", label: "Buenos Aires" },
  { slug: "catamarca", label: "Catamarca" },
  { slug: "chaco", label: "Chaco" },
  { slug: "chubut", label: "Chubut" },
  { slug: "cordoba", label: "C\xF3rdoba" },
  { slug: "corrientes", label: "Corrientes" },
  { slug: "entre-rios", label: "Entre R\xEDos" },
  { slug: "formosa", label: "Formosa" },
  { slug: "jujuy", label: "Jujuy" },
  { slug: "la-pampa", label: "La Pampa" },
  { slug: "la-rioja", label: "La Rioja" },
  { slug: "mendoza", label: "Mendoza" },
  { slug: "misiones", label: "Misiones" },
  { slug: "neuquen", label: "Neuqu\xE9n" },
  { slug: "rio-negro", label: "R\xEDo Negro" },
  { slug: "salta", label: "Salta" },
  { slug: "san-juan", label: "San Juan" },
  { slug: "san-luis", label: "San Luis" },
  { slug: "santa-cruz", label: "Santa Cruz" },
  { slug: "santa-fe", label: "Santa Fe" },
  { slug: "santiago-del-estero", label: "Santiago del Estero" },
  { slug: "tierra-del-fuego", label: "Tierra del Fuego" },
  { slug: "tucuman", label: "Tucum\xE1n" }
];
var ALIAS_DE_CABA = [
  SLUG_CABA,
  "ciudad-de-buenos-aires",
  "ciudad-autonoma-de-buenos-aires",
  "capital-federal"
];
var esCaba = (valor) => Boolean(valor) && ALIAS_DE_CABA.includes(slugify(valor));
var esProvincia = (valor) => {
  if (!valor) return false;
  const slug = slugify(valor);
  return PROVINCIAS.some((p) => p.slug === slug) || ALIAS_DE_CABA.includes(slug);
};
var provinciaDeSede = (sede) => {
  if (!sede) return "";
  if (sede.provincia) return slugify(sede.provincia);
  return esCaba(sede.ciudad) ? SLUG_CABA : "";
};
var geografiaNormalizada = (sede) => ({
  provincia: provinciaDeSede(sede),
  barrio: sede?.barrio ?? "",
  /*
   * **Los alias de CABA colapsan al slug canónico** — B-967. Sin esto, una ficha
   * de guía guardada con «Ciudad de Buenos Aires» quedaría como
   * `ciudad-de-buenos-aires` y sería una **segunda CABA** en la taxonomía: dos
   * chips, dos hubs y dos filtros para el mismo lugar.
   */
  ciudad: sede?.ciudad ? esCaba(sede.ciudad) ? SLUG_CABA : slugify(sede.ciudad) : ""
});
var geografiaQueNoCierra = (sede) => {
  if (!sede) return null;
  const { provincia, barrio, ciudad } = geografiaNormalizada(sede);
  if (barrio && (esProvincia(barrio) || esProvincia(slugify(barrio).replace(/^provincia-de-/, ""))))
    return "barrio-es-provincia";
  if (provincia && ciudad && esCaba(provincia) !== esCaba(ciudad)) return "caba-y-otra-ciudad";
  if (barrio && provincia && !esCaba(provincia)) return "barrio-fuera-de-caba";
  if (barrio && !provincia && ciudad && !esCaba(ciudad)) return "barrio-fuera-de-caba";
  return null;
};

// functions/calendario.js
var TIMEZONE = "America/Argentina/Buenos_Aires";
var sinHorario = (sesion) => sesion?.horarioAConfirmar === true;
var SIN_COSTO = ["gratis", "a-la-gorra"];
var esSinCosto = (slugArancel) => SIN_COSTO.includes(slugArancel);
var admiteMonto = (slugArancel) => Boolean(slugArancel) && !esSinCosto(slugArancel);
var milisDe = (t) => {
  if (t == null) return null;
  if (typeof t.toMillis === "function") return t.toMillis();
  if (t instanceof Date) return t.getTime();
  if (typeof t === "number") return Number.isFinite(t) ? t : null;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
};
var paraOrdenar = (t) => milisDe(t) ?? 0;
var comisionDe = (actividad, sesion) => {
  const id = sesion?.comisionId;
  if (!id) return null;
  return (actividad?.comisiones ?? []).find((c) => c?.id === id) ?? null;
};
var hermanasDeComision = (actividad, sesion) => {
  const sesiones = actividad?.sesiones ?? [];
  const comision = comisionDe(actividad, sesion);
  if (!comision) {
    return sesiones.filter((s) => !comisionDe(actividad, s));
  }
  return sesiones.filter((s) => s?.comisionId === comision.id);
};
var numeroDeEncuentro = (actividad, sesion) => {
  const sesiones = hermanasDeComision(actividad, sesion);
  const ordenadas = [...sesiones].sort((a, b) => paraOrdenar(a?.inicio) - paraOrdenar(b?.inicio));
  const i = ordenadas.findIndex((s) => s?.id === sesion?.id);
  if (i === -1) return null;
  return { indice: i + 1, total: ordenadas.length };
};
var elEventoNumeraElCiclo = (actividad) => actividad?.esCiclo === true && (actividad?.sesiones ?? []).length >= 2;
var debeExistir = (actividad, sesion) => actividad?.estado === "publicado";

// src/lib/meses.ts
var MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre"
];

// src/lib/sesiones.ts
var DOS_HORAS_MS = 2 * 60 * 60 * 1e3;
var OFFSET_ARGENTINA_MS = -3 * 60 * 60 * 1e3;
var instanteDeTimestamp = (valor) => {
  const fecha = valor && typeof valor.toDate === "function" ? valor.toDate() : null;
  return fecha && !Number.isNaN(fecha.getTime()) ? fecha : null;
};
var proximaVentana = (encuentros, ahora) => {
  let proximo = null;
  for (const e of encuentros) {
    if (e.cancelada) continue;
    const inicio = e.inicio;
    const fin = e.fin ?? inicio;
    if (!inicio || !fin || fin.getTime() < ahora.getTime()) continue;
    if (!proximo || inicio.getTime() < proximo.getTime()) proximo = inicio;
  }
  return proximo;
};

// src/lib/calendarioPanel.ts
var partesCiviles = (instante) => {
  const partes2 = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(instante);
  const parte = (tipo) => partes2.find((p) => p.type === tipo)?.value ?? "";
  return { anio: parte("year"), mes: parte("month"), dia: parte("day") };
};
var claveDia = (instante) => {
  const { anio, mes, dia } = partesCiviles(instante);
  return `${anio}-${mes}-${dia}`;
};
var horaLegible = (instante) => new Intl.DateTimeFormat("es-AR", {
  timeZone: TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
}).format(instante);
var HORA_SIN_HORARIO = "\xBFhora?";
var estadoPublicacion = (actividad, sesion) => {
  const deberiaExistir = debeExistir(actividad, sesion);
  const existe = Boolean(sesion.calendarEventId);
  if (deberiaExistir) {
    if (!existe) return "falta-en-calendario";
    return sesion.cancelada ? "encuentro-cancelado" : "en-calendario";
  }
  if (existe) return "sobra-en-calendario";
  if (actividad.estado === "publicado") return "falta-en-calendario";
  return actividad.estado;
};
var encuentrosDe = (actividades) => {
  const encuentros = [];
  for (const actividad of actividades) {
    const ordenadas = (actividad.sesiones ?? []).map((sesion) => ({ sesion, inicio: instanteDeTimestamp(sesion.inicio) })).filter((s) => s.inicio !== null).sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
    ordenadas.forEach(({ sesion, inicio }) => {
      const numero = numeroDeEncuentro(actividad, sesion);
      encuentros.push({
        actividadId: actividad.id,
        titulo: actividad.titulo,
        tipo: actividad.tipo,
        estadoActividad: actividad.estado,
        sesionId: sesion.id,
        inicio,
        fin: instanteDeTimestamp(sesion.fin) ?? inicio,
        dia: claveDia(inicio),
        hora: sinHorario(sesion) ? HORA_SIN_HORARIO : horaLegible(inicio),
        horarioAConfirmar: sinHorario(sesion),
        tema: sesion.tema ?? null,
        cancelada: sesion.cancelada,
        indice: numero?.indice ?? 1,
        total: numero?.total ?? ordenadas.length,
        // B-163, D-292 — misma puerta que el evento público: no una propia.
        numeraElCiclo: elEventoNumeraElCiclo(actividad),
        estado: estadoPublicacion(actividad, sesion)
      });
    });
  }
  return encuentros.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
};
var yaPaso = (encuentro, ahora) => encuentro.fin.getTime() < ahora.getTime();

// src/lib/enlaceSeguro.ts
var urlSegura = (crudo) => {
  const texto = (crudo ?? "").trim();
  if (!texto || texto.startsWith("@")) return null;
  const candidato = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(texto) ? texto : `https://${texto}`;
  try {
    const url = new URL(candidato);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.replace(/\.$/, "");
    const local = host === "localhost" || host.startsWith("[");
    if (!host.includes(".") && !local || host.includes("_") || url.username || url.password)
      return null;
    return url.toString();
  } catch {
    return null;
  }
};

// src/lib/fechasPublicas.ts
var ZONA = TIMEZONE;
var FORMATEADORES = /* @__PURE__ */ new Map();
var fmt = (opciones) => {
  const clave = JSON.stringify(opciones);
  let f = FORMATEADORES.get(clave);
  if (!f) {
    f = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, ...opciones });
    FORMATEADORES.set(clave, f);
  }
  return f;
};
var partes = (d) => Object.fromEntries(
  fmt({
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "longOffset"
  }).formatToParts(d).map((p) => [p.type, p.value])
);
var claveDeDia = (d) => {
  const p = partes(d);
  return `${p.year}-${p.month}-${p.day}`;
};
var anclaDeDia = (clave) => {
  const [anio, mes, dia] = clave.split("-").map(Number);
  return new Date(Date.UTC(anio ?? 1970, (mes ?? 1) - 1, dia ?? 1, 12));
};
var diaDesplazado = (clave, dias) => {
  const d = anclaDeDia(clave);
  d.setUTCDate(d.getUTCDate() + dias);
  return claveDeDia(d);
};
var diaDeSemana = (clave) => anclaDeDia(clave).getUTCDay();

// functions/busqueda.js
var normalize = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
var CAMPOS_DE_SEARCH_TEXT = Object.freeze(
  /** @type {const} */
  [
    "titulo",
    "descripcion",
    "modalidades",
    "sede",
    "organizador",
    "tallerista",
    "libro"
  ]
);

// src/lib/normalize.ts
var normalize2 = normalize;

// src/lib/formulario/duplicados.ts
var VACIAS = /* @__PURE__ */ new Set([
  "a",
  "al",
  "con",
  "de",
  "del",
  "el",
  "en",
  "la",
  "las",
  "lo",
  "los",
  "para",
  "por",
  "se",
  "sobre",
  "su",
  "un",
  "una",
  "y",
  "e",
  "o",
  "club",
  "clubes",
  "lectura",
  "lecturas",
  "taller",
  "talleres",
  "escritura",
  "encuentro",
  "encuentros",
  "presentacion",
  "charla",
  "ciclo",
  "libro",
  "edicion",
  "jornada",
  "clase",
  "presencial",
  "virtual",
  "online",
  "on",
  "line",
  "hibrido",
  // Medido contra el catálogo del 2026-09-28: sin estas, «Feria de libros en Verne» y
  // «Encuentros de escritores y feria de libros» daban aviso por dos palabras que
  // aparecen en media agenda.
  "feria",
  "ferias",
  "libros",
  "book",
  "seminario",
  "intensivo",
  "escritores",
  "escritoras",
  "presentaciones",
  "charlas",
  "noche",
  "festival",
  // Las fechas escritas en el título: «Octubre», «Sábados», «17-10». Dos actividades
  // del mismo día comparten la fecha por definición, así que no dicen nada. Los
  // meses salen de `meses.ts`; «setiembre» es la otra grafía que se tipea.
  ...MESES,
  "setiembre",
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
  "sabados",
  "domingo",
  "domingos"
]);
var MS_MISMA_HORA = 60 * 60 * 1e3;

// functions/derivados.js
var filaPideSede = (m) => m === "presencial" || m === "hibrido";
var filaPideOnline = (m) => m === "virtual" || m === "hibrido";
var modalidadResultante = (filas = []) => {
  if (filas.length === 0) return "presencial";
  const hayPresencial = filas.some((f) => filaPideSede(f?.modalidad));
  const hayVirtual = filas.some((f) => filaPideOnline(f?.modalidad));
  if (hayPresencial && hayVirtual) return "hibrido";
  return hayVirtual ? "virtual" : "presencial";
};
var CAMPOS_DERIVADOS = Object.freeze(
  /** @type {const} */
  ["modalidad", "sede", "online", "searchText", "ciudades"]
);
var DERIVADOS_PUBLICOS = CAMPOS_DERIVADOS.filter((c) => c !== "ciudades");

// src/lib/modalidades.ts
var modalidadResultante2 = modalidadResultante;
var modalidadesQueOfrece = (filas = []) => [.../* @__PURE__ */ new Set([...filas.map((f) => f.modalidad), modalidadResultante2(filas)])];

// src/types/actividad.ts
var MODALIDADES = ["presencial", "virtual", "hibrido"];
var ESTADOS = ["borrador", "pendiente", "publicado", "cancelado"];

// src/lib/filtrosActividades.ts
var proximoEncuentro = (actividad, ahora) => proximaVentana(
  (actividad.sesiones ?? []).map((s) => ({
    inicio: instanteDeTimestamp(s.inicio),
    fin: instanteDeTimestamp(s.fin),
    cancelada: s.cancelada
  })),
  ahora
);
var tieneFuturo = (actividad, ahora) => proximoEncuentro(actividad, ahora) !== null;
var ORDEN_DE_PROVINCIA = PROVINCIAS.map((p) => p.slug);

// src/lib/imagenes.ts
var MAXIMO_BYTES = 3 * 1024 * 1024;
var imagenesPublicables = (imagenes = []) => imagenes.filter((i) => urlSegura(i.url) !== null);
var faltaElFlyer = (imagenes = []) => imagenesPublicables(imagenes).length === 0;
var ID_IMAGEN_MIGRADA = "img_legacy";
var imagenesDe = (doc) => {
  if (doc.imagenes) return doc.imagenes;
  if (!doc.imagenUrl) return [];
  return [
    {
      id: ID_IMAGEN_MIGRADA,
      url: doc.imagenUrl,
      epigrafe: "",
      // B-301 — vacío, como el epígrafe: el alternativo de un documento anterior
      // a la galería no existe, y el default de la salida pública sigue siendo el
      // título de la actividad (D-125, D-440). Constante y no derivado, por la
      // misma razón que el id: un default que variara marcaría el formulario como
      // sucio en cada apertura.
      textoAlternativo: "",
      origen: "externa",
      portada: true
    }
  ];
};

// src/lib/organizadorDeRelleno.ts
var RELLENO = [
  "a-conf",
  /*
   * Lo que se tipea, pasado por `slugify`, y no el slug de la plataforma «a
   * confirmar» (`SLUG_PLATAFORMA_A_CONFIRMAR`): coinciden en el texto y no en lo
   * que significan, así que no se atan (la clase de B-88 vigila esa copia).
   */
  slugify("A confirmar"),
  "aconf",
  "buscando",
  "lo-estoy-buscando",
  "sin-definir",
  "sin-organizador",
  "pendiente",
  "tbd",
  "xx",
  "xxx"
];
var CARACTERES_RAROS = /[|<>{}[\]\\^~]/;
var organizadorDeRelleno = (nombre, lugares = []) => {
  const crudo = (nombre ?? "").trim();
  if (!crudo) return null;
  const slug = slugify(crudo);
  if (RELLENO.includes(slug)) return "relleno";
  if (crudo.startsWith("@")) return "cuenta";
  if (CARACTERES_RAROS.test(crudo)) return "caracteres";
  if (slug && lugares.some((l) => slugify(l) === slug)) return "lugar";
  return null;
};

// src/lib/estadoDelCatalogo.ts
var MINIMO_DESCRIPCION = 80;
var DIAS_ESPERANDO = 30;
var DIAS_PROXIMOS = 30;
var MS_POR_DIA = 24 * 60 * 60 * 1e3;
var CLASES_DE_AVISO = [
  "inscripcion-cerrada",
  "lugar-que-no-cierra",
  "organizador-que-no-es",
  "sin-flyer",
  "sin-etiquetas",
  "descripcion-corta",
  "web-que-no-enlaza",
  "esperando"
];
var TEXTO = {
  "inscripcion-cerrada": {
    titulo: "Publicadas con la inscripci\xF3n ya cerrada y encuentros por venir",
    porque: "El sitio las sigue ofreciendo. Alguien va a escribir y no va a poder entrar."
  },
  /**
   * Roadmap 5.3 — la regla es `geografiaQueNoCierra` (`geografia.mjs`), sobre
   * **cada** fila de «Dónde» y no sobre la sede derivada: una actividad con una
   * fila bien y otra cruzada publica mal la segunda. Solo las que tienen fecha por
   * venir, porque el dueño decidió que lo pasado no se corrige (B-1124).
   *
   * **Va segundo** por el criterio de la lista —lo que le hace perder algo a
   * alguien de afuera—: el daño principal no es que no se encuentre filtrando
   * (eso es `sin-etiquetas`, más abajo), es que alguien vaya a otro lugar.
   */
  /**
   * Lo que enseñó B-2178: «A conf», «Buscando», una cuenta de Instagram, el barrio
   * o la ciudad cargados como organizador. La regla es `organizadorDeRelleno`. Va
   * después del lugar: es una página pública mal y una línea «Organiza» que no
   * dice quién, pero no manda a nadie a otro lugar.
   */
  "organizador-que-no-es": {
    titulo: "Publicadas con un organizador que no es un organizador",
    porque: "Dice \xABA conf\xBB, \xABBuscando\xBB, una cuenta de Instagram o el barrio en vez de qui\xE9n organiza. La ficha no dice qui\xE9n la hace, y el organizador sale con p\xE1gina propia en el sitio. Corregilo en \xABQui\xE9n\xBB."
  },
  "lugar-que-no-cierra": {
    titulo: "Publicadas con un lugar que no cierra",
    porque: "El barrio, la ciudad y la provincia se contradicen (un barrio porte\xF1o en otra ciudad, una provincia como barrio): el sitio muestra un lugar equivocado, y alguien puede ir adonde no es. Tampoco aparece al filtrar por el lugar de verdad."
  },
  "sin-flyer": {
    titulo: "Publicadas sin imagen",
    porque: "No aparecen en la cartelera, y el link compartido sale con la imagen gen\xE9rica del sitio."
  },
  "sin-etiquetas": {
    titulo: "Publicadas sin etiquetas",
    porque: "Est\xE1n en el sitio pero no se encuentran filtrando por etiqueta."
  },
  "descripcion-corta": {
    titulo: "Publicadas con una descripci\xF3n muy corta",
    porque: `Menos de ${MINIMO_DESCRIPCION} caracteres: el resultado en Google queda flaco y es lo que decide el clic.`
  },
  /**
   * B-813 — el único de los cuatro avisos de Google que **sí** es un defecto
   * nuestro, y el motivo de que sea el único está en el docblock de `enGoogle`.
   *
   * No es «al organizador le falta la web»: es que **hay una cargada y no
   * sirve**. Alguien la escribió, y las tres salidas la tiran sin decir nada —
   * la página de detalle cae a texto plano, el JSON-LD no emite `organizer.url`
   * y el texto para redes tampoco la enlaza—. `organizador.web` es texto libre
   * de verdad (`schema.ts` lo valida como texto opcional, no como URL), así que
   * nada lo frena en la carga.
   */
  "web-que-no-enlaza": {
    titulo: "Publicadas con una web del organizador que no enlaza",
    porque: "Est\xE1 cargada pero no es una direcci\xF3n: el sitio la muestra como texto y Google no la recibe. Suele ser una cuenta de Instagram o un mail pegado por error, o un espacio de m\xE1s."
  },
  esperando: {
    titulo: `Sin publicar y sin tocarse hace m\xE1s de ${DIAS_ESPERANDO} d\xEDas`,
    porque: "Es trabajo ya hecho que no est\xE1 rindiendo. Publicalo o descartalo."
  }
};
var senalar = (a) => ({ id: a.id, titulo: a.titulo });
var porTitulo = (a, b) => a.titulo.localeCompare(b.titulo, "es");
var repartir = (valores) => {
  const cuenta = /* @__PURE__ */ new Map();
  for (const v of valores) {
    if (!v) continue;
    cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  }
  return [...cuenta.entries()].map(([valor, cantidad]) => ({ valor, cantidad })).sort((a, b) => b.cantidad - a.cantidad || a.valor.localeCompare(b.valor, "es"));
};
var repartirFijo = (valores, vocabulario) => {
  const cuenta = /* @__PURE__ */ new Map();
  for (const v of valores) cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  return vocabulario.map((valor) => ({ valor, cantidad: cuenta.get(valor) ?? 0 })).filter((t) => t.cantidad > 0);
};
var descripcionCorta = (a) => (a.descripcion ?? "").trim().length < MINIMO_DESCRIPCION;
var inscripcionCerrada = (a, ahora) => {
  if (!a.inscripcion?.requiere) return false;
  const cierra = instanteDeTimestamp(a.inscripcion.cierra);
  return cierra !== null && cierra.getTime() < ahora.getTime();
};
var diceQuienLaDa = (a) => (a.tallerista?.nombre ?? "").trim() !== "";
var webCargada = (a) => (a.organizador?.web ?? "").trim() !== "";
var webEnlazable = (a) => urlSegura(a.organizador?.web) !== null;
var publicaPrecio = (a) => a.arancel?.tipo === "gratis" || a.arancel?.monto != null;
var sedesDe = (a) => {
  const filas = a.modalidades ?? [];
  return filas.length > 0 ? filas.map((f) => f.sede) : [a.sede];
};
var barriosQueOfrece = (a) => {
  const barrios = sedesDe(a).map((sede) => (sede?.barrio ?? "").trim()).filter((barrio) => barrio !== "");
  return [...new Set(barrios)];
};
var encuentrosVivos = (actividades) => actividades.filter((a) => a.estado !== "cancelado").map(
  (a) => (a.sesiones ?? []).filter((s) => !s.cancelada).map((s) => ({ inicio: instanteDeTimestamp(s.inicio), fin: instanteDeTimestamp(s.fin) })).filter((v) => v.fin !== null).map((v) => [v.inicio ?? v.fin, v.fin])
);
var estadoDelCatalogo = (actividades, ahora) => {
  const vigente = (a) => tieneFuturo(a, ahora) || (a.sesiones ?? []).length === 0;
  const todasLasPublicadas = actividades.filter((a) => a.estado === "publicado");
  actividades = actividades.filter(vigente);
  const publicadas = actividades.filter((a) => a.estado === "publicado");
  const conInscripcion = publicadas.filter((a) => a.inscripcion?.requiere === true);
  const admitenMonto = publicadas.filter((a) => admiteMonto(a.arancel?.tipo ?? ""));
  const ventanas = encuentrosVivos(actividades).flat();
  const limite = ahora.getTime() + DIAS_PROXIMOS * MS_POR_DIA;
  const viejo = ahora.getTime() - DIAS_ESPERANDO * MS_POR_DIA;
  const candidatos = {
    // El peor de los seis: el sitio ofrece algo a lo que no se puede entrar.
    "inscripcion-cerrada": publicadas.filter((a) => inscripcionCerrada(a, ahora)),
    "lugar-que-no-cierra": publicadas.filter(
      (a) => sedesDe(a).some((s) => geografiaQueNoCierra(s) !== null)
    ),
    "organizador-que-no-es": publicadas.filter(
      (a) => organizadorDeRelleno(
        a.organizador?.nombre,
        sedesDe(a).flatMap((s) => [s?.barrio ?? "", s?.ciudad ?? ""]).filter(Boolean)
      ) !== null
    ),
    "sin-flyer": publicadas.filter((a) => faltaElFlyer(imagenesDe(a))),
    "sin-etiquetas": publicadas.filter((a) => (a.tags ?? []).length === 0),
    "descripcion-corta": publicadas.filter(descripcionCorta),
    // B-813 — cargada **y** rota. Sin la primera mitad esto listaría a los
    // organizadores que simplemente no tienen web, que no es un defecto.
    "web-que-no-enlaza": publicadas.filter((a) => webCargada(a) && !webEnlazable(a)),
    esperando: actividades.filter(
      (a) => (a.estado === "borrador" || a.estado === "pendiente") && (instanteDeTimestamp(a.updatedAt)?.getTime() ?? Number.POSITIVE_INFINITY) < viejo
    )
  };
  return {
    total: actividades.length,
    porEstado: repartirFijo(
      actividades.map((a) => a.estado),
      ESTADOS
    ),
    porTipo: repartir(actividades.map((a) => a.tipo)),
    porArancel: repartir(actividades.map((a) => a.arancel?.tipo ?? "")),
    // B-702 — una fila por barrio ofrecido, sin repetir dentro de la misma
    // actividad. Como `porModalidad`, puede sumar más que `total`.
    porBarrio: repartir(actividades.flatMap(barriosQueOfrece)),
    // B-224 — cada actividad cuenta en **cada forma que ofrece**, con la misma
    // regla que el desplegable del listado (`modalidadesQueOfrece`): una con una
    // fila presencial y otra virtual cuenta en las tres. Contar solo la
    // resultante mentiría acá — «2 híbridas» no dice cuántas se pueden hacer
    // desde casa. La consecuencia, que la pantalla tiene que decir: estas
    // cantidades **suman más que el total**.
    porModalidad: repartirFijo(
      actividades.flatMap(
        (a) => modalidadesQueOfrece(a.modalidades ?? [{ modalidad: a.modalidad }])
      ),
      MODALIDADES
    ),
    ciclos: actividades.filter((a) => a.esCiclo).length,
    sueltas: actividades.filter((a) => !a.esCiclo).length,
    encuentros: {
      total: ventanas.length,
      porVenir: ventanas.filter(([, fin]) => fin.getTime() >= ahora.getTime()).length,
      enLosProximosDias: ventanas.filter(
        ([inicio, fin]) => fin.getTime() >= ahora.getTime() && inicio.getTime() <= limite
      ).length
    },
    publicadas: {
      total: publicadas.length,
      // Las publicadas de siempre, para la cifra de contexto: el resto del
      // tablero ya no las cuenta.
      historicas: todasLasPublicadas.length,
      conFuturo: publicadas.filter((a) => tieneFuturo(a, ahora)).length,
      conFlyer: publicadas.filter((a) => !faltaElFlyer(imagenesDe(a))).length,
      conEtiquetas: publicadas.filter((a) => (a.tags ?? []).length > 0).length,
      conDescripcionSuficiente: publicadas.filter((a) => !descripcionCorta(a)).length,
      // B-703 — el denominador de las dos últimas es `conInscripcion`, no
      // `publicadas`: un cupo en una actividad de entrada libre no dice nada.
      conInscripcion: conInscripcion.length,
      conCupo: conInscripcion.filter((a) => (a.inscripcion?.cupo ?? 0) > 0).length,
      completas: conInscripcion.filter((a) => a.inscripcion?.completo === true).length,
      // B-813 — tres proporciones, no tres avisos: ver el docblock de `enGoogle`.
      enGoogle: {
        conQuienLaDa: publicadas.filter(diceQuienLaDa).length,
        conWebDelOrganizador: publicadas.filter(webEnlazable).length,
        admitenMonto: admitenMonto.length,
        // Sobre `admitenMonto` y no sobre `publicadas`, y con la regla completa
        // del `Offer`: adentro de ese subconjunto `gratis` no existe, así que
        // esto es «tiene el número», dicho con la única derivación que hay.
        conMonto: admitenMonto.filter(publicaPrecio).length
      }
    },
    avisos: CLASES_DE_AVISO.filter((clase) => candidatos[clase].length > 0).map((clase) => ({
      clase,
      titulo: TEXTO[clase].titulo,
      porque: TEXTO[clase].porque,
      actividades: candidatos[clase].map(senalar).sort(porTitulo)
    }))
  };
};

// src/lib/ritmoDelCatalogo.ts
var SEMANAS_DEL_MAPA = 8;
var indiceDeSemana = (clave) => (diaDeSemana(clave) + 6) % 7;
var cuentaEnElRitmo = (e) => !e.cancelada && e.estadoActividad !== "cancelado";
var NIVELES = 3;
var MINIMO_PARA_ESCALA = 3;
var nivelDeIntensidad = (cantidad, maximo) => {
  if (cantidad <= 0) return 0;
  if (maximo < MINIMO_PARA_ESCALA) return 1;
  return Math.min(NIVELES, Math.ceil(cantidad / maximo * NIVELES));
};
var encuentrosPorDia = (encuentros) => {
  const cuenta = /* @__PURE__ */ new Map();
  for (const e of encuentros) {
    if (!cuentaEnElRitmo(e)) continue;
    cuenta.set(e.dia, (cuenta.get(e.dia) ?? 0) + 1);
  }
  return cuenta;
};
var mapaDeCalor = (encuentros, ahora, semanas = SEMANAS_DEL_MAPA) => {
  const hoy = claveDeDia(ahora);
  const inicio = diaDesplazado(hoy, -indiceDeSemana(hoy));
  const cuenta = encuentrosPorDia(encuentros);
  const claves = [];
  for (let semana = 0; semana < semanas; semana++) {
    claves.push(
      Array.from({ length: 7 }, (_, dia) => diaDesplazado(inicio, semana * 7 + dia))
    );
  }
  const planas = claves.flat();
  const cantidades = planas.map((c) => cuenta.get(c) ?? 0);
  const maximo = cantidades.reduce((m, n) => Math.max(m, n), 0);
  return {
    semanas: claves.map(
      (fila) => fila.map((clave) => {
        const cantidad = cuenta.get(clave) ?? 0;
        return {
          clave,
          cantidad,
          nivel: nivelDeIntensidad(cantidad, maximo),
          yaPaso: clave < hoy,
          esHoy: clave === hoy
        };
      })
    ),
    maximo,
    total: cantidades.reduce((s, n) => s + n, 0),
    diasVacios: cantidades.filter((n) => n === 0).length
  };
};
var porDiaDeSemana = (encuentros) => {
  const cuenta = new Array(7).fill(0);
  for (const e of encuentros) {
    if (!cuentaEnElRitmo(e)) continue;
    cuenta[indiceDeSemana(e.dia)] += 1;
  }
  return cuenta;
};
var INFO_FRANJA = {
  manana: { etiqueta: "Ma\xF1ana", desde: 5, hasta: 13 },
  tarde: { etiqueta: "Tarde", desde: 13, hasta: 19 },
  noche: { etiqueta: "Noche", desde: 19, hasta: 5 }
};
var horaEnZona = (instante) => {
  const partes2 = new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA,
    hour: "2-digit",
    hourCycle: "h23"
  }).formatToParts(instante);
  return Number(partes2.find((p) => p.type === "hour")?.value ?? 0);
};
var franjaDe = (instante) => {
  const hora = horaEnZona(instante);
  if (hora >= INFO_FRANJA.manana.desde && hora < INFO_FRANJA.manana.hasta) return "manana";
  if (hora >= INFO_FRANJA.tarde.desde && hora < INFO_FRANJA.tarde.hasta) return "tarde";
  return "noche";
};
var porFranja = (encuentros) => {
  const cuenta = { manana: 0, tarde: 0, noche: 0 };
  for (const e of encuentros) {
    if (!cuentaEnElRitmo(e)) continue;
    cuenta[franjaDe(e.inicio)] += 1;
  }
  return cuenta;
};
var encuentrosPorVenir = (encuentros, ahora) => encuentros.filter((e) => cuentaEnElRitmo(e) && !yaPaso(e, ahora));
var semanasVacias = (mapa) => mapa.semanas.filter((semana) => semana.every((d) => d.yaPaso || d.cantidad === 0)).map((semana) => semana[0].clave);
var ritmoDelCatalogo = (encuentros, ahora) => {
  const mapa = mapaDeCalor(encuentros, ahora);
  const futuros = encuentrosPorVenir(encuentros, ahora);
  return {
    mapa,
    porVenir: futuros.length,
    porDia: porDiaDeSemana(futuros),
    porFranja: porFranja(futuros),
    semanasVacias: semanasVacias(mapa)
  };
};

// src/lib/sedesRepetidas.ts
var claveDeSede = (nombre) => normalize2(nombre.trim()).replace(/\s+/g, " ");
var sedesDe2 = (a) => {
  const nombres = [
    ...(a.modalidades ?? []).map((m) => m?.sede?.nombre ?? ""),
    a.sede?.nombre ?? ""
  ];
  const mapa = /* @__PURE__ */ new Map();
  for (const n of nombres) {
    const limpio = (n ?? "").trim();
    if (!limpio) continue;
    const clave = claveDeSede(limpio);
    if (!mapa.has(clave)) mapa.set(clave, limpio);
  }
  return mapa;
};
var sedesRepetidas = (actividades) => {
  const cuenta = /* @__PURE__ */ new Map();
  for (const a of actividades) {
    for (const [clave, nombre] of sedesDe2(a)) {
      const previo = cuenta.get(clave);
      if (previo) previo.actividades += 1;
      else cuenta.set(clave, { nombre, actividades: 1 });
    }
  }
  return [...cuenta.values()].filter((s) => s.actividades > 1).sort((a, b) => b.actividades - a.actividades || a.nombre.localeCompare(b.nombre, "es"));
};
var resumenDeSedes = (actividades) => {
  const repetidas = sedesRepetidas(actividades);
  const claves = new Set(repetidas.map((s) => claveDeSede(s.nombre)));
  let conSede = 0;
  let enSedeRepetida = 0;
  for (const a of actividades) {
    const sedes = sedesDe2(a);
    if (sedes.size === 0) continue;
    conSede += 1;
    if ([...sedes.keys()].some((k) => claves.has(k))) enSedeRepetida += 1;
  }
  return { conSede, enSedeRepetida, repetidas };
};

// src/lib/tableroDelCatalogo.ts
var VERSION_DEL_TABLERO = 1;
var tableroDelCatalogo = (actividades, ahora) => ({
  estado: estadoDelCatalogo(actividades, ahora),
  sedes: resumenDeSedes(actividades),
  ritmo: ritmoDelCatalogo(encuentrosDe(actividades), ahora),
  titulos: actividades.filter((a) => a.slug).map((a) => ({ slug: a.slug, titulo: a.titulo ?? "" }))
});
export {
  VERSION_DEL_TABLERO,
  tableroDelCatalogo
};
