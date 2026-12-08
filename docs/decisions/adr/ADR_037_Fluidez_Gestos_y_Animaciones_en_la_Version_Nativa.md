---
title: "ADR 037: Fluidez, gestos y animaciones en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, rendimiento, animacion, gestos, pager]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 037: Fluidez, gestos y animaciones en la versión nativa

## Estado
**Aceptado.** Afecta al proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versiones 0.5.47-borrador
y 0.5.48-borrador). La app que se publica no cambia.

## Contexto
El 2026-12-07 el dueño pidió:
- que la app no se sienta cada vez más lenta;
- pasar entre Horario, Agenda, Materias, Biblioteca y Estudio deslizando el dedo, de ida y vuelta;
- animaciones en cada acción;
- una sección de papel tapiz donde cada opción se distinga del fondo, y que elegir una foto funcione.

Lo que se midió en su Xiaomi (pantalla de 120 Hz, `dumpsys gfxinfo`, recorriendo las cinco pestañas):
- con la compilación de prueba (`debug`), el 32 % de los fotogramas iba lento y los peores tardaban
  200 ms;
- las sombras de las tarjetas casi no influían: con Ultra Fluidez el resultado era parecido.

## Decisión
1. **En el teléfono se instala la compilación optimizada (`release`).**
   - Va firmada con la misma llave de prueba, así se instala encima sin perder datos.
   - Sin depuración, Compose corre mucho más rápido: los fotogramas lentos bajaron al 13 % y los
     peores a 53 ms.
   - R8 se probó: bajaba al 12 % con un APK de la mitad de tamaño, pero puede romper la lectura de los
     datos guardados como JSON. Se deja apagado hasta tener pruebas que lo cubran.
2. **Las cinco pestañas van en un `HorizontalPager`.**
   - Al deslizar, el pager cambia la pestaña. Al tocar la barra de abajo o seguir un enlace, la
     pestaña mueve el pager.
   - De lejos (Horario → Estudio) salta a la pestaña vecina y anima solo el último paso. Así no se
     dibujan las de en medio.
   - Mientras se desliza, la barra marca la pestaña a la que va el dedo.
   - En una ficha, un formulario o el editor (`fullScreen`) el gesto queda para esa pantalla.
3. **Un solo movimiento para toda la app** (`ui/Motion.kt`):
   - `pageTransition(depth)`: la pantalla nueva entra deslizándose desde el lado hacia el que se
     avanza y la anterior se aparta un poco. Cada pantalla dice qué tan adentro está (lista 0, ficha 1,
     formulario 2). Se usa en:
     - Agenda, Materias, Biblioteca y Ajustes;
     - el cambio de día del Horario;
     - al abrir Ajustes y la Sala Local.
   - `pressScale`: los botones se hunden al tocarlos y vuelven con un pequeño rebote. Las tarjetas ya
     lo hacían.
   - `animateItem` en las listas de la Agenda, las materias y los docentes: lo que se marca hecho,
     se agrega o se borra entra o sale y lo demás se acomoda.
   - Con Ultra Fluidez solo hay fundidos cortos y nada se hunde.
4. **La Agenda abre con «Hoy»** (0.5.47):
   - arriba, las clases del horario y los eventos de hoy, sin tener que tocar el día;
   - debajo, lo vencido y «Lo que viene».
   Al elegir otro día se ve ese día, y Atrás vuelve a hoy.
5. **Papel tapiz rediseñado:**
   - cada grupo va en su tarjeta, con «Mi foto y liso» primero;
   - cada muestra tiene fondo propio y el dibujo al 90 %, sin la intensidad elegida para la app;
   - la elegida lleva un borde de 3 dp, la marca y el nombre en el color principal.
6. **Foto del papel tapiz corregida.** El efecto que recibía la foto vaciaba la imagen elegida antes de
   terminar. Eso lo reiniciaba y cancelaba el guardado a medias. Ahora el trabajo va en el ámbito de la
   pantalla.
7. **Logo:** la nativa usa los mismos íconos adaptativos que la app actual.

## Consecuencias
- La app se siente más fluida y tiene gestos y movimiento parecidos a los de una app de sistema.
- En la `release` no funciona `run-as`. Para revisar la base hay que instalar un momento la `debug`
  (misma llave y mismo `versionCode`) y volver a la `release` después.
- El pager guarda el estado de cada pestaña mientras está a la vista. Al volver a una pestaña lejana,
  se arma de nuevo, como antes.
- Las listas internas que se desplazan a los lados (filtros, calendario) siguen funcionando: el pager
  solo recibe el gesto cuando ellas llegan a su borde.

## Alternativas descartadas
- **Seguir con la compilación de prueba en el teléfono:** es la que se sentía lenta.
- **Activar R8 ya:** poca mejora frente al riesgo con los datos.
- **Animar el paso por todas las pestañas al tocar una lejana:** dibuja tres pestañas de golpe y da
  tirones.
- **Quitar las sombras para ganar fluidez:** casi no cambiaba la medición.
