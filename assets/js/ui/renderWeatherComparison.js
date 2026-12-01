import {
  formatNumber,
  formatTemperature,
  weatherDescription,
} from "../utils/formatWeather.js";

const COMPARISON_METRICS = [
  ["Condición", (current) => weatherDescription(current.weather_code, current.is_day)],
  ["Temperatura", (current) => formatTemperature(current.temperature_2m)],
  ["Sensación térmica", (current) => formatTemperature(current.apparent_temperature)],
  ["Humedad", (current) => formatNumber(current.relative_humidity_2m, 0, "%")],
  ["Viento", (current) => formatNumber(current.wind_speed_10m, 1, "km/h")],
  ["Rachas", (current) => formatNumber(current.wind_gusts_10m, 1, "km/h")],
  ["Precipitación", (current) => formatNumber(current.precipitation, 1, "mm")],
  ["Lluvia", (current) => formatNumber(current.rain, 1, "mm")],
  ["Nubosidad", (current) => formatNumber(current.cloud_cover, 0, "%")],
];

/**
 * Renderiza una tabla comparativa de las condiciones actuales de varias ciudades.
 *
 * @param {HTMLElement} element Contenedor donde se añade la comparación.
 * @param {Object[]} weatherResults Pronósticos normalizados de dos o más ciudades.
 * @returns {HTMLElement} Sección comparativa creada.
 */
export function renderWeatherComparison(element, weatherResults) {
  if (!Array.isArray(weatherResults) || weatherResults.length < 2) {
    throw new TypeError("La comparación requiere al menos dos ciudades.");
  }

  const section = document.createElement("section");
  section.className = "comparison-section";
  section.setAttribute("aria-labelledby", "weather-comparison-title");

  const title = document.createElement("h2");
  title.className = "section-title";
  title.id = "weather-comparison-title";
  title.textContent = "Comparación del clima actual";

  const description = document.createElement("p");
  description.className = "comparison-description";
  description.textContent = "Compara las condiciones actuales de cada ciudad.";

  const tableWrapper = document.createElement("div");
  tableWrapper.className = "comparison-scroll";
  tableWrapper.tabIndex = 0;
  tableWrapper.setAttribute("role", "region");
  tableWrapper.setAttribute(
    "aria-label",
    "Tabla desplazable de comparación del clima",
  );

  const table = document.createElement("table");
  table.className = "comparison-table";
  table.setAttribute("aria-label", "Comparación de las condiciones actuales");
  const head = document.createElement("thead");
  const headingRow = document.createElement("tr");
  const metricHeading = document.createElement("th");
  metricHeading.scope = "col";
  metricHeading.textContent = "Indicador";
  headingRow.append(metricHeading);

  weatherResults.forEach((weather, index) => {
    const cityHeading = document.createElement("th");
    const cityName = [
      weather.city || `Ciudad ${index + 1}`,
      weather.admin,
      weather.country,
    ].filter((value, valueIndex, values) => value && values.indexOf(value) === valueIndex);
    cityHeading.scope = "col";
    cityHeading.textContent = cityName.join(", ");
    headingRow.append(cityHeading);
  });
  head.append(headingRow);

  const body = document.createElement("tbody");
  COMPARISON_METRICS.forEach(([label, formatValue]) => {
    const row = document.createElement("tr");
    const metricName = document.createElement("th");
    metricName.scope = "row";
    metricName.textContent = label;
    row.append(metricName);

    weatherResults.forEach(({ current = {} }) => {
      const value = document.createElement("td");
      value.textContent = formatValue(current);
      row.append(value);
    });
    body.append(row);
  });

  table.append(head, body);
  tableWrapper.append(table);
  section.append(title, description, tableWrapper);
  element.append(section);
  return section;
}
