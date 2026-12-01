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
    getCurrentTemperature("Madrid"),
    /Open-Meteo está temporalmente sobrecargado/,
  );
});
