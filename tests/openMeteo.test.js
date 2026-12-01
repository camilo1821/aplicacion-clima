import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { getCurrentTemperature } from "../assets/css/src/api/openMeteo.js";

const fetchOriginal = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

function crearRespuesta(datos, estado = 200) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "content-type": "application/json" },
  });
}

test("reintenta cuando Open-Meteo responde con sobrecarga temporal", async () => {
  const respuestas = [
    crearRespuesta({ error: true, reason: "The service is overloaded" }, 503),
    crearRespuesta({ results: [{ name: "Madrid", latitude: 40.4, longitude: -3.7 }] }),
    crearRespuesta({ current: {}, hourly: {}, daily: {}, timezone: "Europe/Madrid" }),
  ];
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    return respuestas.shift();
  };

  const weather = await getCurrentTemperature("Madrid");

  assert.equal(llamadas, 3);
  assert.equal(weather.city, "Madrid");
});

test("muestra una explicación clara si Open-Meteo sigue sobrecargado", async () => {
  globalThis.fetch = async () =>
    crearRespuesta({ error: true, reason: "The service is overloaded" }, 503);

  await assert.rejects(
    getCurrentTemperature("Medellín"),
    /Open-Meteo está temporalmente sobrecargado/,
  );
});

test("reutiliza el resultado de la misma ciudad durante diez minutos", async () => {
  const respuestas = [
    crearRespuesta({ results: [{ name: "Quito", latitude: -0.18, longitude: -78.47 }] }),
    crearRespuesta({ current: {}, hourly: {}, daily: {}, timezone: "America/Guayaquil" }),
  ];
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    return respuestas.shift();
  };

  const primeraConsulta = await getCurrentTemperature("Quito");
  const consultaEnCache = await getCurrentTemperature("  QUITO  ");

  assert.equal(llamadas, 2);
  assert.strictEqual(consultaEnCache, primeraConsulta);
});

test("vuelve a consultar la ciudad cuando el resultado almacenado vence", async () => {
  const dateNowOriginal = Date.now;
  let ahora = 1_000;
  Date.now = () => ahora;
  let llamadas = 0;
  globalThis.fetch = async (url) => {
    llamadas += 1;
    return url.includes("geocoding-api")
      ? crearRespuesta({ results: [{ name: "Lima", latitude: -12, longitude: -77 }] })
      : crearRespuesta({ current: {}, hourly: {}, daily: {}, timezone: "America/Lima" });
  };

  try {
    await getCurrentTemperature("Lima");
    ahora += 10 * 60 * 1000 + 1;
    await getCurrentTemperature("Lima");
  } finally {
    Date.now = dateNowOriginal;
  }

  assert.equal(llamadas, 4);
});
