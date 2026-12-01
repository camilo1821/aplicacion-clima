const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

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
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error("No hay conexión con el servicio meteorológico. Comprueba tu red.");
  }
  if (!response.ok) {
    if (response.status === 400) {
      throw new Error("El servicio rechazó los parámetros de consulta meteorológica. Comprueba las variables solicitadas.");
    }
    throw new Error("El servicio meteorológico no está disponible. Inténtalo de nuevo.");
  }
  return response.json();
}

export async function getCurrentTemperature(city) {
  const searchParams = new URLSearchParams({
    name: city,
    count: "1",
    language: "es",
    format: "json",
  });
  const locations = await fetchJson(`${GEOCODING_URL}?${searchParams}`);
  const location = locations.results?.[0];

  if (!location) {
    throw new Error(`No se encontró la ciudad "${city}".`);
  }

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