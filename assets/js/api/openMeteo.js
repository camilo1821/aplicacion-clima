import { createTtlCache } from "../utils/ttlCache.js";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 30_000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 20;
const MAX_CITY_NAME_LENGTH = 100;
const MAX_CITY_MATCHES = 5;
const MAX_CITIES_PER_REQUEST = 5;
const weatherCache = createTtlCache({
  ttlMs: CACHE_TTL_MS,
  maxEntries: MAX_CACHE_ENTRIES,
  now: () => Date.now(),
});

export class WeatherError extends Error {
  constructor(message, code, { cause, status } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "WeatherError";
    this.code = code;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export class CitySelectionRequiredError extends WeatherError {
  constructor(city, locations, resolvedLocations = new Map()) {
    super(
      `Se encontraron varias localidades para "${city}". Elige una para continuar.`,
      "CITY_SELECTION_REQUIRED",
    );
    this.name = "CitySelectionRequiredError";
    this.city = city;
    this.locations = locations;
    this.resolvedLocations = resolvedLocations;
  }
}

export function validateCityName(city) {
  if (typeof city !== "string") {
    throw new WeatherError("El nombre de la ciudad debe ser texto.", "INVALID_CITY_NAME");
  }

  const trimmedCity = city.trim();
  if (!trimmedCity) {
    throw new WeatherError("Escribe el nombre de una ciudad.", "INVALID_CITY_NAME");
  }
  if (trimmedCity.length > MAX_CITY_NAME_LENGTH) {
    throw new WeatherError(
      `El nombre de la ciudad no puede superar ${MAX_CITY_NAME_LENGTH} caracteres.`,
      "INVALID_CITY_NAME",
    );
  }

  return trimmedCity;
}

export function validateCityNames(cityNames) {
  if (!Array.isArray(cityNames) || cityNames.length === 0) {
    throw new WeatherError("Escribe al menos una ciudad.", "INVALID_CITY_LIST");
  }
  if (cityNames.length > MAX_CITIES_PER_REQUEST) {
    throw new WeatherError(
      `Puedes consultar hasta ${MAX_CITIES_PER_REQUEST} ciudades a la vez.`,
      "TOO_MANY_CITIES",
    );
  }

  const normalizedCities = cityNames.map(validateCityName);
  const cityKeys = normalizedCities.map((city) => city.toLowerCase());
  if (new Set(cityKeys).size !== cityKeys.length) {
    throw new WeatherError(
      "No repitas la misma ciudad en una consulta.",
      "DUPLICATE_CITIES",
    );
  }

  return normalizedCities;
}

function validateLocation(location) {
  if (
    !location ||
    typeof location.name !== "string" ||
    !location.name.trim() ||
    !Number.isFinite(location.latitude) ||
    location.latitude < -90 ||
    location.latitude > 90 ||
    !Number.isFinite(location.longitude) ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    throw new WeatherError(
      "La respuesta de geocodificación no incluye una localidad válida.",
      "INVALID_LOCATION",
    );
  }

  return location;
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cityNotFoundError(city) {
  return new WeatherError(
    `No se encontró la ciudad "${city}". Comprueba la escritura o prueba con tildes.`,
    "CITY_NOT_FOUND",
  );
}

function isValidTimezone(timezone) {
  if (typeof timezone !== "string" || !timezone.trim()) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return true;
  } catch (error) {
    if (error instanceof RangeError) {
      return false;
    }
    throw error;
  }
}

function getRetryDelayMs(response, attempt) {
  const retryAfter = response.headers.get("retry-after")?.trim();
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      const delay = seconds * 1000;
      return delay <= MAX_RETRY_DELAY_MS ? delay : null;
    }
    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) {
      const delay = Math.max(0, retryAt - Date.now());
      return delay <= MAX_RETRY_DELAY_MS ? delay : null;
    }
  }

  const exponentialDelay = Math.min(
    RETRY_DELAY_MS * 2 ** attempt,
    MAX_RETRY_DELAY_MS,
  );
  return Math.round(exponentialDelay * (0.5 + Math.random() * 0.5));
}

