import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { ErrorClima, obtenerClima } from "../assets/js/api/clima.js";

const fetchOriginal = globalThis.fetch;
const ubicacionMadrid = {
  results: [
    {
      name: "Madrid",
      country: "España",
      latitude: 40.4168,
      longitude: -3.7038,
    },
  ],
};
const climaMadrid = {
  current: {
    time: "2026-11-30T15:00",
    temperature_2m: 14.2,
    relative_humidity_2m: 61,
    wind_speed_10m: 8.5,
    precipitation: 0.3,
    weather_code: 3,
  },
  current_units: {
    time: "iso8601",
    temperature_2m: "°C",
    relative_humidity_2m: "%",
    wind_speed_10m: "km/h",
    precipitation: "mm",
    weather_code: "wmo code",
  },
};

afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

function crearRespuesta(datos, estado = 200) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "content-type": "application/json" },
  });
}

function configurarFetch(respuestas) {
  const urlsSolicitadas = [];
  globalThis.fetch = async (url) => {
    urlsSolicitadas.push(new URL(url));
    const respuesta = respuestas.shift();
    if (respuesta instanceof Error) {
      throw respuesta;
    }
    return respuesta;
  };
  return urlsSolicitadas;
}

test("obtiene clima en dos pasos y solo envía coordenadas al pronóstico", async () => {
  const urls = configurarFetch([
    crearRespuesta(ubicacionMadrid),
    crearRespuesta(climaMadrid),
  ]);

  const resultado = await obtenerClima(" Madrid ");

  assert.equal(urls.length, 2);
  assert.equal(urls[0].origin + urls[0].pathname, "https://geocoding-api.open-meteo.com/v1/search");
  assert.equal(urls[0].searchParams.get("name"), "Madrid");
  assert.equal(urls[1].origin + urls[1].pathname, "https://api.open-meteo.com/v1/forecast");
  assert.equal(urls[1].searchParams.get("latitude"), "40.4168");
  assert.equal(urls[1].searchParams.get("longitude"), "-3.7038");
  const currentVariables = urls[1].searchParams.get("current").split(",");
  assert.ok(currentVariables.includes("relative_humidity_2m"));
  assert.ok(currentVariables.includes("wind_speed_10m"));
  assert.ok(currentVariables.includes("precipitation"));
  assert.equal(urls[1].searchParams.get("wind_speed_unit"), "kmh");
  assert.equal(urls[1].searchParams.get("precipitation_unit"), "mm");
  assert.equal(urls[1].searchParams.has("name"), false);
  assert.deepEqual(resultado, {
    ciudad: "Madrid",
    pais: "España",
    latitud: 40.4168,
    longitud: -3.7038,
    hora: "2026-11-30T15:00",
    temperatura: 14.2,
    humedad: 61,
    viento: 8.5,
    precipitacion: 0.3,
    codigoClima: 3,
    unidades: {
      hora: "iso8601",
      temperatura: "°C",
      humedad: "%",
      viento: "km/h",
      precipitacion: "mm",
      codigoClima: "wmo code",
    },
  });
});

test("maneja un fallo de red en Forecast API", async () => {
  const urls = configurarFetch([
    crearRespuesta(ubicacionMadrid),
    new TypeError("fetch failed"),
  ]);

  await assert.rejects(obtenerClima("Madrid"), {
    name: "ErrorClima",
    codigo: "ERROR_RED",
  });
  assert.equal(urls.length, 2);
});

test("informa cuando la ciudad no existe y no consulta el pronóstico", async () => {
  const urls = configurarFetch([crearRespuesta({ results: [] })]);

  await assert.rejects(obtenerClima("Ciudad inventada"), {
    name: "ErrorClima",
    codigo: "CIUDAD_NO_ENCONTRADA",
    message: "No se encontró esa ciudad.",
  });
  assert.equal(urls.length, 1);
});

test("reconoce la respuesta sin resultados de Open-Meteo como ciudad inexistente", async () => {
  const urls = configurarFetch([crearRespuesta({ generationtime_ms: 0.06 })]);

  await assert.rejects(obtenerClima("Mompox"), {
    name: "ErrorClima",
    codigo: "CIUDAD_NO_ENCONTRADA",
    message: /No se encontró esa ciudad/,
  });
  assert.equal(urls.length, 1);
});

