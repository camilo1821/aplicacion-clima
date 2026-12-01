export function renderError(element, error) {
  element.className = "status status-error";
  element.textContent =
    error instanceof Error
      ? error.message
      : "Ocurrió un error inesperado al consultar el clima.";
}