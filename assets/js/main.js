import {
  CitySelectionRequiredError,
  getWeather,
  validateCityName,
} from "./api/openMeteo.js";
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
const locationControl = document.querySelector("#city-location-control");
const locationSelect = document.querySelector("#city-location");
const submitButton = form.querySelector('button[type="submit"]');
const localClock = document.querySelector("#local-clock");
let pendingCity = "";
let pendingLocations = [];

const cityClock = createLocalClock(localClock);
cityClock.update();
setInterval(cityClock.update, 60_000);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  let city;
  try {
    city = validateCityName(cityInput.value);
    cityInput.removeAttribute("aria-invalid");
  } catch (error) {
    result.textContent = error.message;
    result.className = "status status-error";
    cityInput.setAttribute("aria-invalid", "true");
    cityInput.focus();
    return;
  }
  if (pendingCity !== city) {
    pendingCity = "";
    pendingLocations = [];
    locationSelect.replaceChildren();
    locationControl.hidden = true;
  }
  const selectedLocation =
    pendingCity === city && locationSelect.value !== ""
      ? pendingLocations[Number(locationSelect.value)]
      : undefined;
  if (pendingCity === city && !selectedLocation) {
    result.textContent = "Elige una localidad de la lista.";
    result.className = "status status-error";
    locationSelect.focus();
    return;
  }

  content.replaceChildren();
  submitButton.disabled = true;
  result.textContent = "Consultando el clima...";
  result.className = "status";
  submitButton.setAttribute("aria-busy", "true");

  try {
    const weather = await queryWeatherWithLocalClock(
      city,
      (requestedCity) =>
        getWeather(requestedCity, { location: selectedLocation }),
      cityClock,
    );
    pendingCity = "";
    pendingLocations = [];
    locationSelect.replaceChildren();
    locationControl.hidden = true;
    document.body.dataset.weatherTheme = resolveWeatherTheme(
      weather.current?.weather_code,
      weather.current?.is_day,
    );
    renderWeather(content, weather);
    result.textContent = `Pronóstico actualizado para ${weather.city}.`;
    result.className = "status";
  } catch (error) {
    if (error instanceof CitySelectionRequiredError) {
      pendingCity = city;
      pendingLocations = error.locations;
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Selecciona una localidad";
      placeholder.disabled = true;
      placeholder.selected = true;
      locationSelect.replaceChildren(
        placeholder,
        ...pendingLocations.map((location, index) => {
          const option = document.createElement("option");
          const administrativeArea = location.admin1 ? `, ${location.admin1}` : "";
          const country = location.country ? `, ${location.country}` : "";
          option.value = String(index);
          option.textContent = `${location.name}${administrativeArea}${country}`;
          return option;
        }),
      );
      locationControl.hidden = false;
      result.textContent = error.message;
      result.className = "status";
    } else {
      renderError(result, error);
    }
  } finally {
    submitButton.disabled = false;
    submitButton.removeAttribute("aria-busy");
  }
});