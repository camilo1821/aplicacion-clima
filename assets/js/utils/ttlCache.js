/**
 * Crea una caché en memoria con caducidad temporal y límite LRU.
 *
 * @param {Object} options Configuración de la caché.
 * @param {number} options.ttlMs Tiempo de vida en milisegundos.
 * @param {number} [options.maxEntries=20] Máximo de entradas conservadas.
 * @param {() => number} [options.now] Reloj en milisegundos, útil para pruebas.
 * @returns {{get: (key: string) => *, set: (key: string, value: *) => void, getOrLoad: (key: string, loader: () => Promise<*>) => Promise<*>}}
 */
export function createTtlCache({
  ttlMs,
  maxEntries = 20,
  now = () => Date.now(),
} = {}) {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError("ttlMs debe ser un número positivo.");
  }
  if (!Number.isInteger(maxEntries) || maxEntries < 1) {
    throw new RangeError("maxEntries debe ser un entero positivo.");
  }
  if (typeof now !== "function") {
    throw new TypeError("now debe ser una función.");
  }

  const entries = new Map();
  const inFlightLoads = new Map();

  function get(key) {
    const entry = entries.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt <= now()) {
      entries.delete(key);
      return undefined;
    }

    entries.delete(key);
    entries.set(key, entry);
    return entry.value;
  }

  function set(key, value) {
    entries.delete(key);
    entries.set(key, {
      value,
      expiresAt: now() + ttlMs,
    });
    if (entries.size > maxEntries) {
      entries.delete(entries.keys().next().value);
    }
  }

  function getOrLoad(key, loader) {
    const cachedValue = get(key);
    if (cachedValue !== undefined) {
      return Promise.resolve(cachedValue);
    }

    const pendingLoad = inFlightLoads.get(key);
    if (pendingLoad) {
      return pendingLoad;
    }
    if (typeof loader !== "function") {
      throw new TypeError("loader debe ser una función.");
    }

    const load = Promise.resolve()
      .then(loader)
      .then((value) => {
        set(key, value);
        return value;
      })
      .finally(() => {
        inFlightLoads.delete(key);
      });
    inFlightLoads.set(key, load);
    return load;
  };

  return { get, set, getOrLoad };
}
