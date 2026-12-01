import {
  formatTemperature,
  formatNumber,
  formatTime,
  formatDate,
  weatherDescription,
} from "../utils/formatWeather.js";

function makeHeading(tag, className, text) {
  const heading = document.createElement(tag);
  heading.className = className;
  heading.textContent = text;
  return heading;
}

function makeDetail(label, value) {
  const item = document.createElement("div");
  item.className = "detail";
  const labelElement = document.createElement("dt");
  labelElement.textContent = label;
  const valueElement = document.createElement("dd");
  valueElement.textContent = value;
  item.append(labelElement, valueElement);
  return item;
}

function detailValue(value, unit, digits = 0) {
  return formatNumber(value, digits, unit);
}

const HOUR_METRICS = [
  ["temperature_2m","Temperatura 2 m","°C",1],
  ["relative_humidity_2m","Humedad relativa","%",0],
  ["dew_point_2m","Punto de rocío","°C",1],
  ["apparent_temperature","Temperatura aparente","°C",1],
  ["precipitation_probability","Probabilidad de precipitación","%",0],
  ["precipitation","Precipitación","mm",1],
  ["rain","Lluvia","mm",1],
  ["showers","Chubascos","mm",1],
  ["snowfall","Nevada","cm",1],
  ["snow_depth","Profundidad de nieve","m",2],
  ["weather_code","Tiempo","",0,"text"],
  ["pressure_msl","Presión a nivel del mar","hPa",1],
  ["surface_pressure","Presión en superficie","hPa",1],
  ["cloud_cover","Nubosidad total","%",0],
  ["cloud_cover_low","Nubosidad baja","%",0],
  ["cloud_cover_mid","Nubosidad media","%",0],
  ["cloud_cover_high","Nubosidad alta","%",0],
  ["visibility","Visibilidad","m",0],
  ["evapotranspiration","Evapotranspiración","mm",2],
  ["et0_fao_evapotranspiration","Evapotranspiración FAO ET₀","mm",2],
  ["vapour_pressure_deficit","Déficit de presión de vapor","kPa",2],
  ["wind_speed_10m","Viento 10 m","km/h",1],
  ["wind_speed_80m","Viento 80 m","km/h",1],
  ["wind_speed_120m","Viento 120 m","km/h",1],
  ["wind_speed_180m","Viento 180 m","km/h",1],
  ["wind_direction_10m","Dirección viento 10 m","°",0],
  ["wind_direction_80m","Dirección viento 80 m","°",0],
  ["wind_direction_120m","Dirección viento 120 m","°",0],
  ["wind_direction_180m","Dirección viento 180 m","°",0],
  ["wind_gusts_10m","Rachas 10 m","km/h",1],
  ["temperature_80m","Temperatura 80 m","°C",1],
  ["temperature_120m","Temperatura 120 m","°C",1],
  ["temperature_180m","Temperatura 180 m","°C",1],
  ["soil_temperature_0cm","Temperatura suelo 0 cm","°C",1],
  ["soil_temperature_6cm","Temperatura suelo 6 cm","°C",1],
  ["soil_temperature_18cm","Temperatura suelo 18 cm","°C",1],
  ["soil_temperature_54cm","Temperatura suelo 54 cm","°C",1],
  ["soil_moisture_0_to_1cm","Humedad suelo 0–1 cm","m³/m³",2],
  ["soil_moisture_1_to_3cm","Humedad suelo 1–3 cm","m³/m³",2],
  ["soil_moisture_3_to_9cm","Humedad suelo 3–9 cm","m³/m³",2],
  ["soil_moisture_9_to_27cm","Humedad suelo 9–27 cm","m³/m³",2],
  ["soil_moisture_27_to_81cm","Humedad suelo 27–81 cm","m³/m³",2],
];

const DAILY_METRICS = [
  ["weather_code","Tiempo","",0,"text"],
  ["temperature_2m_max","Temperatura máxima","°C",1],
  ["temperature_2m_min","Temperatura mínima","°C",1],
  ["apparent_temperature_max","Sensación máxima","°C",1],
  ["apparent_temperature_min","Sensación mínima","°C",1],
  ["uv_index_max","Índice UV máximo","",1],
  ["uv_index_clear_sky_max","UV cielo despejado máximo","",1],
  ["sunrise","Salida del sol","",0,"time"],
  ["sunset","Puesta del sol","",0,"time"],
  ["daylight_duration","Duración de luz","h",2,"duration"],
  ["sunshine_duration","Duración de sol","h",2,"duration"],
  ["moonrise","Salida de la Luna","",0,"time"],
  ["moonset","Puesta de la Luna","",0,"time"],
  ["moon_phase","Fase lunar","",2],
  ["rain_sum","Suma de lluvia","mm",1],
  ["showers_sum","Suma de chubascos","mm",1],
  ["snowfall_sum","Suma de nieve","cm",1],
  ["precipitation_sum","Precipitación total","mm",1],
  ["precipitation_hours","Horas con precipitación","h",1],
  ["precipitation_probability_max","Probabilidad máxima","%",0],
  ["wind_speed_10m_max","Viento máximo","km/h",1],
  ["wind_gusts_10m_max","Racha máxima","km/h",1],
  ["wind_direction_10m_dominant","Dirección dominante","°",0],
  ["shortwave_radiation_sum","Radiación solar corta","MJ/m²",2],
  ["et0_fao_evapotranspiration","Evapotranspiración FAO ET₀","mm",2],
];

