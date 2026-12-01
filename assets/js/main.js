import {
  CitySelectionRequiredError,
  getWeatherForCities,
  searchCitySuggestions,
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
const citySuggestionList = document.querySelector("#city-suggestions");
const citySuggestionStatus = document.querySelector("#city-suggestion-status");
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
const selectedCityLocations = new Map();
let citySuggestionLocations = [];
let suggestionTimer;
let suggestionRequestId = 0;
let activeSuggestionIndex = -1;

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

function getCurrentCityQuery() {
  return cityInput.value.slice(cityInput.value.lastIndexOf(",") + 1).trim();
}

function resetCitySuggestions() {
  citySuggestionLocations = [];
  citySuggestionList.replaceChildren();
  citySuggestionList.hidden = true;
  citySuggestionStatus.hidden = true;
  citySuggestionStatus.textContent = "";
  cityInput.setAttribute("aria-expanded", "false");
  cityInput.removeAttribute("aria-activedescendant");
  activeSuggestionIndex = -1;
}

function cancelCitySuggestions() {
  clearTimeout(suggestionTimer);
  suggestionRequestId += 1;
  resetCitySuggestions();
}

function setActiveSuggestion(index) {
  const options = [...citySuggestionList.querySelectorAll('[role="option"]')];
  if (options.length === 0) {
    activeSuggestionIndex = -1;
    cityInput.removeAttribute("aria-activedescendant");
    return;
  }

  activeSuggestionIndex = (index + options.length) % options.length;
  options.forEach((option, optionIndex) => {
    const isActive = optionIndex === activeSuggestionIndex;
    option.setAttribute("aria-selected", String(isActive));
    if (isActive) {
      cityInput.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({ block: "nearest" });
    }
  });
}

function chooseCitySuggestion(index) {
  const location = citySuggestionLocations[index];
  if (!location) {
    return;
  }

  const commaIndex = cityInput.value.lastIndexOf(",");
  const prefix = commaIndex === -1
    ? ""
    : `${cityInput.value.slice(0, commaIndex + 1)} `;
  cityInput.value = `${prefix}${location.name}`;
  selectedCityLocations.set(location.name.toLowerCase(), location);
  cityInput.removeAttribute("aria-invalid");
  cancelCitySuggestions();
  cityInput.focus();
}

function renderCitySuggestions(locations) {
  citySuggestionLocations = locations;
  citySuggestionList.replaceChildren();
  locations.forEach((location, index) => {
    const option = document.createElement("li");
    option.id = `city-suggestion-${index}`;
    option.className = "city-suggestion";
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    option.dataset.suggestionIndex = String(index);
    const administrativeArea = location.admin1 ? `, ${location.admin1}` : "";
    const country = location.country ? `, ${location.country}` : "";
    option.textContent = `${location.name}${administrativeArea}${country}`;
    citySuggestionList.append(option);
  });

  citySuggestionList.hidden = locations.length === 0;
  cityInput.setAttribute("aria-expanded", String(locations.length > 0));
  citySuggestionStatus.hidden = locations.length > 0;
  citySuggestionStatus.textContent = locations.length === 0
    ? "No se encontraron sugerencias. Puedes consultar el nombre escrito."
    : "";
}

function scheduleCitySuggestions() {
  clearTimeout(suggestionTimer);
  const requestId = ++suggestionRequestId;
  const query = getCurrentCityQuery();
  resetCitySuggestions();
  if (query.length < 2 || query.length > 100) {
    return;
  }

  citySuggestionStatus.hidden = false;
  citySuggestionStatus.textContent = "Buscando ciudades…";
  suggestionTimer = setTimeout(async () => {
    try {
      const locations = await searchCitySuggestions(query);
      if (
        requestId !== suggestionRequestId ||
        query !== getCurrentCityQuery()
      ) {
        return;
      }
      renderCitySuggestions(locations);
    } catch (error) {
      if (requestId !== suggestionRequestId) {
        return;
      }
      citySuggestionStatus.hidden = false;
      citySuggestionStatus.textContent =
        `No se pudieron cargar sugerencias. ${error.message}`;
    }
  }, 250);
}

cityInput.addEventListener("input", scheduleCitySuggestions);
cityInput.addEventListener("keydown", (event) => {
  if (citySuggestionList.hidden) {
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    setActiveSuggestion(activeSuggestionIndex + 1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    setActiveSuggestion(
      activeSuggestionIndex < 0
        ? citySuggestionList.children.length - 1
        : activeSuggestionIndex - 1,
    );
  } else if (event.key === "Enter" && activeSuggestionIndex >= 0) {
    event.preventDefault();
    chooseCitySuggestion(activeSuggestionIndex);
  } else if (event.key === "Escape") {
    cancelCitySuggestions();
  }
});
citySuggestionList.addEventListener("click", (event) => {
  const option = event.target.closest("[data-suggestion-index]");
  if (option) {
    chooseCitySuggestion(Number(option.dataset.suggestionIndex));
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  cancelCitySuggestions();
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
  const selectedLocations = new Map(selectedCityLocations);
  if (isPendingQuery) {
    for (const [city, location] of resolvedLocations) {
      selectedLocations.set(city, location);
    }
  }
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
    selectedCityLocations.clear();
    cityClock.setTimezone(weatherResults[0].timezone);
    clockLabel.textContent =
      weatherResults.length === 1
        ? "Hora local de la ubicación"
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