test("elige el primer resultado si la geocodificación devuelve varias coincidencias", async () => {
  const ubicaciones = {
    results: [
      ubicacionMadrid.results[0],
      { ...ubicacionMadrid.results[0], country: "Otro país" },
    ],
  };
  const urls = configurarFetch([
    crearRespuesta(ubicaciones),
    crearRespuesta(climaMadrid),
  ]);

  const resultado = await obtenerClima("Madrid");

  assert.equal(urls[0].searchParams.get("count"), "1");
  assert.equal(resultado.pais, "España");
});

test("rechaza una entrada vacía antes de hacer peticiones", async () => {
  const urls = configurarFetch([]);

  await assert.rejects(obtenerClima("   "), {
    name: "ErrorClima",
    codigo: "ENTRADA_INVALIDA",
    message: "Escribe el nombre de una ciudad.",
  });
  assert.equal(urls.length, 0);
});

test("rechaza cadenas compuestas solo por espacios Unicode", async () => {
  const urls = configurarFetch([]);

  await assert.rejects(obtenerClima("\t\u00a0\n"), {
    name: "ErrorClima",
    codigo: "ENTRADA_INVALIDA",
  });
  assert.equal(urls.length, 0);
});

test("rechaza entradas que no son texto y nombres demasiado largos", async () => {
  await assert.rejects(obtenerClima(42), { codigo: "ENTRADA_INVALIDA" });
  await assert.rejects(obtenerClima("a".repeat(101)), { codigo: "ENTRADA_INVALIDA" });
});

test("acepta el nombre justo en el límite de longitud", async () => {
  const nombre = "a".repeat(100);
  const urls = configurarFetch([
    crearRespuesta(ubicacionMadrid),
    crearRespuesta(climaMadrid),
  ]);

  await obtenerClima(nombre);

  assert.equal(urls[0].searchParams.get("name"), nombre);
  assert.equal(urls.length, 2);
});

test("convierte respuestas HTTP fallidas en errores claros", async () => {
  configurarFetch([crearRespuesta({ error: true }, 503)]);

  await assert.rejects(obtenerClima("Madrid"), (error) => {
    assert.ok(error instanceof ErrorClima);
    assert.equal(error.codigo, "ERROR_HTTP");
    assert.match(error.message, /HTTP 503/);
    return true;
  });
});

test("distingue los fallos de red", async () => {
  configurarFetch([new TypeError("fetch failed")]);

  await assert.rejects(obtenerClima("Madrid"), {
    name: "ErrorClima",
    codigo: "ERROR_RED",
  });
});

test("informa cuando la respuesta de geocodificación es inesperada", async () => {
  configurarFetch([crearRespuesta({ results: "no es una lista" })]);

  await assert.rejects(obtenerClima("Madrid"), {
    name: "ErrorClima",
    codigo: "RESPUESTA_INESPERADA",
  });
});

test("rechaza coordenadas inválidas antes de consultar el pronóstico", async () => {
  const urls = configurarFetch([
    crearRespuesta({
      results: [{ ...ubicacionMadrid.results[0], latitude: "40.4168" }],
    }),
  ]);

  await assert.rejects(obtenerClima("Madrid"), {
    name: "ErrorClima",
    codigo: "RESPUESTA_INESPERADA",
  });
  assert.equal(urls.length, 1);
});

test("codifica nombres con acentos y recorta espacios antes de geocodificar", async () => {
  const ubicacion = {
    results: [{ ...ubicacionMadrid.results[0], name: "São Paulo" }],
  };
  const urls = configurarFetch([
    crearRespuesta(ubicacion),
    crearRespuesta(climaMadrid),
  ]);

  const resultado = await obtenerClima("  São Paulo  ");

  assert.equal(urls[0].searchParams.get("name"), "São Paulo");
  assert.equal(resultado.ciudad, "São Paulo");
});

test("codifica caracteres especiales del nombre como parámetro URL", async () => {
  const nombre = "<img src=x onerror=alert(1)>";
  const ubicacion = {
    results: [{ ...ubicacionMadrid.results[0], name: nombre }],
  };
  const urls = configurarFetch([
    crearRespuesta(ubicacion),
    crearRespuesta(climaMadrid),
  ]);

  const resultado = await obtenerClima(nombre);

  assert.equal(urls[0].searchParams.get("name"), nombre);
  assert.equal(urls[0].href.includes("<"), false);
  assert.equal(resultado.ciudad, nombre);
});

