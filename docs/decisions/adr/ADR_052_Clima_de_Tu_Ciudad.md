---
title: "ADR 052: El clima de tu ciudad y el aviso de paraguas (nativa)"
date_created: 2026-12-21
date_modified: 2026-12-22
type: permanente
status: aceptado
tags: [programacion, adr, clima, ubicacion, avisos, android, nativa, privacidad]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 052: El clima de tu ciudad y el aviso de paraguas (nativa)

## Estado
**Aceptado (2026-12-21)**. Publicado en la nativa 2.0.1 y 2.0.2 (widget). En la web y Windows desde el 2026-12-22 (rama `borrador/clima-voz-actualizaciones-pwa`, sin publicar): ver la sección 6.

## Contexto
- El dueño quiere que la agenda avise del clima, y preguntó cómo hacer para que **cada estudiante vea el clima de donde está**.
- La app es *offline-first* y no tiene servidor propio ni cuentas. Tampoco usa Google Play Services, así que no hay `FusedLocationProviderClient`.
- La ubicación es un dato sensible. Hay estudiantes que no querrán darla.

## Decisión

### 1. De dónde sale el pronóstico
- **Open-Meteo** (`api.open-meteo.com/v1/forecast` y `geocoding-api.open-meteo.com/v1/search`): gratis para uso no comercial, sin cuenta ni clave, con un límite holgado (unas 10 000 llamadas al día por dirección IP). Se cita «Open-Meteo.com» en la página del clima, como pide su licencia (CC BY 4.0).
- Se pide el tiempo actual, por horas (temperatura, probabilidad de lluvia, código) y por día (máxima, mínima, probabilidad, código) para 7 días, con `timezone=auto`.
- Si algún día la app pasa a ser comercial, habría que cambiar de plan o de servicio: la lectura (`parseOpenMeteoForecast`) está aislada en el código común para eso.

### 2. Dónde está el estudiante
Dos caminos, y él elige en la página del clima (que se abre desde el Horario o desde Ajustes → Clima):
- **«Usar mi ubicación»**: permiso `ACCESS_COARSE_LOCATION` (solo la **aproximada**; la app nunca pide la exacta). Se toma la última ubicación conocida si tiene menos de 30 minutos; si no, una nueva con `LocationManager` (fused en Android 12+, luego red y GPS), con 20 segundos como máximo. El nombre de la ciudad lo pone el `Geocoder` del teléfono, si sabe.
- **Escribir la ciudad**: el buscador de Open-Meteo devuelve las coincidencias («Medellín, Antioquia, Colombia») y el estudiante toca la suya. No hace falta ningún permiso.
- En ambos casos solo se manda al servicio la latitud y longitud **redondeadas a 2 decimales** (cerca de 1 km). La agenda, las clases y los datos del estudiante nunca salen del teléfono.

### 3. Sin conexión
- El último pronóstico se guarda en las preferencias `clima` de este teléfono, junto con el lugar elegido. **No** va en la base ni en las copias de seguridad: la ubicación es de este teléfono.
- Con la app en pantalla se renueva al volver a ella y cada 30 minutos (Open-Meteo actualiza el tiempo actual cada 15), y en segundo plano con un trabajo de WorkManager (`WeatherWorker`) cada 6 horas cuando hay conexión. Un pronóstico de más de 2 días no se usa para avisar.

### 4. Dónde se ve
- En el **hueco de la cabecera del Horario**, la primera pantalla de la app, la que todos ven al abrirla (decisión del dueño, 2026-12-21, que lo movió desde la cabecera de la Agenda): «26° · Nublado» o, si la lluvia del día llega al 50 %, «26° · lluvia 80 %». Apagado dice «Ver el clima»; sin lugar elegido, «Elige tu ciudad». Para dejarle el hueco, Semana | Día pasa a la fila de botones junto a «Compartir», en el lugar del chip del semestre, y el semestre va en la línea de ayuda.
- En la **cápsula del día** del Horario («Hoy, lunes»): el pronóstico del día elegido, «26°/34°» y el paraguas con el porcentaje si llega al 30 %. Cambia al tocar otro día; si ese día no tiene pronóstico, no muestra nada. Arriba va el clima de ahora y aquí el del día: no se repite el mismo dato.
- **Tocar esa pieza** (o la cápsula) abre la página «Clima» (pedido del dueño: «información completa» y accesible): el tiempo de ahora con la hora más calurosa y la franja de lluvia del día, las **próximas 24 horas** (temperatura y probabilidad de lluvia, en una fila que se desliza), el clima a la hora de **cada clase de hoy** con el aviso de paraguas, y los próximos días. Cada hora y cada clase tienen su descripción para TalkBack.
- En la tarjeta del **día elegido**: el pronóstico de ese día.
- Esa misma página tiene debajo la configuración: «Dónde» (usar la ubicación o buscar la ciudad), el aviso de paraguas y el interruptor para apagar el clima. **Ajustes → Clima** abre la misma página. Así la ubicación se cambia desde donde se ve el clima.
- **Widget «Clima»** en la pantalla de inicio (pedido del dueño, 2026-12-21; 2.0.2), «Papel y tinta» como los demás: el lugar y la hora de la última descarga; el tiempo de **esta hora** en grande con las temperaturas de hoy; la línea del paraguas («Lleva paraguas: lluvia de 15:00 a 18:00» en el contenedor secundario, o «Sin lluvia prevista el resto del día»), y las **próximas 5 horas** (4 si es angosto; se ocultan si mide menos de 165 dp de alto). Tocarlo abre la página del clima en el Horario. Sin clima activo o sin lugar, dice qué hacer y abre lo mismo.
  - Lee el pronóstico guardado: se dibuja sin red. Si la app lleva rato cerrada, toma la hora en curso del pronóstico (`WeatherForecast.glance`) en vez del «ahora» viejo.
  - El sistema lo redibuja cada 30 minutos (`updatePeriodMillis`); si lo guardado tiene más de 3 horas, pide uno nuevo con `WorkManager` cuando haya conexión. Cada pronóstico nuevo, y cada cambio de tema, lo redibuja.
  - Íconos: los mismos de Lucide, como vectores de Android (`ic_weather_*`). Descripción para TalkBack en el widget y en cada hora.
