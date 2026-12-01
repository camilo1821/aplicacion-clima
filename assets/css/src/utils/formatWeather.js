export function formatTemperature(temperature) {
  return typeof temperature === "number"
    ? `${new Intl.NumberFormat("es", { maximumFractionDigits: 1 }).format(temperature)} °C`
    : "—";
}

export function formatNumber(value, digits = 0, unit = "") {
  if (typeof value !== "number") return "—";
  const safeDigits =
    typeof digits === "number" && Number.isFinite(digits)
      ? Math.max(0, Math.min(20, Math.trunc(digits)))
      : 0;
  return `${new Intl.NumberFormat("es", { maximumFractionDigits: safeDigits }).format(value)}${unit ? ` ${unit}` : ""}`;
}

export function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function formatDate(value, options = {}) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("es", options).format(date);
}

export function weatherDescription(code, isDay = 1) {
  const descriptions = {
    0: "Cielo despejado",
    1: "Mayormente despejado",
    2: "Parcialmente nublado",
    3: "Nublado",
    45: "Neblina",
    48: "Neblina con escarcha",
    51: "Llovizna ligera",
    53: "Llovizna moderada",
    55: "Llovizna intensa",
    56: "Llovizna helada ligera",
    57: "Llovizna helada intensa",
    61: "Llueve ligeramente",
    63: "Lluvia moderada",
    65: "Lluvia intensa",
    66: "Lluvia helada ligera",
    67: "Lluvia helada intensa",
    71: "Nevada ligera",
    73: "Nevada moderada",
    75: "Nevada intensa",
    77: "Granizos de nieve",
    80: "Chubascos ligeros",
    81: "Chubascos moderados",
    82: "Chubascos violentos",
    85: "Chubascos de nieve ligeros",
    86: "Chubascos de nieve intensos",
    95: "Tormenta",
    96: "Tormenta con granizo ligero",
    99: "Tormenta con granizo intenso",
  };
  if (code === 0) return isDay ? "Cielo despejado" : "Noche despejada";
  return descriptions[code] || "Condiciones variables";
}