test("acepta valores meteorológicos válidos en los extremos", async () => {
  const climaFrio = structuredClone(climaMadrid);
  climaFrio.current.temperature_2m = -25;
  climaFrio.current.relative_humidity_2m = 0;
  climaFrio.current.wind_speed_10m = 0;
  climaFrio.current.weather_code = 0;
  configurarFetch([
    crearRespuesta(ubicacionMadrid),
    crearRespuesta(climaFrio),
  ]);

  const resultado = await obtenerClima("Madrid");

  assert.equal(resultado.temperatura, -25);
  assert.equal(resultado.humedad, 0);
  assert.equal(resultado.viento, 0);
  assert.equal(resultado.codigoClima, 0);
});

test("informa cuando la respuesta actual está incompleta", async () => {
  configurarFetch([
    crearRespuesta(ubicacionMadrid),
    crearRespuesta({ current: {}, current_units: {} }),
  ]);

  await assert.rejects(obtenerClima("Madrid"), {
    name: "ErrorClima",
    codigo: "RESPUESTA_INESPERADA",
  });
});

test("maneja un error HTTP en Forecast API", async () => {
  configurarFetch([
    crearRespuesta(ubicacionMadrid),
    crearRespuesta({ error: true }, 503),
  ]);

  await assert.rejects(obtenerClima("Madrid"), (error) => {
    assert.ok(error instanceof ErrorClima);
    assert.equal(error.codigo, "ERROR_HTTP");
    assert.match(error.message, /Forecast API.*HTTP 503/);
    return true;
  });
});

for (const estado of [400, 429, 500]) {
  test(`maneja HTTP ${estado} en Geocoding API`, async () => {
    configurarFetch([crearRespuesta({ error: true }, estado)]);

    await assert.rejects(obtenerClima("Madrid"), (error) => {
      assert.equal(error.codigo, "ERROR_HTTP");
      assert.match(error.message, new RegExp(`HTTP ${estado}`));
      return true;
    });
  });

  test(`maneja HTTP ${estado} en Forecast API`, async () => {
    configurarFetch([
      crearRespuesta(ubicacionMadrid),
      crearRespuesta({ error: true }, estado),
    ]);

    await assert.rejects(obtenerClima("Madrid"), (error) => {
      assert.equal(error.codigo, "ERROR_HTTP");
      assert.match(error.message, new RegExp(`HTTP ${estado}`));
      return true;
    });
  });
}

test("maneja una respuesta que no contiene JSON válido", async () => {
  configurarFetch([
    new Response("{ JSON inválido", {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  ]);

  await assert.rejects(obtenerClima("Madrid"), {
    name: "ErrorClima",
    codigo: "RESPUESTA_INESPERADA",
    message: "La respuesta de Geocoding API no contiene JSON válido.",
  });
});

test("maneja JSON inválido en Forecast API", async () => {
  configurarFetch([
    crearRespuesta(ubicacionMadrid),
    new Response("{ JSON inválido", {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  ]);

  await assert.rejects(obtenerClima("Madrid"), {
    name: "ErrorClima",
    codigo: "RESPUESTA_INESPERADA",
    message: "La respuesta de Forecast API no contiene JSON válido.",
  });
});

test("maneja el tiempo de espera agotado", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.fetch = (_url, { signal }) =>
    new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });

  const consulta = obtenerClima("Madrid");
  t.mock.timers.runAll();

  await assert.rejects(consulta, {
    name: "ErrorClima",
    codigo: "TIEMPO_AGOTADO",
  });
});

test("maneja el tiempo de espera agotado en Forecast API", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let numeroDeLlamadas = 0;
  globalThis.fetch = async (_url, { signal }) => {
    numeroDeLlamadas += 1;
    if (numeroDeLlamadas === 1) {
      return crearRespuesta(ubicacionMadrid);
    }

    return new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  };

  const consulta = obtenerClima("Madrid");
  await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.runAll();

  await assert.rejects(consulta, {
    name: "ErrorClima",
    codigo: "TIEMPO_AGOTADO",
  });
});
