import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  CitySelectionRequiredError,
  getWeather,
  getWeatherForCities,
  searchCitySuggestions,
  validateCityName,
  validateCityNames,
  WeatherError,
} from "../assets/js/api/openMeteo.js";

const fetchOriginal = globalThis.fetch;
const setTimeoutOriginal = globalThis.setTimeout;
const mathRandomOriginal = Math.random;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  globalThis.setTimeout = setTimeoutOriginal;
  Math.random = mathRandomOriginal;
});

function crearRespuesta(datos, estado = 200, headers = {}) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "content-type": "application/json", ...headers },
  });
}

function crearPronostico(timezone = "Europe/Madrid") {
  return {
    current: { time: "2026-12-01T10:00", temperature_2m: 18 },
    hourly: { time: [] },
    daily: { time: [] },
    timezone,
  };
}

test("valida y normaliza el nombre de la ciudad", () => {
  assert.equal(validateCityName("  São Paulo  "), "São Paulo");
  assert.throws(() => validateCityName("   "), /Escribe el nombre de una ciudad/);
  assert.throws(() => validateCityName(42), /debe ser texto/);
  assert.throws(() => validateCityName("a".repeat(101)), /no puede superar 100/);
});

test("valida listas de hasta cinco ciudades únicas", () => {
  assert.deepEqual(
    validateCityNames([" Madrid ", "Bogotá"]),
    ["Madrid", "Bogotá"],
  );
  assert.throws(() => validateCityNames([]), { code: "INVALID_CITY_LIST" });
  assert.throws(
    () => validateCityNames(["Madrid", "Bogotá", "Lima", "Quito", "Tokio", "Roma"]),
    { code: "TOO_MANY_CITIES" },
  );
  assert.throws(
    () => validateCityNames(["Madrid", " madrid "]),
    { code: "DUPLICATE_CITIES" },
  );
});

test("busca sugerencias y devuelve localidades válidas", async () => {
  const locations = [
    { name: "Mompós", country: "Colombia", latitude: 9.24, longitude: -74.43 },
  ];
  let geocodingUrl;
  globalThis.fetch = async (url) => {
    geocodingUrl = new URL(url);
    return crearRespuesta({ results: locations });
  };

  const suggestions = await searchCitySuggestions("Mom");

  assert.deepEqual(suggestions, locations);
  assert.equal(geocodingUrl.searchParams.get("name"), "Mom");
  assert.equal(geocodingUrl.searchParams.get("count"), "5");
});

test("no busca sugerencias con menos de dos caracteres y trata resultados ausentes como lista vacía", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return crearRespuesta({ generationtime_ms: 0.06 });
  };

  assert.deepEqual(await searchCitySuggestions("M"), []);
  assert.equal(calls, 0);
  assert.deepEqual(await searchCitySuggestions("Mompox"), []);
  assert.equal(calls, 1);
});

test("geocodifica en paralelo y consulta una vez el pronóstico de varias ciudades", async () => {
  const geocodedCities = [];
  let forecastRequests = 0;
  globalThis.fetch = async (url) => {
    const parsedUrl = new URL(url);
    if (parsedUrl.hostname === "geocoding-api.open-meteo.com") {
      const city = parsedUrl.searchParams.get("name");
      geocodedCities.push(city);
      const locations = {
        Lima: { name: "Lima", latitude: -12, longitude: -77 },
        Quito: { name: "Quito", latitude: -0.18, longitude: -78.47 },
      };
      return crearRespuesta({ results: [locations[city]] });
    }

    forecastRequests += 1;
    assert.deepEqual(geocodedCities.sort(), ["Lima", "Quito"]);
    assert.equal(parsedUrl.searchParams.get("latitude"), "-12,-0.18");
    assert.equal(parsedUrl.searchParams.get("longitude"), "-77,-78.47");
    return crearRespuesta([
      { ...crearPronostico("America/Lima"), current: { time: "2026-12-01T10:00", temperature_2m: 18 } },
      { ...crearPronostico("America/Guayaquil"), current: { time: "2026-12-01T10:00", temperature_2m: 20 } },
    ]);
  };

  const weather = await getWeatherForCities(["Lima", "Quito"]);

  assert.equal(forecastRequests, 1);
  assert.deepEqual(weather.map(({ city }) => city), ["Lima", "Quito"]);
  assert.deepEqual(
    weather.map(({ current }) => current.temperature_2m),
    [18, 20],
  );
});

