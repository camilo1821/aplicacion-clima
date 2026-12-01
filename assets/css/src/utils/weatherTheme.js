const WEATHER_CODES = {
  clear: new Set([0]),
  cloudy: new Set([1, 2, 3, 45, 48]),
  snow: new Set([71, 73, 75, 77, 85, 86]),
  storms: new Set([95, 96, 99]),
};

const RAIN_CODE_RANGES = [[51, 67], [80, 82]];
const DAYLIGHT_FLAGS = { night: 0, day: 1 };

const WEATHER_THEMES = {
  clearDay: "sunny",
  night: "night",
  rain: "rain",
  cloudy: "cloudy",
  snow: "snow",
  storms: "storm",
  fallback: "default",
};

function isRain(code) {
  return RAIN_CODE_RANGES.some(([first, last]) => code >= first && code <= last);
}

export function resolveWeatherTheme(weatherCode, isDay) {
  if (!Number.isInteger(weatherCode)) return WEATHER_THEMES.fallback;
  if (WEATHER_CODES.storms.has(weatherCode)) return WEATHER_THEMES.storms;
  if (WEATHER_CODES.snow.has(weatherCode)) return WEATHER_THEMES.snow;
  if (isRain(weatherCode)) return WEATHER_THEMES.rain;
  if (WEATHER_CODES.cloudy.has(weatherCode)) return WEATHER_THEMES.cloudy;

  if (
    !WEATHER_CODES.clear.has(weatherCode) ||
    (isDay !== DAYLIGHT_FLAGS.night && isDay !== DAYLIGHT_FLAGS.day)
  ) {
    return WEATHER_THEMES.fallback;
  }
  return isDay === DAYLIGHT_FLAGS.day ? WEATHER_THEMES.clearDay : WEATHER_THEMES.night;
}