function formatMetric(key, value, metric, isDay = 1) {
  const [, , unit, digits, mode] = metric;
  if (mode === "text") {
    return typeof value === "number" ? weatherDescription(value, isDay) : "—";
  }
  if (mode === "time") return formatTime(value);
  if (mode === "duration") return typeof value === "number" ? formatNumber(value / 3600, digits, unit) : "—";
  return formatNumber(value, digits, unit);
}

function appendScrollableDetails(container, title, ariaLabel, table) {
  const details = document.createElement("details");
  details.className = "data-details";
  const summary = document.createElement("summary");
  summary.textContent = title;
  const wrap = document.createElement("div");
  wrap.className = "data-scroll";
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", ariaLabel);
  wrap.append(table);
  details.append(summary, wrap);
  container.append(details);
}

function getWeatherIcon(code) {
  if (code === 0) return "☀";
  if (code === 1 || code === 2) return "⛅";
  if (code === 3) return "☁";
  if (code === 45 || code === 48) return "〰";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "☂";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄";
  if ([95, 96, 99].includes(code)) return "⚡";
  return "✦";
}

function createForecastDisclosure(section, label) {
  const disclosure = document.createElement("details");
  disclosure.className = "forecast-disclosure";
  const summary = document.createElement("summary");
  summary.textContent = label;
  disclosure.append(summary, section);
  return disclosure;
}

/**
 * Muestra hasta siete días de datos diarios devueltos por Open-Meteo.
 *
 * @param {HTMLElement} element Contenedor donde se añade el pronóstico.
 * @param {Object} weather Respuesta normalizada con la propiedad `daily`.
 * @param {string} [idSuffix=""] Sufijo para mantener IDs únicos entre tarjetas.
 * @returns {HTMLElement} Sección de pronóstico creada.
 */
export function renderSevenDayForecast(element, weather, idSuffix = "") {
  const suffix = idSuffix ? `-${idSuffix}` : "";
  const dailyTitleId = `daily-title${suffix}`;
  const daily = weather.daily || {};
  const days = daily.time || [];
  const dailySection = document.createElement("section");
  dailySection.className = "forecast-section";
  dailySection.setAttribute("aria-labelledby", dailyTitleId);
  dailySection.append(makeHeading("h2", "section-title", "Los próximos 7 días"));
  dailySection.lastElementChild.id = dailyTitleId;

  const dailyGrid = document.createElement("div");
  dailyGrid.className = "daily-grid";
  dailyGrid.tabIndex = 0;
  dailyGrid.setAttribute("role", "region");
  dailyGrid.setAttribute("aria-label", "Pronóstico diario desplazable de hasta 7 días");
  days.slice(0, 7).forEach((day, i) => {
    const article = document.createElement("article");
    article.className = "day-card";
    const dayLabel = i === 0
      ? "Hoy"
      : formatDate(day, { weekday: "short", day: "numeric", month: "short" });
    const date = document.createElement("h3");
    date.textContent = dayLabel;
    const iconMark = document.createElement("div");
    iconMark.className = "weather-mark";
    iconMark.setAttribute("aria-hidden", "true");
    iconMark.textContent = getWeatherIcon(daily.weather_code?.[i]);
    const conditionName = document.createElement("p");
    conditionName.className = "day-condition";
    conditionName.textContent = weatherDescription(daily.weather_code?.[i], 1);
    const temps = document.createElement("p");
    temps.className = "day-temperatures";
    temps.textContent = `${formatTemperature(daily.temperature_2m_max?.[i])} · ${formatTemperature(daily.temperature_2m_min?.[i])}`;
    const details = document.createElement("dl");
    details.className = "day-details";
    [
      ["Lluvia", detailValue(daily.precipitation_sum?.[i], "mm", 1)],
      ["Probabilidad", detailValue(daily.precipitation_probability_max?.[i], "%")],
      ["Sol", typeof daily.sunshine_duration?.[i] === "number" ? detailValue(daily.sunshine_duration[i] / 3600, "h", 1) : "—"],
      ["UV", detailValue(daily.uv_index_max?.[i], "", 1)],
      ["Viento máx.", detailValue(daily.wind_speed_10m_max?.[i], "km/h", 1)],
    ].forEach(([label, value]) => details.append(makeDetail(label, value)));
    article.append(date, iconMark, conditionName, temps, details);
    dailyGrid.append(article);
  });
  dailySection.append(dailyGrid);

  const detailedDailyTable = document.createElement("table");
  detailedDailyTable.className = "hourly-table detailed-table daily-table";
  const detailedDailyHead = document.createElement("thead");
  const detailedDailyHeadRow = document.createElement("tr");
  [["Fecha","Fecha"]].concat(DAILY_METRICS.map(([key, label]) => [key, label])).forEach(([, label]) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    detailedDailyHeadRow.append(th);
  });
  detailedDailyHead.append(detailedDailyHeadRow);
  const detailedDailyBody = document.createElement("tbody");
  days.slice(0, 7).forEach((day, i) => {
    const row = document.createElement("tr");
    const dateCell = document.createElement("td");
    dateCell.textContent = formatDate(day, { weekday: "short", day: "numeric", month: "short" });
    row.append(dateCell);
    DAILY_METRICS.forEach((metric) => {
      const [key] = metric;
      const td = document.createElement("td");
      td.textContent = formatMetric(key, daily[key]?.[i], metric);
      row.append(td);
    });
    detailedDailyBody.append(row);
  });
  detailedDailyTable.append(detailedDailyHead, detailedDailyBody);
  appendScrollableDetails(
    dailySection,
    "Ver todos los valores diarios (hasta 7 días)",
    "Tabla detallada desplazable de los próximos 7 días",
    detailedDailyTable,
  );
  element.append(dailySection);
  return dailySection;
}