test("conserva ciudades ya geocodificadas mientras se elige una localidad ambigua", async () => {
  const geocodedCities = [];
  let forecastRequests = 0;
  const locations = [
    { name: "Springfield", country: "Estados Unidos", admin1: "Illinois", latitude: 39.8, longitude: -89.6 },
    { name: "Springfield", country: "Estados Unidos", admin1: "Massachusetts", latitude: 42.1, longitude: -72.6 },
  ];
  globalThis.fetch = async (url) => {
    if (url.includes("geocoding-api")) {
      const city = new URL(url).searchParams.get("name");
      geocodedCities.push(city);
      return crearRespuesta({
        results: city === "Springfield"
          ? locations
          : [{ name: "Madrid", latitude: 40.4, longitude: -3.7 }],
      });
    }
    forecastRequests += 1;
    return crearRespuesta([
      crearPronostico("Europe/Madrid"),
      crearPronostico("America/Chicago"),
    ]);
  };

  let selectionError;
  await assert.rejects(
    getWeatherForCities(["Madrid", "Springfield"]),
    (error) => {
      selectionError = error;
      assert.ok(error instanceof CitySelectionRequiredError);
      assert.equal(error.city, "Springfield");
      assert.equal(error.resolvedLocations.get("madrid").name, "Madrid");
      return true;
    },
  );

  const selectedLocations = new Map(selectionError.resolvedLocations);
  selectedLocations.set("springfield", locations[0]);
  const weather = await getWeatherForCities(
    ["Madrid", "Springfield"],
    { locations: selectedLocations },
  );

  assert.deepEqual(geocodedCities.sort(), ["Madrid", "Springfield"]);
  assert.equal(forecastRequests, 1);
  assert.deepEqual(weather.map(({ city }) => city), ["Madrid", "Springfield"]);
});

test("rechaza una consulta inválida antes de realizar peticiones", async () => {
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    throw new Error("No debería llamarse");
  };

  await assert.rejects(getWeather(" ".repeat(3)), (error) => {
    assert.ok(error instanceof WeatherError);
    assert.equal(error.code, "INVALID_CITY_NAME");
    return true;
  });
  assert.equal(llamadas, 0);
});

test("reintenta cuando Open-Meteo responde con sobrecarga temporal", async () => {
  const respuestas = [
    crearRespuesta({ error: true, reason: "The service is overloaded" }, 503),
    crearRespuesta({ results: [{ name: "Madrid", latitude: 40.4, longitude: -3.7 }] }),
    crearRespuesta(crearPronostico()),
  ];
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    return respuestas.shift();
  };

  const weather = await getWeather("Madrid");

  assert.equal(llamadas, 3);
  assert.equal(weather.city, "Madrid");
});

test("solicita humedad, viento, precipitación y los rangos de pronóstico requeridos", async () => {
  const forecastUrls = [];
  globalThis.fetch = async (url) => {
    const parsedUrl = new URL(url);
    if (parsedUrl.hostname === "geocoding-api.open-meteo.com") {
      return crearRespuesta({
        results: [{ name: "Ciudad de prueba", latitude: 0, longitude: 0 }],
      });
    }

    forecastUrls.push(parsedUrl);
    return crearRespuesta(crearPronostico("Etc/UTC"));
  };

  await getWeather("Ciudad de prueba para rango horario");

  assert.equal(forecastUrls.length, 1);
  const currentVariables = forecastUrls[0].searchParams.get("current").split(",");
  assert.ok(currentVariables.includes("relative_humidity_2m"));
  assert.ok(currentVariables.includes("wind_speed_10m"));
  assert.ok(currentVariables.includes("precipitation"));
  assert.equal(forecastUrls[0].searchParams.get("forecast_hours"), "24");
  assert.equal(forecastUrls[0].searchParams.get("forecast_days"), "7");
  assert.equal(forecastUrls[0].searchParams.get("wind_speed_unit"), "kmh");
  assert.equal(forecastUrls[0].searchParams.get("precipitation_unit"), "mm");
});

test("muestra una explicación clara si Open-Meteo sigue sobrecargado", async () => {
  globalThis.fetch = async () =>
    crearRespuesta({ error: true, reason: "The service is overloaded" }, 503);

  await assert.rejects(
    getWeather("Medellín"),
    /Open-Meteo está temporalmente sobrecargado/,
  );
});

test("respeta Retry-After al reintentar y conserva el estado HTTP en el error", async () => {
  const delays = [];
  globalThis.setTimeout = (callback, delay) => {
    delays.push(delay);
    callback();
    return 0;
  };
  const responses = [
    crearRespuesta({ error: true }, 429, { "retry-after": "2" }),
    crearRespuesta({ results: [{ name: "Lima", latitude: -12, longitude: -77 }] }),
    crearRespuesta(crearPronostico("America/Lima")),
  ];
  globalThis.fetch = async () => responses.shift();

  await getWeather("Lima");
  assert.deepEqual(delays, [2000]);

  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    return crearRespuesta({ error: true }, 429, { "retry-after": "60" });
  };
  await assert.rejects(getWeather("Rate Limited City"), (error) => {
    assert.ok(error instanceof WeatherError);
    assert.equal(error.code, "RATE_LIMITED");
    assert.equal(error.status, 429);
    return true;
  });
  assert.equal(llamadas, 1);
});

