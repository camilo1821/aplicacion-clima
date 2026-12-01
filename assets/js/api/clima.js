const URL_GEOCODIFICACION = "https://geocoding-api.open-meteo.com/v1/search";
const URL_PRONOSTICO = "https://api.open-meteo.com/v1/forecast";
const PARAMETRO_CLIMA_ACTUAL = "current";
const LONGITUD_MAXIMA_CIUDAD = 100;
const TIEMPO_LIMITE_MS = 10_000;
const UNIDAD_TEMPERATURA = "celsius";
const UNIDAD_VIENTO = "kmh";
const UNIDAD_PRECIPITACION = "mm";
const VARIABLES_ACTUALES = [
  "temperature_2m",
  "relative_humidity_2m",
  "wind_speed_10m",
  "precipitation",
  "weather_code",
];

export class ErrorClima extends Error {
  constructor(mensaje, codigo, opciones = {}) {
    super(mensaje, opciones);
    this.name = "ErrorClima";
    this.codigo = codigo;
  }
}

function validarCiudad(ciudad) {
  if (typeof ciudad !== "string") {
    throw new ErrorClima("El nombre de la ciudad debe ser texto.", "ENTRADA_INVALIDA");
  }

  const ciudadLimpia = ciudad.trim();
  if (!ciudadLimpia) {
    throw new ErrorClima("Escribe el nombre de una ciudad.", "ENTRADA_INVALIDA");
  }
  if (ciudadLimpia.length > LONGITUD_MAXIMA_CIUDAD) {
    throw new ErrorClima(
      `El nombre de la ciudad no puede superar ${LONGITUD_MAXIMA_CIUDAD} caracteres.`,
      "ENTRADA_INVALIDA",
    );
  }

  return ciudadLimpia;
}

function crearUrlGeocodificacion(ciudad) {
  const url = new URL(URL_GEOCODIFICACION);
  url.searchParams.set("name", ciudad);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "es");
  url.searchParams.set("format", "json");
  return url;
}

function crearUrlPronostico(latitud, longitud) {
  const url = new URL(URL_PRONOSTICO);
  url.searchParams.set("latitude", String(latitud));
  url.searchParams.set("longitude", String(longitud));
  url.searchParams.set(PARAMETRO_CLIMA_ACTUAL, VARIABLES_ACTUALES.join(","));
  url.searchParams.set("temperature_unit", UNIDAD_TEMPERATURA);
  url.searchParams.set("wind_speed_unit", UNIDAD_VIENTO);
  url.searchParams.set("precipitation_unit", UNIDAD_PRECIPITACION);
  url.searchParams.set("timezone", "auto");
  return url;
}

async function solicitarJson(url, servicio) {
  const controller = new AbortController();
  const temporizador = setTimeout(() => controller.abort(), TIEMPO_LIMITE_MS);

  try {
    const respuesta = await fetch(url, { signal: controller.signal });
    if (!respuesta.ok) {
      throw new ErrorClima(
        `No se pudo consultar ${servicio} (HTTP ${respuesta.status}).`,
        "ERROR_HTTP",
        { status: respuesta.status },
      );
    }

    try {
      return await respuesta.json();
    } catch (error) {
      throw new ErrorClima(
        `La respuesta de ${servicio} no contiene JSON válido.`,
        "RESPUESTA_INESPERADA",
        { cause: error },
      );
    }
  } catch (error) {
    if (error instanceof ErrorClima) {
      throw error;
    }
    if (controller.signal.aborted) {
      throw new ErrorClima(
        `La consulta a ${servicio} superó el tiempo límite. Inténtalo de nuevo.`,
        "TIEMPO_AGOTADO",
        { cause: error },
      );
    }
    throw new ErrorClima(
      `No se pudo conectar con ${servicio}. Comprueba tu conexión e inténtalo de nuevo.`,
      "ERROR_RED",
      { cause: error },
    );
  } finally {
    clearTimeout(temporizador);
  }
}

function validarUbicacion(datos) {
  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    throw new ErrorClima(
      "La respuesta de geocodificación tiene un formato inesperado.",
      "RESPUESTA_INESPERADA",
    );
  }

  if (
    datos.results === undefined &&
    Number.isFinite(datos.generationtime_ms)
  ) {
    throw new ErrorClima(
      "No se encontró esa ciudad. Comprueba la escritura o prueba con tildes.",
      "CIUDAD_NO_ENCONTRADA",
    );
  }
  if (!Array.isArray(datos.results)) {
    throw new ErrorClima(
      "La respuesta de geocodificación tiene un formato inesperado.",
      "RESPUESTA_INESPERADA",
    );
  }

  const ubicacion = datos.results[0];
  if (!ubicacion) {
    throw new ErrorClima("No se encontró esa ciudad.", "CIUDAD_NO_ENCONTRADA");
  }
  if (
    typeof ubicacion.name !== "string" ||
    typeof ubicacion.country !== "string" ||
    !Number.isFinite(ubicacion.latitude) ||
    !Number.isFinite(ubicacion.longitude)
  ) {
    throw new ErrorClima(
      "La respuesta de geocodificación no incluye una ubicación válida.",
      "RESPUESTA_INESPERADA",
    );
  }

  return ubicacion;
}

function validarClimaActual(datos) {
  const actual = datos?.current;
  const unidades = datos?.current_units;
  const variables = [
    "temperature_2m",
    "relative_humidity_2m",
    "wind_speed_10m",
    "precipitation",
    "weather_code",
  ];

  if (
    !actual ||
    typeof actual.time !== "string" ||
    !unidades ||
    typeof unidades.time !== "string" ||
    variables.some(
      (variable) =>
        !Number.isFinite(actual[variable]) ||
        typeof unidades[variable] !== "string",
    )
  ) {
    throw new ErrorClima(
      "La respuesta meteorológica no incluye todas las condiciones actuales esperadas.",
      "RESPUESTA_INESPERADA",
    );
  }

  return { actual, unidades };
}

export async function obtenerClima(ciudad) {
  const ciudadValidada = validarCiudad(ciudad);
  const urlGeocodificacion = crearUrlGeocodificacion(ciudadValidada);
  const datosUbicacion = await solicitarJson(urlGeocodificacion, "Geocoding API");
  const ubicacion = validarUbicacion(datosUbicacion);

  const urlPronostico = crearUrlPronostico(ubicacion.latitude, ubicacion.longitude);
  const datosPronostico = await solicitarJson(urlPronostico, "Forecast API");
  const { actual, unidades } = validarClimaActual(datosPronostico);

  return {
    ciudad: ubicacion.name,
    pais: ubicacion.country,
    latitud: ubicacion.latitude,
    longitud: ubicacion.longitude,
    hora: actual.time,
    temperatura: actual.temperature_2m,
    humedad: actual.relative_humidity_2m,
    viento: actual.wind_speed_10m,
    precipitacion: actual.precipitation,
    codigoClima: actual.weather_code,
    unidades: {
      hora: unidades.time,
      temperatura: unidades.temperature_2m,
      humedad: unidades.relative_humidity_2m,
      viento: unidades.wind_speed_10m,
      precipitacion: unidades.precipitation,
      codigoClima: unidades.weather_code,
    },
  };
}