export const FORECAST_VARIABLES = {
  current: [
    "temperature_2m","relative_humidity_2m","apparent_temperature","is_day",
    "precipitation","rain","showers","snowfall","weather_code","cloud_cover",
    "pressure_msl","surface_pressure","wind_speed_10m","wind_direction_10m","wind_gusts_10m",
  ],
  hourly: [
    "temperature_2m","relative_humidity_2m","dew_point_2m","apparent_temperature",
    "precipitation_probability","precipitation","rain","showers","snowfall","snow_depth",
    "weather_code","pressure_msl","surface_pressure","cloud_cover","cloud_cover_low",
    "cloud_cover_mid","cloud_cover_high","visibility","evapotranspiration",
    "et0_fao_evapotranspiration","vapour_pressure_deficit","wind_speed_10m","wind_speed_80m",
    "wind_speed_120m","wind_speed_180m","wind_direction_10m","wind_direction_80m",
    "wind_direction_120m","wind_direction_180m","wind_gusts_10m","temperature_80m",
    "temperature_120m","temperature_180m","soil_temperature_0cm","soil_temperature_6cm",
    "soil_temperature_18cm","soil_temperature_54cm","soil_moisture_0_to_1cm",
    "soil_moisture_1_to_3cm","soil_moisture_3_to_9cm","soil_moisture_9_to_27cm",
    "soil_moisture_27_to_81cm",
  ],
  daily: [
    "weather_code","temperature_2m_max","temperature_2m_min","apparent_temperature_max",
    "apparent_temperature_min","uv_index_max","uv_index_clear_sky_max","sunrise","sunset",
    "daylight_duration","sunshine_duration","moonrise","moonset","moon_phase","rain_sum",
    "showers_sum","snowfall_sum","precipitation_sum","precipitation_hours",
    "precipitation_probability_max","wind_speed_10m_max","wind_gusts_10m_max",
    "wind_direction_10m_dominant","shortwave_radiation_sum","et0_fao_evapotranspiration",
  ],
};

