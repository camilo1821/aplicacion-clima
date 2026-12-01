import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveWeatherTheme } from "../assets/css/src/utils/weatherTheme.js";

test("resuelve cielo despejado durante el día como tema soleado", () => {
  assert.equal(resolveWeatherTheme(0, 1), "sunny");
});

test("resuelve cielo despejado de noche como tema nocturno", () => {
  assert.equal(resolveWeatherTheme(0, 0), "night");
});

test("la lluvia tiene prioridad sobre la noche", () => {
  assert.equal(resolveWeatherTheme(61, 0), "rain");
});

test("nubes y niebla tienen temas propios independientemente de la hora", () => {
  assert.equal(resolveWeatherTheme(3, 1), "cloudy");
  assert.equal(resolveWeatherTheme(45, 0), "cloudy");
});

test("códigos y valores de hora ausentes o desconocidos usan el tema seguro", () => {
  assert.equal(resolveWeatherTheme(undefined, 1), "default");
  assert.equal(resolveWeatherTheme(999, 0), "default");
  assert.equal(resolveWeatherTheme(0, undefined), "default");
});
