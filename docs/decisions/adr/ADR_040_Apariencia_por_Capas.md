---
title: "ADR 040: Apariencia por capas"
date_created: 2026-12-13
date_modified: 2026-12-13
type: permanente
status: propuesto
tags: [programacion, adr, react, compose, ux, ajustes, divulgacion-progresiva]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 040: Apariencia por capas

## Estado
**Propuesto.** Está en las ramas borrador: `borrador/iconos-filtros` en la PWA y
`borrador/compatibilidad-y-cabeceras` en la nativa. Pasa a `main` solo con el visto bueno del dueño.

## Contexto
El 2026-12-13 el dueño dijo que Ajustes → «Apariencia y tema» agobia. Pidió tres cosas:
- ordenarla;
- juntar en una sola opción el menú superior y el inferior;
- poner «Modo» siempre primero.

La auditoría (skill *UI UX Pro Max*) midió la PWA en un teléfono de 375 × 812:

| Medida | Antes | Después |
|---|---|---|
| Alto de la página | unas 2,6 pantallas (≈ 2120 px) | 1050 px, casi una pantalla |
| Dónde estaba «Modo» | a 852 px, debajo de lo que se ve al abrir | primero, a 109 px |
| Bloque del perfil de colores | 573 px, el 70 % de la primera pantalla | una fila de cuatro miniaturas |
| Bloques en la página | 7 | 4: Modo, Perfil, Personalizar y Rendimiento |

Otros problemas que encontró:
- **Dos opciones con el mismo nombre:** «Color» (la paleta) y «Color» (cada menú).
- **Los menús, separados:** el de arriba y el de abajo eran dos filas que llevaban a dos páginas.
- **«Modo Ultra Fluidez» en medio de los colores,** aunque es de rendimiento.
- **Las sub-páginas abrían a media altura:** heredaban el desplazamiento de la página anterior y el
  título quedaba oculto.

Las pautas que se siguieron, como juicio de diseño y no como norma con umbral:
- la ley de Hick: menos opciones a la vista, decisiones más rápidas;
- la divulgación progresiva: lo fino, un toque más adentro;
- mostrar el valor actual en cada fila (la pauta «Active State» de la skill).

## Decisión
La página principal tiene cuatro capas, de lo diario a lo fino:
1. **Modo** (Claro, Oscuro o Auto): siempre el primero.
2. **Perfil de colores** (ADR 039): una fila de cuatro miniaturas. El subtítulo cuenta qué es el perfil
   elegido, o «Personalizado» si se cambió una parte.
3. **Personalizar:** filas que llevan a sub-páginas y muestran el valor actual.
   - **Paleta y apartados:** la paleta (con «Crea tu paleta») y los colores de los apartados.
   - **Papel tapiz:** el dibujo o la foto, la temporada y los ajustes finos. Sigue siendo el sello de
     la agenda; solo baja un toque.
   - **Tarjetas:** el acabado.
   - **Menús:** una sola página con dos títulos. «Menú superior» tiene su color. «Menú inferior» tiene
     la forma, el botón de crear y su color. Cada color se llama «Color del menú superior» o «Color
     del menú inferior».
4. **Modo Ultra Fluidez:** al final, porque no cambia colores.

Además, cada sub-página de Ajustes abre desde arriba.

En la nativa, la estructura es la misma: `SettingsPage.Menus` reemplaza a `TopBar` y `BottomBar`,
y la página de paleta suma los colores de los apartados.

## Consecuencias
- La página principal cabe casi en una pantalla y «Modo» se ve al abrirla.
- Cambiar algo fino (la forma del menú, el tono de los apartados, el acabado de las tarjetas) cuesta
  un toque más. A cambio, cada fila muestra su valor sin entrar.
- Los dos menús se configuran en un solo lugar.

## Alternativas descartadas
- **Plegar los bloques en acordeones dentro de la misma página:** se conservaba el largo al abrirlos
  y mezclaba bloques abiertos con cerrados.
- **Una página «Menús» con pestañas Superior | Inferior:** escondía la mitad. Con dos títulos se ve
  todo bajando un poco.