- Ningún texto queda suelto sobre el papel tapiz: el crédito de Open-Meteo va dentro de su tarjeta.
- Íconos de Lucide (`cloud`, `cloudSun`, `cloudRain`, `cloudDrizzle`, `cloudLightning`, `cloudSnow`, `cloudFog`, `umbrella`, `locateFixed`). Sin emojis.

### 5. El aviso de paraguas
- `planReminders(data, settings, now, weather, adviseRain)` recibe el pronóstico. El **resumen del día** añade «Clima: Lluvia, de 14° a 22°, lo más caluroso hacia las 14:00. Lluvia probable de 13:00 a 17:00.» (o «todo el día») y, si va a llover en una clase, «Puede llover hacia las 14:00, cuando tienes Cálculo: lleva paraguas.».
- «Va a llover» = probabilidad de al menos 50 % (o código de lluvia con al menos 30 %) en alguna hora desde **una hora antes** de una clase **presencial** hasta su final: el camino de ida y la clase. Las clases virtuales no cuentan.
- Si el estudiante no tiene activo el resumen del día, el aviso «Hoy lleva paraguas» llega solo, a la misma hora del resumen. Se puede apagar en la página del clima.
- Cada pronóstico nuevo rehace los avisos programados. La campana de avisos usa el mismo plan, así que muestra lo mismo que llegará.

### 6. En la web y en Windows (2026-12-22)
- Módulo `src/features/weather`, con las mismas reglas, textos y umbrales que la nativa (`npm run test:clima`). Open-Meteo admite llamadas directas del navegador, así que la CSP no cambia.
- Se ve en los mismos sitios: hueco de la cabecera, cápsula del día, columnas de la semana, página «Clima» y Ajustes → Clima. Con los acabados que no son Suave, el clima va junto al título.
- Se guarda en `localStorage` (`clima.*`), fuera de la base y de las copias, por la misma razón que en la nativa: la ubicación es de cada equipo.
- Se renueva cada 30 minutos con la agenda a la vista y cada 6 horas con la ventana de Windows en la bandeja.
- Resumen del día en Windows: los días con pronóstico llevan un aviso con su fecha, que reemplaza al semanal de ese día (mismo id, así no suenan los dos).
- **En lugar del widget**, Windows muestra el clima en el ícono de la bandeja, al pasar el ratón y en su menú (canal `set-tray-weather`: un texto corto, sin saltos de línea). La web no tiene equivalente.

## Alternativas consideradas
- **OpenWeatherMap u otros con clave**: piden cuenta y una clave que quedaría dentro del APK. Descartado.
- **Ubicación exacta (GPS)**: no aporta nada al clima y es más invasiva. Descartado.
- **Guardar el clima en la base y en las copias**: llevaría la ubicación a otros teléfonos al restaurar. Descartado.

## Consecuencias
- (+) Cada estudiante ve el clima de donde está, sin cuenta y sin dar la ubicación si no quiere.
- (+) Funciona sin conexión con lo último guardado.
- (−) Depende de un servicio externo gratuito: si Open-Meteo cambia sus condiciones, habrá que cambiar de servicio.
- (−) El pronóstico usa la hora del lugar; si el teléfono está en otra zona horaria que la ciudad elegida, las horas del paraguas se corren. Se acepta: casi siempre coinciden.
- Pruebas: `WeatherTest` (lectura de Open-Meteo, ciudades, paraguas solo en clases presenciales y el resumen del día).
