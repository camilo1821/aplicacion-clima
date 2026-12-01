# Clima en cualquier lugar

Aplicación web en JavaScript que permite consultar el clima de distintas ubicaciones mediante las API de geocodificación y pronóstico de [Open-Meteo](https://open-meteo.com/). Presenta las condiciones actuales, un pronóstico por hora y una previsión para los próximos días.

## Funcionalidades

- Busca hasta cinco ubicaciones simultáneamente, separadas por comas. Puedes probar con ciudades, pueblos, municipios y otras localidades; regiones, departamentos, provincias o estados; países; continentes; y códigos postales. Cada consulta se geocodifica a un punto y admite hasta 100 caracteres.
- Sugiere localidades desde la API de geocodificación mientras se escribe; se pueden recorrer con las flechas y seleccionar con Enter. La API puede mostrar coincidencias aproximadas; verifica la región y el país antes de seleccionar.
- Geocodifica las ubicaciones en paralelo y solicita sus pronósticos en una sola llamada a Open-Meteo.
- Compara las ubicaciones en una tabla con las métricas en filas y las ubicaciones en columnas; muestra humedad relativa (%), viento (km/h) y precipitación (mm), además de temperatura y estado del cielo.
- Mantiene compactas las consultas: pliega el pronóstico horario al buscar una ubicación y pliega además el diario al comparar varias.
- Permite escoger la localidad correcta cuando la búsqueda devuelve varias coincidencias.
- Muestra temperatura, sensación térmica, humedad, viento, precipitación, nubosidad y otras condiciones actuales.
- Incluye un pronóstico para las próximas 24 horas y un resumen de los próximos 7 días.
- Muestra la hora local de la ubicación y adapta el tema visual a las condiciones meteorológicas.
- Maneja errores de búsqueda, conexión y respuestas de la API; reintenta algunos errores temporales del servicio.
- Mantiene los pronósticos en una caché LRU en memoria durante una hora (hasta 20 consultas) para reducir solicitudes repetidas. La implementación usa JavaScript estándar y no depende de almacenamiento específico de navegador o sistema operativo.
- No requiere una clave de API para usar Open-Meteo.

> **Persistencia:** la aplicación no registra las respuestas en un archivo. La caché es temporal, reside en memoria y se pierde al recargar o cerrar la aplicación.

### Reutilizar la caché temporal

`createTtlCache` en `assets/js/utils/ttlCache.js` ofrece `get`, `set` y `getOrLoad`. La última obtiene el valor desde la caché si sigue vigente; si no, ejecuta el cargador, guarda su resultado y comparte una misma solicitud si hay llamadas simultáneas para la misma clave.

```js
import { createTtlCache } from "./assets/js/utils/ttlCache.js";

const apiCache = createTtlCache({
  ttlMs: 60 * 60 * 1000,
  maxEntries: 20,
});

async function fetchCachedData(url) {
  return apiCache.getOrLoad(url, async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`La API respondió con HTTP ${response.status}.`);
    }
    return response.json();
  });
}
```

La función usa `Map` y `Date.now`, APIs estándar de JavaScript, por lo que no depende de `localStorage` ni de una plataforma concreta. Los datos viven en memoria y no sobreviven al cierre o recarga de la aplicación.

## Requisitos

- Un navegador moderno con soporte para JavaScript y módulos ES.
- Un servidor HTTP estático local. Puedes usar Python, Node.js, PHP, Java o Live Server.
- Node.js 18 o posterior únicamente para ejecutar las pruebas.

## Instalación y ejecución

1. Instala Git desde [git-scm.com](https://git-scm.com/downloads), si aún no lo tienes, y abre PowerShell.
2. Comprueba que Git está disponible:

   ```powershell
   git --version
   ```

3. Ve a la carpeta donde quieras guardar el proyecto. Por ejemplo:

   ```powershell
   cd "$HOME\Documents"
   ```

4. Clona el repositorio y entra en la carpeta creada:

   ```powershell
   git clone https://github.com/camilo1821/aplicacion-clima.git
   cd aplicacion-clima
   ```

5. No hace falta instalar paquetes: el proyecto no tiene dependencias npm.
6. Inicia un servidor local desde la raíz del proyecto con una de estas opciones (elige solo una):

   ```bash
   # Python 3
   py -m http.server 8000
   ```

   Si `py` no está disponible, prueba `python -m http.server 8000`.

   ```bash
   # Node.js (npx descargará http-server si hace falta)
   npx --yes http-server . -p 8000
   ```

   ```bash
   # PHP
   php -S localhost:8000 -t .
   ```

   ```bash
   # Java 18 o posterior (JDK)
   jwebserver -p 8000 -d .
   ```

   También puedes abrir la carpeta en VS Code e iniciar la extensión **Live Server**.

7. Abre [http://localhost:8000](http://localhost:8000) en el navegador.

Estos comandos solo sirven los archivos estáticos; la aplicación continúa escrita en JavaScript. No abras `index.html` directamente como archivo: servirlo por HTTP permite cargar correctamente los módulos JavaScript.

## Guía de uso

1. Escribe una ubicación (por ejemplo, `Madrid`) o hasta cinco ubicaciones separadas por comas (por ejemplo, `Madrid, Bogotá, Tokio`); puedes elegir una sugerencia o continuar escribiendo.
2. Usa las flechas y Enter para elegir una sugerencia, o pulsa **Consultar** para buscar el texto ingresado.
3. Si una búsqueda tiene varias localidades posibles, elige la correcta y vuelve a pulsar **Consultar**.
4. Compara las condiciones actuales en la tabla y revisa la tarjeta de cada ubicación para ver los pronósticos por hora y por día.

Los valores dependen de la respuesta de Open-Meteo y pueden variar con el tiempo. Se necesita conexión a Internet para consultar datos nuevos.

## Ejemplo de resultados

Ejemplo ilustrativo; las cifras cambian según la ubicación y el momento de la consulta:

```text
Condiciones actuales
Madrid, Comunidad de Madrid, España
Temperatura: 18.4 °C
Sensación: 18.1 °C
Humedad: 62 %
Viento: 9 km/h

Próximas 24 horas
Pronóstico por hora con temperatura, precipitación, viento y otras métricas.

Próximos 7 días
Resumen diario con temperaturas máximas y mínimas y datos de precipitación.
```

## Renderizar el pronóstico de 7 días desde código

`getWeather` obtiene de Open-Meteo los datos actuales, horarios y diarios de 7 días. La función `renderSevenDayForecast` de `assets/js/ui/renderWeather.js` presenta los datos diarios disponibles en tarjetas claras y una tabla expandible con métricas detalladas:

```js
import { getWeather } from "./assets/js/api/openMeteo.js";
import { renderSevenDayForecast } from "./assets/js/ui/renderWeather.js";

const weather = await getWeather("Quito");
renderSevenDayForecast(
  document.querySelector("#weather-content"),
  weather,
);
```

Este ejemplo se ejecuta dentro de un módulo JavaScript y requiere un elemento `#weather-content` en la página. Si la geocodificación encuentra varias localidades para el nombre indicado, la llamada puede requerir que se seleccione una, como hace el formulario de la aplicación.

## Pruebas

Con Node.js 18 o posterior instalado, ejecuta desde la raíz:

```bash
npm test
```

Las pruebas usan respuestas simuladas para comprobar el manejo de errores, el procesamiento de datos meteorológicos, la caché y otras utilidades sin depender de llamadas reales a la API.

## Estructura del proyecto

```text
assets/js/
  api/openMeteo.js       Consultas a Open-Meteo y caché en memoria
  api/clima.js           Cliente meteorológico alternativo con validación
  ui/                    Renderizado del pronóstico (incluidos 7 días) y de errores
  utils/                 Caché TTL, formato, hora local y tema meteorológico
  main.js                Interacción del formulario
tests/                   Pruebas automatizadas con node:test
index.html               Página principal
```

## Mejoras futuras

- Añadir un historial persistente de consultas, por ejemplo mediante exportación a JSON o almacenamiento local, con una política clara de privacidad.
- Permitir guardar ciudades favoritas y consultarlas rápidamente.
- Añadir unidades configurables y otros idiomas.
- Incorporar pruebas de interfaz que cubran el flujo completo de selección de localidades.
- Mejorar la accesibilidad y ofrecer opciones adicionales para personalizar la visualización del pronóstico.