/**
 * Renderiza las condiciones actuales y los pronósticos horario y diario.
 *
 * @param {HTMLElement} element Contenedor de la tarjeta meteorológica.
 * @param {Object} weather Respuesta normalizada de Open-Meteo.
 * @param {string} [idSuffix=""] Sufijo para mantener IDs únicos entre tarjetas.
 * @param {Object} [options={}] Opciones de visualización.
 * @param {boolean} [options.collapseForecasts=false] Pliega los pronósticos horario
 *   y diario para facilitar la comparación de varias ciudades.
 * @param {boolean} [options.collapseHourlyForecast=false] Pliega solo el pronóstico
 *   horario.
 */
export function renderWeather(
  element,
  weather,
  idSuffix = "",
  { collapseForecasts = false, collapseHourlyForecast = false } = {},
) {
  element.replaceChildren();
  const suffix = idSuffix ? `-${idSuffix}` : "";
  const currentTitleId = `current-title${suffix}`;
  const hourlyTitleId = `hourly-title${suffix}`;
  const current = weather.current || {};
  const hourly = weather.hourly || {};
  const daily = weather.daily || {};
  weather.hourly = hourly;
  weather.daily = daily;
  const condition = weatherDescription(current.weather_code, current.is_day);

  const location = [
    weather.city,
    weather.admin,
    weather.country,
  ].filter((value, index, array) => value && array.indexOf(value) === index).join(", ");

  const currentSection = document.createElement("section");
  currentSection.className = "current-panel";
  currentSection.setAttribute("aria-labelledby", currentTitleId);

  const place = document.createElement("div");
  place.className = "location";
  place.append(
    makeHeading("h2", "section-kicker", "Condiciones actuales"),
  );
  const title = makeHeading("h3", "location-name", location);
  title.id = currentTitleId;
  place.append(title);

  const instrument = document.createElement("div");
  instrument.className = "instrument";
  const instrumentInner = document.createElement("div");
  instrumentInner.className = "instrument-inner";
  const temp = document.createElement("p");
  temp.className = "temperature";
  temp.textContent = formatTemperature(current.temperature_2m);
  const conditionText = document.createElement("p");
  conditionText.className = "condition";
  conditionText.textContent = condition;
  instrumentInner.append(temp, conditionText);
  instrument.append(instrumentInner);

  const currentDetails = document.createElement("dl");
  currentDetails.className = "detail-grid";
  [
    ["Temperatura", detailValue(current.temperature_2m, "°C", 1)],
    ["Sensación", detailValue(current.apparent_temperature, "°C", 1)],
    ["Humedad", detailValue(current.relative_humidity_2m, "%")],
    ["Hora diurna", typeof current.is_day === "number" ? (current.is_day ? "Sí" : "No") : "—"],
    ["Viento", detailValue(current.wind_speed_10m, "km/h", 1)],
    ["Racha", detailValue(current.wind_gusts_10m, "km/h", 1)],
    ["Dirección", detailValue(current.wind_direction_10m, "°")],
    ["Nubosidad", detailValue(current.cloud_cover, "%")],
    ["Precipitación", detailValue(current.precipitation, "mm", 1)],
    ["Lluvia", detailValue(current.rain, "mm", 1)],
    ["Chubascos", detailValue(current.showers, "mm", 1)],
    ["Nieve", detailValue(current.snowfall, "cm", 1)],
    ["Código meteorológico", typeof current.weather_code === "number" ? weatherDescription(current.weather_code, current.is_day) : "—"],
    ["Presión nivel mar", detailValue(current.pressure_msl, "hPa", 1)],
    ["Presión superficie", detailValue(current.surface_pressure, "hPa", 1)],
  ].forEach(([label, value]) => currentDetails.append(makeDetail(label, value)));

  currentSection.append(place, instrument, currentDetails);
  element.append(currentSection);

  // Find the first hourly entry at or after the current local hour.
  const hourlyTimes = hourly.time || [];
  const currentTime = current.time || "";
  let start = hourlyTimes.findIndex((time) => time >= currentTime);
  if (start < 0) start = 0;
  const end = Math.min(start + 24, hourlyTimes.length);

  const hourlySection = document.createElement("section");
  hourlySection.className = "forecast-section";
  hourlySection.setAttribute("aria-labelledby", hourlyTitleId);
  hourlySection.append(makeHeading("h2", "section-title", "Próximas 24 horas"));
  hourlySection.lastElementChild.id = hourlyTitleId;

  const tableWrap = document.createElement("div");
  tableWrap.className = "hourly-scroll";
  tableWrap.tabIndex = 0;
  tableWrap.setAttribute("aria-label", "Tabla desplazable de pronóstico por hora");
  const table = document.createElement("table");
  table.className = "hourly-table";
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  ["Hora", "Tiempo", "Temp.", "Sens.", "Lluvia", "Prob.", "Viento", "Nubos.", "HR", "Punto rocío"].forEach((text) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = text;
    headRow.append(th);
  });
  thead.append(headRow);
  const tbody = document.createElement("tbody");
  for (let i = start; i < end; i += 1) {
    const row = document.createElement("tr");
    const values = [
      formatTime(hourlyTimes[i]),
      weatherDescription(hourly.weather_code?.[i], 1),
      detailValue(hourly.temperature_2m?.[i], "°C", 1),
      detailValue(hourly.apparent_temperature?.[i], "°C", 1),
      detailValue(hourly.precipitation?.[i], "mm", 1),
      detailValue(hourly.precipitation_probability?.[i], "%"),
      detailValue(hourly.wind_speed_10m?.[i], "km/h", 1),
      detailValue(hourly.cloud_cover?.[i], "%"),
      detailValue(hourly.relative_humidity_2m?.[i], "%"),
      detailValue(hourly.dew_point_2m?.[i], "°C", 1),
    ];
    values.forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value;
      row.append(td);
    });
    tbody.append(row);
  }
  table.append(thead, tbody);
  tableWrap.append(table);
  hourlySection.append(tableWrap);

  const detailedHourlyTable = document.createElement("table");
  detailedHourlyTable.className = "hourly-table detailed-table";
  const detailedHourlyHead = document.createElement("thead");
  const detailedHourlyHeadRow = document.createElement("tr");
  [["Hora","Hora"]].concat(HOUR_METRICS.map(([key, label]) => [key, label])).forEach(([, label]) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    detailedHourlyHeadRow.append(th);
  });
  detailedHourlyHead.append(detailedHourlyHeadRow);
  const detailedHourlyBody = document.createElement("tbody");
  for (let i = start; i < end; i += 1) {
    const row = document.createElement("tr");
    const timeCell = document.createElement("td");
    timeCell.textContent = hourlyTimes[i] ? formatTime(hourlyTimes[i]) : "—";
    row.append(timeCell);
    HOUR_METRICS.forEach((metric) => {
      const [key] = metric;
      const td = document.createElement("td");
      td.textContent = formatMetric(key, hourly[key]?.[i], metric);
      row.append(td);
    });
    detailedHourlyBody.append(row);
  }
  detailedHourlyTable.append(detailedHourlyHead, detailedHourlyBody);
  appendScrollableDetails(
    hourlySection,
    "Ver todas las métricas horarias (24 horas)",
    "Tabla detallada desplazable de las próximas 24 horas",
    detailedHourlyTable,
  );
  const shouldCollapseHourlyForecast =
    collapseForecasts || collapseHourlyForecast;
  element.append(
    shouldCollapseHourlyForecast
      ? createForecastDisclosure(
          hourlySection,
          collapseForecasts
            ? "Pronóstico por hora · Próximas 24 horas"
            : "Próximas 24 horas",
        )
      : hourlySection,
  );

  const dailySection = renderSevenDayForecast(element, weather, idSuffix);
  if (collapseForecasts) {
    element.append(
      createForecastDisclosure(dailySection, "Pronóstico diario · Próximos 7 días"),
    );
  }
}