test("distingue una respuesta de geocodificación inválida de una ciudad inexistente", async () => {
  globalThis.fetch = async () => crearRespuesta({ results: "inválido" });
  await assert.rejects(getWeather("Ciudad desconocida"), {
    code: "INVALID_RESPONSE",
  });

  globalThis.fetch = async () => crearRespuesta({ results: [] });
  await assert.rejects(getWeather("Ciudad desconocida"), {
    code: "CITY_NOT_FOUND",
  });

  globalThis.fetch = async () => crearRespuesta({ generationtime_ms: 0.06 });
  await assert.rejects(getWeather("Mompox"), (error) => {
    assert.equal(error.code, "CITY_NOT_FOUND");
    assert.match(error.message, /No se encontró la ciudad "Mompox"/);
    assert.match(error.message, /prueba con tildes/);
    return true;
  });
});

test("convierte JSON inválido y pronósticos incompletos en errores tipados", async () => {
  globalThis.fetch = async () =>
    new Response("{", { headers: { "content-type": "application/json" } });
  await assert.rejects(getWeather("JSON inválido"), (error) => {
    assert.ok(error instanceof WeatherError);
    assert.equal(error.code, "INVALID_JSON");
    assert.ok(error.cause instanceof SyntaxError);
    return true;
  });

  const responses = [
    crearRespuesta({ results: [{ name: "Lima", latitude: -12, longitude: -77 }] }),
    crearRespuesta({ current: {}, hourly: {}, daily: {}, timezone: "America/Lima" }),
  ];
  globalThis.fetch = async () => responses.shift();
  await assert.rejects(getWeather("Pronóstico incompleto"), {
    code: "INVALID_RESPONSE",
  });
});

test("rechaza coordenadas y zonas horarias fuera de rango", async () => {
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    return crearRespuesta(crearPronostico("Zona/Inválida"));
  };
  await assert.rejects(
    getWeather("Ciudad", {
      location: { name: "Ciudad", latitude: 91, longitude: 0 },
    }),
    { code: "INVALID_LOCATION" },
  );
  assert.equal(llamadas, 0);

  let forecastRequested = false;
  globalThis.fetch = async (url) => {
    if (url.includes("geocoding-api")) {
      return crearRespuesta({ results: [{ name: "Ciudad", latitude: 0, longitude: 0 }] });
    }
    forecastRequested = true;
    return crearRespuesta(crearPronostico("Zona/Inválida"));
  };
  await assert.rejects(getWeather("Ciudad con zona inválida"), {
    code: "INVALID_RESPONSE",
  });
  assert.equal(forecastRequested, true);
});

test("usa backoff exponencial con jitter cuando no llega Retry-After", async () => {
  const delays = [];
  globalThis.setTimeout = (callback, delay) => {
    delays.push(delay);
    callback();
    return 0;
  };
  Math.random = () => 0.5;
  const responses = [
    crearRespuesta({ error: true }, 503),
    crearRespuesta({ results: [{ name: "Bogotá", latitude: 4.71, longitude: -74.07 }] }),
    crearRespuesta(crearPronostico("America/Bogota")),
  ];
  globalThis.fetch = async () => responses.shift();

  await getWeather("Bogotá");
  assert.deepEqual(delays, [375]);
});

test("solicita elegir una localidad cuando hay varias coincidencias", async () => {
  const locations = [
    { name: "San José", country: "Costa Rica", admin1: "San José", latitude: 9.93, longitude: -84.08 },
    { name: "San José", country: "Estados Unidos", admin1: "California", latitude: 37.34, longitude: -121.89 },
  ];
  let llamadasPronostico = 0;
  globalThis.fetch = async (url) => {
    if (url.includes("geocoding-api")) {
      return crearRespuesta({ results: locations });
    }
    llamadasPronostico += 1;
    return crearRespuesta(crearPronostico("America/Costa_Rica"));
  };

  await assert.rejects(getWeather("San José"), (error) => {
    assert.ok(error instanceof CitySelectionRequiredError);
    assert.equal(error.code, "CITY_SELECTION_REQUIRED");
    assert.deepEqual(error.locations, locations);
    return true;
  });
  assert.equal(llamadasPronostico, 0);

  const weather = await getWeather("San José", { location: locations[1] });
  assert.equal(weather.city, "San José");
  assert.equal(llamadasPronostico, 1);
});

test("reutiliza la caché durante una hora y vuelve a consultar al expirar", async () => {
  const dateNowOriginal = Date.now;
  let ahora = Date.now();
  Date.now = () => ahora;
  let llamadas = 0;
  globalThis.fetch = async (url) => {
    llamadas += 1;
    return url.includes("geocoding-api")
      ? crearRespuesta({ results: [{ name: "Lima", latitude: -12, longitude: -77 }] })
      : crearRespuesta(crearPronostico("America/Lima"));
  };

  try {
    const primeraConsulta = await getWeather("Lima caché de una hora");
    ahora += 60 * 60 * 1000 - 1;
    const consultaEnCache = await getWeather("Lima caché de una hora");
    assert.strictEqual(consultaEnCache, primeraConsulta);
    assert.equal(llamadas, 2);

    ahora += 1;
    await getWeather("Lima caché de una hora");
  } finally {
    Date.now = dateNowOriginal;
  }

  assert.equal(llamadas, 4);
});
