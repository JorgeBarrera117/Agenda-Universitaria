---
title: "ADR 055: Decoración de temporada en un solo lienzo y modo ligero automático en computadoras"
date_created: 2026-12-22
date_modified: 2026-12-22
type: permanente
status: aceptado
tags: [programacion, adr, rendimiento, canvas, compositor, electron, windows, pwa]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 055: Decoración de temporada en un solo lienzo y modo ligero automático en computadoras

## Estado
**Aceptado (2026-12-22)**. Publicado en la 1.7.11.35 y ampliado en la 1.7.11.36. Cambia cómo se dibuja la decoración de temporada; su diseño y sus fechas siguen igual.

## Contexto
El dueño notó lenta la app de Windows en equipos modestos y también en el suyo (Ryzen 5 5600G, 16 GB). Se midió la 1.7.11.34 empaquetada, con 82 apuntes de prueba y la agenda vacía (los 300 eventos previstos no llegaron a crearse; ver la ampliación), maximizada en 1920 × 1009:
- Con la app quieta, la nieve gastaba entre el 32 % y el 109 % de un núcleo. Sin nieve, alrededor del 1 %.
- Cambiar 72 veces de apartado no acumulaba memoria, escribir en un apunte largo respondía bien y el acabado Cristal no era la causa.

Cada copo era un elemento con `will-change: transform`: 30 capas detrás de las tarjetas, que obligan al navegador a separar también lo que va encima y a recomponer toda la ventana 60 veces por segundo.

Además, el Modo Ultra Fluidez solo se activaba solo con 2 GB o menos: un límite pensado para teléfonos.

## Decisión
1. **Un solo lienzo** (`SeasonCanvas.tsx`) para la nieve y los fuegos de Año Nuevo, a 20 dibujos por segundo. El gasto crece con esa cifra, porque cada dibujo recompone la ventana.
2. **El dibujo depende solo del tiempo** (`seasonScenes.ts`, sin React): pausar es dejar de sumar tiempo, y al seguir nada salta.
3. **Se pausa** sin foco, escondida o con un diálogo o una pantalla completa encima (`[aria-modal="true"]`, `data-covers-app`). **Se quita** con un apunte o un formulario a pantalla completa.
4. **Temporizador y luego un cuadro**, no `requestAnimationFrame` continuo, que mantendría despierta la ventana.
5. **Modo ligero automático en computadoras** (`isModestHardware`): 4 GB o menos, 2 hilos, o 4 hilos con 8 GB o menos. En teléfonos la regla no cambia. Se avisa una vez, con un botón que lleva al ajuste, y lo que elija el estudiante manda.

## Resultado
| App quieta (núcleo del procesador: interfaz + gráficos) | Antes | Después |
|---|---|---|
| Nieve | 93 % | 8 % |
| Año Nuevo | 62 % | 8 % |
| Con un apunte abierto | 48 % | menos del 1 % |
| Sin foco | 36–91 % | 0–2 % |

## Alternativas descartadas
- **Menos copos con el mismo método:** con 12 seguía en un 28 %.
- **Quitar la decoración en computadora:** la decoración es parte de la identidad de la app y ya no pesa.
- **Reescribir la app de Windows como nativa:** no hacía falta para esto; el coste era del dibujo, no de la tecnología.
- **Activar el modo ligero midiendo la fluidez en marcha:** cambiaría el aspecto de golpe por una lentitud pasajera de otro programa.

## Consecuencias
- Un adorno nuevo se escribe como escena en `seasonScenes.ts`, no con elementos animados por CSS.
- Una pantalla completa nueva que no sea un diálogo debe llevar `data-covers-app`.
- Para medir: `getImageData` pasa el lienzo a memoria y sube el gasto; hay que medir antes de leerlo.

## Ampliación (2026-12-22): cambiar de pantalla al instante
Publicado en la 1.7.11.36.

El dueño siguió notando lento moverse por la barra y recordó que antes iba bien aun con la nieve. La nieve es del 16 de noviembre; las transiciones entre pantallas (View Transitions), del 16 de diciembre (1.7.11.29). Se midió con 300 actividades, 13 materias, 22 docentes y 82 apuntes. Había dos causas:
- **Las transiciones.** El navegador captura la pantalla antes de cambiarla, y eso crece con el contenido. Mientras se anima enseña esas capturas, que **no reciben clics**: el segundo clic en la barra se perdía.
- **La Agenda dibujaba todas sus tarjetas**, también las que no se ven: unos 14 000 elementos. Era la única lista larga sin `content-auto`.

**Decisión.**
1. Se quitan las View Transitions, tanto entre apartados como la apertura circular (con el visto bueno del dueño). Se borran `navTransition.ts` y `useNavState.ts`. Cada pantalla conserva su entrada corta por CSS: 160 ms los apartados, 80 ms con Ultra Fluidez, y la barra de arriba baja de 340 a 220 ms.
2. Las tarjetas de la Agenda usan `content-auto`.

| Con la agenda llena | 1.7.11.35 | Después |
|---|---|---|
| Aparece el apartado (Ryzen 5 5600G) | 52–279 ms | 17–21 ms |
| Peor cuadro al entrar a la Agenda | 217 ms | 17 ms |
| Aparece el apartado (procesador 4 veces más lento, simulado) | 219–1431 ms | 85–104 ms |
| Abrir Ajustes (mismo equipo simulado) | 210 ms, con la apertura circular | 45 ms |

Descartado: acortar las transiciones (seguirían capturando y perdiendo clics) y dejar la circular solo en equipos potentes (dos comportamientos que mantener por un adorno).

**Consecuencias.** No volver a usar View Transitions para cambiar de pantalla. Una lista que pueda crecer lleva `content-auto` en sus tarjetas. Para medir, comprobar antes cuántos datos de prueba hay de verdad.
