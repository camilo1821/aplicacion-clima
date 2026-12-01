import assert from "node:assert/strict";
import { test } from "node:test";
import { createTtlCache } from "../assets/js/utils/ttlCache.js";

test("devuelve un valor almacenado hasta que vence su TTL", () => {
  let now = 1000;
  const cache = createTtlCache({
    ttlMs: 100,
    now: () => now,
  });

  cache.set("weather", { temperature: 18 });
  assert.deepEqual(cache.get("weather"), { temperature: 18 });

  now += 99;
  assert.deepEqual(cache.get("weather"), { temperature: 18 });

  now += 1;
  assert.equal(cache.get("weather"), undefined);
});

test("getOrLoad recupera la caché y evita duplicar solicitudes simultáneas", async () => {
  const cache = createTtlCache({ ttlMs: 1000 });
  let calls = 0;
  let finishLoad;
  const loader = () => {
    calls += 1;
    return new Promise((resolve) => {
      finishLoad = resolve;
    });
  };

  const firstRequest = cache.getOrLoad("/weather", loader);
  const secondRequest = cache.getOrLoad("/weather", loader);
  assert.strictEqual(secondRequest, firstRequest);

  await Promise.resolve();
  assert.equal(calls, 1);
  finishLoad({ temperature: 18 });
  const [firstResult, secondResult] = await Promise.all([firstRequest, secondRequest]);
  assert.strictEqual(firstResult, secondResult);
  assert.equal(calls, 1);
  assert.strictEqual(await cache.getOrLoad("/weather", loader), firstResult);
  assert.equal(calls, 1);
});

test("getOrLoad no almacena respuestas fallidas", async () => {
  const cache = createTtlCache({ ttlMs: 1000 });
  const error = new Error("Error de red");

  await assert.rejects(cache.getOrLoad("/weather", () => Promise.reject(error)), error);
  await assert.rejects(
    cache.getOrLoad("/weather", () => Promise.reject(error)),
    error,
  );
});

test("limita el tamaño con una política LRU", () => {
  const cache = createTtlCache({ ttlMs: 1000, maxEntries: 2 });
  cache.set("a", 1);
  cache.set("b", 2);
  assert.equal(cache.get("a"), 1);
  cache.set("c", 3);

  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("c"), 3);
});

test("rechaza opciones de caducidad inválidas", () => {
  assert.throws(() => createTtlCache({ ttlMs: 0 }), RangeError);
  assert.throws(() => createTtlCache({ ttlMs: 100, maxEntries: 0 }), RangeError);
  assert.throws(() => createTtlCache({ ttlMs: 100, now: 1 }), TypeError);
});
