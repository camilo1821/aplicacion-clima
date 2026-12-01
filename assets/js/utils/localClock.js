function createTimeFormatter(timezone) {
  if (typeof timezone !== "string" || timezone.trim() === "") {
    throw new RangeError("A valid IANA timezone is required.");
  }

  return new Intl.DateTimeFormat("es-ES", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export function formatLocalTime(date, timezone) {
  return createTimeFormatter(timezone).format(date);
}

export function createLocalClock(element, now = () => new Date()) {
  let formatter;

  function update() {
    if (!formatter) {
      element.textContent = "--:--";
      element.removeAttribute?.("datetime");
      return;
    }

    const instant = now();
    element.textContent = formatter.format(instant);
    element.dateTime = instant.toISOString();
  }

  function setTimezone(timezone) {
    const nextFormatter = createTimeFormatter(timezone);
    formatter = nextFormatter;
    update();
  }

  return { setTimezone, update };
}

export async function queryWeatherWithLocalClock(city, fetchWeather, clock) {
  const weather = await fetchWeather(city);
  clock.setTimezone(weather.timezone);
  return weather;
}
