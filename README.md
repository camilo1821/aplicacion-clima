# El Clima de la Ciudad

Aplicación web en JavaScript que permite consultar el clima de una ciudad mediante las API de geocodificación y pronóstico de [Open-Meteo](https://open-meteo.com/). Presenta las condiciones actuales, un pronóstico por hora y una previsión para los próximos días.

## Funcionalidades

- Busca ciudades por nombre y valida que la entrada no esté vacía ni supere los 100 caracteres.
- Permite escoger la localidad correcta cuando la búsqueda devuelve varias coincidencias.
- Muestra temperatura, sensación térmica, humedad, viento, precipitación, nubosidad y otras condiciones actuales.
- Incluye un pronóstico para las próximas 24 horas y un resumen de los próximos 7 días.
- Muestra la hora local de la ciudad y adapta el tema visual a las condiciones meteorológicas.
- Maneja errores de búsqueda, conexión y respuestas de la API; reintenta algunos errores temporales del servicio.
- Mantiene en memoria los pronósticos consultados durante 10 minutos para reducir solicitudes repetidas.
- No requiere una clave de API para usar Open-Meteo.

> **Persistencia:** la aplicación no registra las respuestas en un archivo. La caché es temporal, reside en memoria y se pierde al recargar o cerrar la página.

## Requisitos

- Un navegador moderno con soporte para JavaScript y módulos ES.
- Python 3 o una extensión de servidor local (por ejemplo, Live Server de VS Code) para servir la página.
- Node.js 18 o posterior únicamente para ejecutar las pruebas.

## Instalación y ejecución

1. Clona el repositorio o descarga sus archivos.
2. Abre una terminal en la carpeta raíz del proyecto.
3. No hace falta instalar paquetes: el proyecto no tiene dependencias npm.
4. Inicia un servidor local:

   ```bash
   py -m http.server 8000
   ```

   Si `py` no está disponible, prueba `python -m http.server 8000` o utiliza Live Server.

5. Abre [http://localhost:8000](http://localhost:8000) en el navegador.

No abras `index.html` directamente como archivo: servirlo por HTTP permite cargar correctamente los módulos JavaScript.

## Guía de uso

1. Escribe el nombre de una ciudad, por ejemplo, `Madrid`.
2. Pulsa **Consultar**.
3. Si aparecen varias localidades, selecciona la que corresponda y vuelve a pulsar **Consultar**.
4. Revisa las condiciones actuales, la hora local y los pronósticos por hora y por día.

Los valores dependen de la respuesta de Open-Meteo y pueden variar con el tiempo. Se necesita conexión a Internet para consultar datos nuevos.

## Ejemplo de resultados

Ejemplo ilustrativo; las cifras cambian según la ciudad y el momento de la consulta:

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

## Pruebas

Con Node.js 18 o posterior instalado, ejecuta desde la raíz:

```bash
npm test
```

Las pruebas usan respuestas simuladas para comprobar el manejo de errores, el procesamiento de datos meteorológicos, la caché y otras utilidades sin depender de llamadas reales a la API.

## Estructura del proyecto

```text
assets/css/src/
  api/openMeteo.js       Consultas a Open-Meteo y caché en memoria
  ui/                    Renderizado del pronóstico y de errores
  utils/                 Formato, hora local y tema meteorológico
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