import { getCurrentTemperature } from "./api/openMeteo.js";
import { renderError } from "./ui/renderError.js";
import { renderWeather } from "./ui/renderWeather.js";
import {
  createLocalClock,
  queryWeatherWithLocalClock,
} from "./utils/localClock.js";
import { resolveWeatherTheme } from "./utils/weatherTheme.js";

const form = document.querySelector("#city-form");
const cityInput = document.querySelector("#city-input");
const result = document.querySelector("#weather-result");
const content = document.querySelector("#weather-content");
const submitButton = form.querySelector('button[type="submit"]');
const localClock = document.querySelector("#local-clock");

const cityClock = createLocalClock(localClock);
cityClock.update();
setInterval(cityClock.update, 60_000);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (!city) {
    result.textContent = "Escribe el nombre de una ciudad.";
    result.className = "status status-error";
    cityInput.setAttribute("aria-invalid", "true");
    cityInput.focus();
    return;
  }

  cityInput.removeAttribute("aria-invalid");
  content.replaceChildren();
  submitButton.disabled = true;
  result.textContent = "Consultando el clima...";
  result.className = "status";
  submitButton.setAttribute("aria-busy", "true");

  try {
    const weather = await queryWeatherWithLocalClock(
      city,
      getCurrentTemperature,
      cityClock,
    );
    document.body.dataset.weatherTheme = resolveWeatherTheme(
      weather.current?.weather_code,
      weather.current?.is_day,
    );
    renderWeather(content, weather);
    result.textContent = `Pronóstico actualizado para ${weather.city}.`;
    result.className = "status";
  } catch (error) {
    renderError(result, error);
  } finally {
    submitButton.disabled = false;
    submitButton.removeAttribute("aria-busy");
  }
});