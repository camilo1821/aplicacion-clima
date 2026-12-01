const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 500;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 20;
const MAX_CITY_NAME_LENGTH = 100;
const MAX_CITY_MATCHES = 5;
const weatherCache = new Map();
const inFlightRequests = new Map();

export class CitySelectionRequiredError extends Error {
  constructor(locations) {
    super("Se encontraron varias localidades. Elige una para consultar el clima.");
    this.name = "CitySelectionRequiredError";
    this.code = "CITY_SELECTION_REQUIRED";
    this.locations = locations;
  }
}

export function validateCityName(city) {
  if (typeof city !== "string") {
    throw new Error("El nombre de la ciudad debe ser texto.");
  }

  const trimmedCity = city.trim();
  if (!trimmedCity) {
    throw new Error("Escribe el nombre de una ciudad.");
  }
  if (trimmedCity.length > MAX_CITY_NAME_LENGTH) {
    throw new Error(
      `El nombre de la ciudad no puede superar ${MAX_CITY_NAME_LENGTH} caracteres.`,
    );
  }

  return trimmedCity;
}

function validateLocation(location) {
  if (
    !location ||
    typeof location.name !== "string" ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude)
  ) {
    throw new Error("La respuesta de geocodificación no incluye una localidad válida.");
  }

  return location;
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
      throw new Error("No hay conexión con el servicio meteorológico. Comprueba tu red.", { cause: error });
    }

    if (!response.ok) {
      const canRetry = response.status === 429 || response.status >= 500;
      if (canRetry && attempt < MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1)));
        continue;
      }
      if (response.status === 400) {
        throw new Error("El servicio rechazó los parámetros de consulta meteorológica. Comprueba las variables solicitadas.");
      }
      if (response.status === 429) {
        throw new Error("Se alcanzó el límite temporal de consultas de Open-Meteo. Espera un momento y vuelve a intentarlo.");
      }
      if (response.status === 503) {
        throw new Error("Open-Meteo está temporalmente sobrecargado. Espera unos segundos y vuelve a intentarlo.");
      }
      throw new Error(`El servicio meteorológico no está disponible (HTTP ${response.status}). Inténtalo de nuevo más tarde.`);
    }

    const data = await response.json();
    if (data?.error === true) {
      const reason = typeof data.reason === "string" ? data.reason : "";
      if (/overloaded/i.test(reason)) {
        if (attempt < MAX_RETRIES) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1)));
          continue;
        }
        throw new Error("Open-Meteo está temporalmente sobrecargado. Espera unos segundos y vuelve a intentarlo.");
      }
      throw new Error(`El servicio meteorológico respondió con un error${reason ? `: ${reason}` : "."}`);
    }
    return data;
  }
}

async function fetchCurrentTemperature(city, selectedLocation) {
  let location = selectedLocation;
  if (!location) {
    const searchParams = new URLSearchParams({
      name: city,
      count: String(MAX_CITY_MATCHES),
      language: "es",
      format: "json",
    });
    const locations = await fetchJson(`${GEOCODING_URL}?${searchParams}`);
    const matches = locations.results;

    if (!Array.isArray(matches) || matches.length === 0) {
      throw new Error(`No se encontró la ciudad "${city}".`);
    }
    if (matches.length > 1) {
      throw new CitySelectionRequiredError(matches.map(validateLocation));
    }
    [location] = matches;
  }
  validateLocation(location);

  const forecastParams = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: "auto",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    precipitation_unit: "mm",
    forecast_days: "7",
    current: FORECAST_VARIABLES.current.join(","),
    hourly: FORECAST_VARIABLES.hourly.join(","),
    daily: FORECAST_VARIABLES.daily.join(","),
  });
  const forecast = await fetchJson(`${FORECAST_URL}?${forecastParams}`);
  if (!forecast.current || !forecast.hourly || !forecast.daily) {
    throw new Error("La API no devolvió todos los datos del pronóstico.");
  }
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

export async function getCurrentTemperature(city, selectedLocation) {
  const normalizedCity = validateCityName(city);
  const location = selectedLocation ? validateLocation(selectedLocation) : undefined;

  const normalizedKey = normalizedCity.toLowerCase();
  const cacheKey = location
    ? `location:${normalizedKey}:${location.latitude}:${location.longitude}`
    : `city:${normalizedKey}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.weather;
  }
  weatherCache.delete(cacheKey);

  const pendingRequest = inFlightRequests.get(cacheKey);
  if (pendingRequest) {
    return pendingRequest;
  }

  const request = fetchCurrentTemperature(normalizedCity, location)
    .then((weather) => {
      weatherCache.set(cacheKey, {
        weather,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      if (weatherCache.size > MAX_CACHE_ENTRIES) {
        const oldestCity = weatherCache.keys().next().value;
        weatherCache.delete(oldestCity);
      }
      return weather;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, request);
  return request;
}