---
title: "ADR 064: Fichas que se leen de un vistazo"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, ui, legibilidad, android, pwa, windows]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 064: Fichas que se leen de un vistazo

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android). Continúa [ADR 062](ADR_062_Tarjetas_Buscadores_y_Filtros_Alineados.md), que alineó las tarjetas de las listas.

## Contexto
El dueño pidió pulir «la legibilidad y las guías visuales, los íconos, la disposición de elementos» en la vista previa de cada tipo de información: clase, evento, materia, docente, archivo y apunte. Al revisarlas:

- En Android, los datos eran líneas grises con un ícono de 16 dp y sin rótulo. «Lab 3» no decía si era el aula o el edificio, y lo largo se cortaba a medias.
- En la web, los rótulos iban en mayúsculas de 12 px y los títulos de sección, también. La insignia de la materia medía 32 px y los demás círculos 40, así que el texto no formaba una columna.
- Lo importante y lo accesorio ocupaban lo mismo: «Añadida el…» tenía una fila igual a la de la hora.
- En la web, la próxima clase y el aula iban en píldoras pequeñas, mezcladas con el código y los créditos.

## Decisión
1. **Una sola pieza para cada dato**, `DetailRow`, en `DetailKit.tsx` (web) y `ui/DetailKit.kt` (Android). De izquierda a derecha: un hueco de 40 px para el ícono, la insignia, la foto o la casilla; el rótulo pequeño; el valor en 16–17 px, seminegrita y completo. Al final, la flecha si lleva a otro sitio, o un botón.
2. **El hueco del ícono mide siempre lo mismo**, así los textos de toda la ficha quedan en una columna.
3. **Rótulos y títulos en minúscula**: se reconocen antes que en mayúsculas pequeñas. El título de cada sección lleva su ícono y, a la derecha, la cuenta («3», «1 de 3»).
4. **Lo que tiene nombre propio va al revés** (una materia, un pendiente, un apunte): primero el nombre y debajo su `detail`.
5. **Lo más buscado, arriba y en el color de la materia**: la hora en la hoja de clase; la próxima clase en la ficha de la materia.
6. **Lo accesorio baja a una nota al pie** (`DetailFootnote`): «Añadida el…».
7. **Copiar está a la vista** en teléfono, correo y dirección. En Android solo existía con la pulsación larga, que se conserva en los datos de contacto.
8. Los avisos van uno por línea. El rojo se reserva para lo vencido y para las notificaciones apagadas.

## Alternativas descartadas
- **Dos columnas de rótulo y valor.** En el teléfono, los valores largos se parten en líneas muy cortas.
- **Quitar los íconos y dejar solo texto.** El ícono es lo que permite saltar directo al aula o al correo sin leer los rótulos.

## Consecuencias
- Un dato nuevo en una ficha se añade con `DetailRow`; no se dibujan filas propias.
- `leading` se dibuja a 40 px (`SubjectBadge` `lg`, `ProfessorAvatar` `row`).
- Las filas ocupan un poco más de alto. A cambio, no se corta ningún valor.