async function fetchJson(url) {
  for (let attempt = 0; ; attempt += 1) {
    let response;
    try {
      response = await fetch(url);
    } catch (error) {
      throw new WeatherError(
        "No hay conexión con el servicio meteorológico. Comprueba tu red.",
        "NETWORK_ERROR",
        { cause: error },
      );
    }

    if (!response.ok) {
      const canRetry = response.status === 429 || response.status >= 500;
      if (canRetry && attempt < MAX_RETRIES) {
        const delay = getRetryDelayMs(response, attempt);
        if (delay !== null) {
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
      }
      if (response.status === 400) {
        throw new WeatherError(
          "El servicio rechazó los parámetros de consulta meteorológica. Comprueba las variables solicitadas.",
          "INVALID_API_REQUEST",
          { status: response.status },
        );
      }
      if (response.status === 429) {
        throw new WeatherError(
          "Se alcanzó el límite temporal de consultas de Open-Meteo. Espera un momento y vuelve a intentarlo.",
          "RATE_LIMITED",
          { status: response.status },
        );
      }
      if (response.status === 503) {
        throw new WeatherError(
          "Open-Meteo está temporalmente sobrecargado. Espera unos segundos y vuelve a intentarlo.",
          "SERVICE_OVERLOADED",
          { status: response.status },
        );
      }
      throw new WeatherError(
        `El servicio meteorológico no está disponible (HTTP ${response.status}). Inténtalo de nuevo más tarde.`,
        "HTTP_ERROR",
        { status: response.status },
      );
    }

    let data;
    try {
      data = await response.json();
    } catch (cause) {
      throw new WeatherError(
        "El servicio meteorológico devolvió una respuesta JSON inválida.",
        "INVALID_JSON",
        { cause, status: response.status },
      );
    }
    if (data?.error === true) {
      const reason = typeof data.reason === "string" ? data.reason : "";
      if (/overloaded/i.test(reason)) {
        if (attempt < MAX_RETRIES) {
          const delay = getRetryDelayMs(response, attempt);
          if (delay !== null) {
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
        }
        throw new WeatherError(
          "Open-Meteo está temporalmente sobrecargado. Espera unos segundos y vuelve a intentarlo.",
          "SERVICE_OVERLOADED",
          { status: response.status },
        );
      }
      throw new WeatherError(
        `El servicio meteorológico respondió con un error${reason ? `: ${reason}` : "."}`,
        "API_ERROR",
        { status: response.status },
      );
    }
    return data;
  }
}

async function resolveCityLocation(city, selectedLocations) {
  const cityKey = city.toLowerCase();
  const selectedLocation = selectedLocations.get(cityKey);
  if (selectedLocation) {
    return { city, location: validateLocation(selectedLocation) };
  }

  const locations = await searchCityLocations(city);
  if (locations.length === 0) {
    throw cityNotFoundError(city);
  }
  return locations.length > 1
    ? { city, locations }
    : { city, location: locations[0] };
}

async function searchCityLocations(city) {
  const searchParams = new URLSearchParams({
    name: city,
    count: String(MAX_CITY_MATCHES),
    language: "es",
    format: "json",
  });
  const response = await fetchJson(`${GEOCODING_URL}?${searchParams}`);
  if (!isRecord(response)) {
    throw new WeatherError(
      "La respuesta de geocodificación tiene un formato inesperado.",
      "INVALID_RESPONSE",
    );
  }

  if (response.results === undefined && Number.isFinite(response.generationtime_ms)) {
    return [];
  }
  if (!Array.isArray(response.results)) {
    throw new WeatherError(
      "La respuesta de geocodificación tiene un formato inesperado.",
      "INVALID_RESPONSE",
    );
  }

  return response.results.map(validateLocation);
}

/**
 * Busca localidades para sugerir coincidencias mientras se escribe.
 *
 * @param {string} query Texto de búsqueda con al menos dos caracteres.
 * @returns {Promise<Object[]>} Localidades encontradas, hasta cinco.
 * @throws {WeatherError} Si la búsqueda o la respuesta de geocodificación falla.
 */
export async function searchCitySuggestions(query) {
  const city = validateCityName(query);
  if (city.length < 2) {
    return [];
  }
  return searchCityLocations(city);
}

function validateForecast(forecast) {
  if (
    !isRecord(forecast) ||
    !isRecord(forecast.current) ||
    typeof forecast.current.time !== "string" ||
    !Number.isFinite(forecast.current.temperature_2m) ||
    !isRecord(forecast.hourly) ||
    !Array.isArray(forecast.hourly.time) ||
    !forecast.hourly.time.every((time) => typeof time === "string") ||
    !isRecord(forecast.daily) ||
    !Array.isArray(forecast.daily.time) ||
    !forecast.daily.time.every((time) => typeof time === "string") ||
    !isValidTimezone(forecast.timezone)
  ) {
    throw new WeatherError(
      "La respuesta meteorológica no incluye datos válidos para mostrar.",
      "INVALID_RESPONSE",
    );
  }
  return forecast;
}

function createWeatherData(location, forecast) {
  return {
    city: location.name,
    admin: location.admin1,
    country: location.country,
    timezone: forecast.timezone,
    elevation: forecast.elevation,
    current: forecast.current,
    currentUnits: forecast.current_units,
    hourly: forecast.hourly,
    hourlyUnits: forecast.hourly_units,
    daily: forecast.daily,
    dailyUnits: forecast.daily_units,
  };
}

async function fetchWeatherDataForCities(cities, selectedLocations) {
  const resolutions = await Promise.all(
    cities.map((city) => resolveCityLocation(city, selectedLocations)),
  );
  const unresolvedCity = resolutions.find((result) => result.locations);
  if (unresolvedCity) {
    const resolvedLocations = new Map(
      resolutions
        .filter((result) => result.location)
        .map((result) => [result.city.toLowerCase(), result.location]),
    );
    throw new CitySelectionRequiredError(
      unresolvedCity.city,
      unresolvedCity.locations,
      resolvedLocations,
    );
  }

  const locations = resolutions.map((result) => result.location);
  const forecastParams = new URLSearchParams({
    latitude: locations.map(({ latitude }) => String(latitude)).join(","),
    longitude: locations.map(({ longitude }) => String(longitude)).join(","),
    timezone: "auto",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    precipitation_unit: "mm",
    forecast_days: "7",
    forecast_hours: "24",
    current: FORECAST_VARIABLES.current.join(","),
    hourly: FORECAST_VARIABLES.hourly.join(","),
    daily: FORECAST_VARIABLES.daily.join(","),
  });
  const response = await fetchJson(`${FORECAST_URL}?${forecastParams}`);
  const forecasts = Array.isArray(response) ? response : [response];
  if (forecasts.length !== locations.length) {
    throw new WeatherError(
      "La respuesta meteorológica no coincide con las ciudades solicitadas.",
      "INVALID_RESPONSE",
    );
  }

  return forecasts.map((forecast, index) =>
    createWeatherData(locations[index], validateForecast(forecast)),
  );
}

function normalizeSelectedLocations(cities, locations) {
  if (!(locations instanceof Map)) {
    throw new WeatherError(
      "Las localidades seleccionadas no tienen un formato válido.",
      "INVALID_OPTIONS",
    );
  }
  return new Map(
    cities.flatMap((city) => {
      const key = city.toLowerCase();
      const location = locations.get(key);
      return location === undefined ? [] : [[key, validateLocation(location)]];
    }),
  );
}

function createCitiesCacheKey(cities, locations) {
  return JSON.stringify(
    cities.map((city) => {
      const key = city.toLowerCase();
      const location = locations.get(key);
      return location
        ? [key, location.latitude, location.longitude]
        : [key];
    }),
  );
}

/**
 * Datos meteorológicos normalizados para una localidad.
 *
 * @typedef {Object} WeatherData
 * @property {string} city Nombre de la ciudad.
 * @property {string|undefined} admin División administrativa, si la API la proporciona.
 * @property {string|undefined} country País, si la API lo proporciona.
 * @property {string} timezone Zona horaria IANA de la localidad.
 * @property {number|undefined} elevation Elevación en metros, si está disponible.
 * @property {Object} current Condiciones meteorológicas actuales.
 * @property {Object|undefined} currentUnits Unidades de las condiciones actuales.
 * @property {Object} hourly Pronóstico por hora.
 * @property {Object|undefined} hourlyUnits Unidades del pronóstico por hora.
 * @property {Object} daily Pronóstico diario.
 * @property {Object|undefined} dailyUnits Unidades del pronóstico diario.
 */
/**
 * Obtiene el pronóstico de varias ciudades con una sola solicitud de Forecast API.
 * Las búsquedas de geocodificación se ejecutan en paralelo.
 *
 * @param {string[]} cities Entre 1 y 5 nombres únicos de ciudades.
 * @param {Object} [options={}] Opciones de consulta.
 * @param {Map<string, Object>} [options.locations] Localidades ya seleccionadas,
 *   indexadas por el nombre normalizado de la ciudad.
 * @returns {Promise<WeatherData[]>} Pronósticos en el mismo orden de `cities`.
 * @remarks Conserva los resultados válidos en una caché LRU en memoria durante
 *   una hora; no depende de APIs específicas de navegador o sistema operativo.
 * @throws {CitySelectionRequiredError} Si alguna ciudad requiere escoger
 *   una localidad; el error indica `city`, `locations` y las ya resueltas.
 * @throws {WeatherError} Si una entrada, respuesta o solicitud no es válida.
 */
export async function getWeatherForCities(cities, options = {}) {
  const normalizedCities = validateCityNames(cities);
  if (!isRecord(options)) {
    throw new WeatherError("Las opciones de consulta no son válidas.", "INVALID_OPTIONS");
  }
  const locations = normalizeSelectedLocations(
    normalizedCities,
    options.locations ?? new Map(),
  );
  const cacheKey = createCitiesCacheKey(normalizedCities, locations);
  return weatherCache.getOrLoad(
    cacheKey,
    () => fetchWeatherDataForCities(normalizedCities, locations),
  );
}

/**
 * Obtiene las condiciones actuales, el pronóstico horario de 24 horas y el
 * pronóstico diario de 7 días.
 *
 * Sin `options.location`, busca la ciudad. Si hay varias coincidencias,
 * rechaza la promesa con `CitySelectionRequiredError`; pasa una de sus
 * localidades en `options.location` para consultar la elegida.
 *
 * @param {string} city Nombre de la ciudad (máximo 100 caracteres).
 * @param {Object} [options={}] Opciones de consulta.
 * @param {Object} [options.location] Localidad seleccionada de
 *   `CitySelectionRequiredError.locations`.
 * @returns {Promise<WeatherData>} Datos meteorológicos y sus unidades.
 * @remarks Reutiliza el resultado en caché durante una hora en este runtime.
 * @throws {WeatherError} Rechaza con un error tipado si la entrada, la API
 *   o la respuesta no son válidas, o si falla la conexión.
 * @throws {CitySelectionRequiredError} Rechaza cuando hay varias localidades
 *   y todavía no se ha seleccionado una.
 * @example
 * import { CitySelectionRequiredError, getWeather } from "./api/openMeteo.js";
 *
 * const madrid = await getWeather("Madrid");
 * console.log(madrid.current.temperature_2m, madrid.currentUnits?.temperature_2m);
 *
 * try {
 *   await getWeather("San José");
 * } catch (error) {
 *   if (!(error instanceof CitySelectionRequiredError)) throw error;
 *   const [location] = error.locations;
 *   const sanJose = await getWeather(error.city, { location });
 *   console.log(sanJose.timezone);
 * }
 */
export async function getWeather(city, options = {}) {
  const normalizedCity = validateCityName(city);
  if (!isRecord(options)) {
    throw new WeatherError("Las opciones de consulta no son válidas.", "INVALID_OPTIONS");
  }
  const locations = new Map();
  if (options.location !== undefined) {
    locations.set(normalizedCity.toLowerCase(), options.location);
  }
  const [weather] = await getWeatherForCities([normalizedCity], { locations });
  return weather;
}