---
title: "ADR 010: Tamaño de texto ajustable y botones de diálogo accesibles (M3)"
date_created: 2026-11-16
date_modified: 2026-11-16
type: permanente
status: completado
tags: [programacion, adr, accesibilidad, material-design-3, tailwind, tipografia, ux]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 010: Tamaño de texto ajustable y botones de diálogo accesibles (M3)

## Estado
Aprobado e implementado (después de v1.7.10.81).

---

## Contexto

Algunos usuarios tienen problemas de motricidad o de vista:
- les cuesta acertar en los botones de los diálogos, que median unos 30 px en el teléfono;
- les cuesta acertar en las opciones del menú ⋮, de unos 32 px;
- no alcanzan a leer los textos pequeños, de 9 a 11 px.

Material Design 3 pide un área táctil mínima de **48 dp**. Android permite agrandar la letra, pero
la WebView de Capacitor no sigue esa preferencia por defecto. Además, la app usaba unos 210 tamaños
fijos como `text-[11px]`, que no escalarían con ninguna preferencia.

## Decisión

### 1. Botones de diálogo y menús
Se resuelve en **un solo componente compartido** (`ModalActions`) mediante variantes arbitrarias
`[&>button]:…`, así que no hubo que tocar los ~34 diálogos.

- **Alto:** 48 px en el teléfono y 40 px en escritorio, el alto de un botón M3. La etiqueta pasa a 14 px (*label-large*).
- **Contorno:** los botones de texto ("Cancelar") llevan un contorno fino, como el botón *outlined*
  de M3, para que se vea su área.
- **Agrupación en el teléfono:** los botones se reparten el ancho de dos en dos. Si hay tres, la
  acción principal (la última) baja a una fila completa, junto al pulgar.
- **Agrupación en escritorio:** alineados a la derecha, con la acción principal al final, como en M3.
- **Otros elementos:**
  - la X de cerrar mide 44 px en el teléfono;
  - las opciones del menú ⋮ miden 48 px, con texto de 14 px;
  - los botones del encabezado de los formularios miden 40 px.

### 2. Tamaño del texto (Ajustes → General)
Hay cuatro opciones:

| Opción | Escala |
|---|---|
| Pequeño | 0,9 |
| Normal | 1 |
| Grande | 1,15 |
| Muy grande | 1,3 |

- **Una variable CSS `--text-scale`** en `:root` multiplica todos los tamaños de `@theme`:
  `--text-xs…4xl` y los tamaños finos `--text-8px…15px`.
- **Los ~210 `text-[Npx]` pasaron a tokens** (`text-11px`, etc.) que escalan. Los de 9,5 y
  10,5 px se redondearon hacia arriba.
- **Solo crece el texto,** no márgenes ni alturas, igual que el "tamaño de fuente" de Android. Así
  la maquetación no se rompe como con un zoom.
- **Se aplica antes de pintar:** un script en `index.html` lo lee y `applyTextScale` lo mantiene
  actualizado, así que no hay parpadeo al abrir la app.
- **El atributo `data-text-scale`** activa la variante `text-large:` para reacomodar lo que no cabe
  en fila. Por ejemplo, las cifras de Materias ponen el ícono arriba.
- **Títulos sin cortes:** los títulos que se cortaban pasan a dos líneas (`line-clamp-2`) en lugar
  de `truncate`: filas de Ajustes y títulos de apuntes.

## Alternativas descartadas

- **`zoom` o escalar el `font-size` de `html`:** agranda también márgenes y alturas, y las media
  queries no se adaptan, así que en teléfonos estrechos aparece desplazamiento horizontal.
- **Cambiar cada diálogo a mano:** son 34 sitios y sería fácil olvidar los futuros.
- **Seguir automáticamente la letra del sistema de Android:** requiere puente nativo (`textZoom`).
  Queda como posible opción "Automático".

## Consecuencias

- ✅ Los botones de los diálogos cumplen el área táctil de M3 sin tocar cada pantalla.
- ✅ Una sola preferencia agranda el texto de toda la app, en Android, Windows y web.
- ⚠️ Lo nuevo debe usar los tokens (`text-xs`, `text-11px`…), nunca `text-[Npx]`: un tamaño fijo
  no escalaría.
- ⚠️ Con "Muy grande", las pantallas nuevas deben revisarse por si algo se corta. Para eso existen
  `text-large:` y `line-clamp-2`.

Relacionado: [[ADR_005_Atomic_Design_Tokens_y_Diseno_Visual]], [[Atomic_Design_Tokens_y_Densidad_UI]].
