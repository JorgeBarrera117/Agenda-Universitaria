---
title: "ADR 065: Mi perfil y los adornos de la foto"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, ui, perfil, android, pwa, windows]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 065: Mi perfil y los adornos de la foto

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android).

## Contexto
El dueño pidió pulir «Mi perfil», ver mejor los adornos de la foto, añadir más y tener «íconos de cada anime famoso». También, seguir puliendo las fichas. Al revisarlo:

- Android tenía 25 adornos en una lista larga de casillas pequeñas: el dibujo suelto no decía cómo quedaría en la foto. La web no tenía selector, solo el acebo y el gorro de temporada.
- Los dibujos eran funciones de Kotlin: llevarlos a la web obligaba a repetirlos a mano.
- La vista previa mezclaba dos cosas: la foto grande y el saludo de la barra, que en realidad se ve pequeño.
- En las fichas, una nota larga ocupaba toda la pantalla y sus enlaces no se podían tocar.

## Decisión
1. **Los adornos son datos, no código.** `src/shared/avatar/accessories.ts` guarda cada dibujo como trazos en un lienzo de 32 × 32, con su tamaño y su sitio sobre una foto de 36 × 36. Android los genera de ahí con `tools/sync-avatar.mjs` (`AvatarAccessoryData.kt`, que no se edita a mano).
2. **63 adornos en ocho temas**: Clásicos, Ninjas y samuráis, Piratas y aventura, Magia, Espíritus, Poder y batalla, Vida escolar y Gestos de manga.
3. **Dibujos propios.** Recuerdan objetos y gestos típicos de cada género, sin logos, símbolos, nombres ni personajes de ninguna serie: esos tienen dueño, y la app se publica.
4. **Dos sitios que se combinan**: uno encima de la foto (`avatarAccessory`) y otro detrás (`avatarBackdrop`: alas, aura, llamas…). Se guardan aparte, viajan en la copia de seguridad y cada uno se valida contra su lista. Los identificadores anteriores se conservan.
5. **Cada opción se ve puesta en la foto del estudiante.** Los de encima se muestran por temas, para no enseñar cincuenta a la vez. «Sorpréndeme» elige una pareja al azar.
6. **La vista previa separa lo grande de lo real**: arriba, la foto en grande; debajo, una muestra de la barra a su tamaño.
7. **En la barra, la foto se encoge un poco si lleva adorno**, para que las orejas o las alas no se corten ni tapen la hora del teléfono.
8. **Fichas**: `DetailText` enseña ocho líneas y «Ver todo», y convierte en enlaces las direcciones `http` y `https` (`splitLinks`). La fecha y la hora van en una sola fila.

## Alternativas descartadas
- **Usar los emblemas de series conocidas.** Son marcas y obras con dueño; publicarlos expone al autor y a la app.
- **Imágenes PNG.** Pesan más, se ven borrosas al agrandarlas y habría que guardar varias medidas.
- **Una sola lista con todos.** Con 63 casillas hay que desplazarse mucho para comparar.

## Consecuencias
- Un adorno nuevo se añade en `accessories.ts` y se ejecuta `node tools/sync-avatar.mjs "<repositorio web>"` en la nativa.
- Quien use `AvatarWithAccessories` debe dejar aire alrededor: los adornos sobresalen de la foto.
- La versión publicada de Android (2.0.3) no conoce `avatarBackdrop` ni los adornos nuevos: al restaurar en ella una copia hecha con esta, vuelve al adorno automático.
