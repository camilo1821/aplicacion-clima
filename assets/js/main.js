import {
  CitySelectionRequiredError,
  getWeatherForCities,
  validateCityNames,
} from "./api/openMeteo.js";
import { renderError } from "./ui/renderError.js";
import { renderWeather } from "./ui/renderWeather.js";
import { renderWeatherComparison } from "./ui/renderWeatherComparison.js";
import { createLocalClock } from "./utils/localClock.js";
import { resolveWeatherTheme } from "./utils/weatherTheme.js";

const form = document.querySelector("#city-form");
const cityInput = document.querySelector("#city-input");
const result = document.querySelector("#weather-result");
const content = document.querySelector("#weather-content");
const locationControl = document.querySelector("#city-location-control");
const locationSelect = document.querySelector("#city-location");
const locationLabel = locationControl.querySelector("label");
const submitButton = form.querySelector('button[type="submit"]');
const localClock = document.querySelector("#local-clock");
const clockLabel = document.querySelector("#clock-label");
let pendingCities = [];
let pendingCity = "";
let pendingLocations = [];
let resolvedLocations = new Map();

const cityClock = createLocalClock(localClock);
cityClock.update();
setInterval(cityClock.update, 60_000);

function sameCityList(first, second) {
  return (
    first.length === second.length &&
    first.every((city, index) => city.toLowerCase() === second[index].toLowerCase())
  );
}

function clearPendingSelection() {
  pendingCities = [];
  pendingCity = "";
  pendingLocations = [];
  resolvedLocations = new Map();
  locationSelect.replaceChildren();
  locationControl.hidden = true;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  let cities;
  try {
    cities = validateCityNames(cityInput.value.split(","));
    cityInput.removeAttribute("aria-invalid");
  } catch (error) {
    result.textContent = error.message;
    result.className = "status status-error";
    cityInput.setAttribute("aria-invalid", "true");
    cityInput.focus();
    return;
  }

  const isPendingQuery = sameCityList(pendingCities, cities);
  if (!isPendingQuery) {
    clearPendingSelection();
  }
  const selectedLocations = isPendingQuery
    ? new Map(resolvedLocations)
    : new Map();
  if (isPendingQuery && locationSelect.value === "") {
    result.textContent = "Elige una localidad de la lista.";
    result.className = "status status-error";
    locationSelect.focus();
    return;
  }
  if (isPendingQuery) {
    selectedLocations.set(
      pendingCity.toLowerCase(),
      pendingLocations[Number(locationSelect.value)],
    );
  }

  content.replaceChildren();
  submitButton.disabled = true;
  result.textContent = "Consultando el clima...";
  result.className = "status";
  submitButton.setAttribute("aria-busy", "true");

  try {
    const weatherResults = await getWeatherForCities(cities, {
      locations: selectedLocations,
    });
    clearPendingSelection();
    cityClock.setTimezone(weatherResults[0].timezone);
    clockLabel.textContent =
      weatherResults.length === 1
        ? "Hora local de la ciudad"
        : `Hora local de ${weatherResults[0].city}`;
    document.body.dataset.weatherTheme = resolveWeatherTheme(
      weatherResults[0].current?.weather_code,
      weatherResults[0].current?.is_day,
    );
    if (weatherResults.length > 1) {
      renderWeatherComparison(content, weatherResults);
    }
    weatherResults.forEach((weather, index) => {
      const card = document.createElement("div");
      card.className = "city-weather-card";
      card.setAttribute("role", "region");
      card.setAttribute("aria-label", `Pronóstico para ${weather.city}`);
      renderWeather(card, weather, `city-${index + 1}`, {
        collapseForecasts: weatherResults.length > 1,
        collapseHourlyForecast: weatherResults.length === 1,
      });
      content.append(card);
    });
    const updatedLabel = weatherResults.length === 1
      ? "Pronóstico actualizado para"
      : "Pronósticos actualizados para";
    result.textContent =
      `${updatedLabel} ${weatherResults.map(({ city }) => city).join(", ")}.`;
    result.className = "status";
  } catch (error) {
    if (error instanceof CitySelectionRequiredError) {
      pendingCities = cities;
      pendingCity = error.city;
      pendingLocations = error.locations;
      resolvedLocations = error.resolvedLocations;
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
      locationLabel.textContent = `Elige una localidad para ${error.city}`;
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