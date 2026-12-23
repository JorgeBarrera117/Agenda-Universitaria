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
**Aceptado (2026-12-22)**. Publicado en la 1.7.11.35. Cambia cómo se dibuja la decoración de temporada; su diseño y sus fechas siguen igual.

## Contexto
El dueño notó lenta la app de Windows en equipos modestos y también en el suyo (Ryzen 5 5600G, 16 GB). Se midió la 1.7.11.34 empaquetada, con 300 eventos y 82 apuntes de prueba, maximizada en 1920 × 1009:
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

## Ampliación (2026-12-22): cambiar de apartado al instante
**Sin publicar**, en `borrador/cambio-de-apartado`.

El dueño siguió notando lento moverse por la barra (Horario, Agenda, Materias, Biblioteca, Estudio). La cantidad de contenido no era la causa: con 300 eventos y 80 apuntes no había tareas largas en su clase de equipo. Era la transición entre apartados (View Transitions):
- El navegador captura la pantalla antes de cambiarla: el apartado tardaba en aparecer.
- Mientras se anima, enseña esas capturas, que **no reciben clics**. Un segundo clic en la barra antes de que terminara se perdía.

**Decisión.** Los apartados cambian al instante, sin View Transitions, con una sola entrada corta (160 ms; 80 ms con Ultra Fluidez). La apertura circular de las pantallas (Ajustes, fichas) se queda; pulsar otra cosa a mitad la termina y entrega ese clic a lo que hay debajo. Un doble clic en el mismo sitio no se entrega, para no activar la pantalla que se está abriendo.

| | 1.7.11.35 | Después |
|---|---|---|
| Aparece el apartado (equipo normal) | 39–53 ms | 17 ms |
| Acaba la animación | unos 260 ms | 167 ms |
| Aparece el apartado (procesador 4 veces más lento, simulado) | 139–202 ms | 34–49 ms |
| Obedece un segundo clic a los 60, 120 y 220 ms | 0 de 15 | 15 de 15 |

Descartado: acortar la transición sin quitarla; seguiría perdiendo clics.
