---
title: "ADR 063: Importar por código QR o por archivo"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, compartir, qr, android, pwa, windows]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 063: Importar por código QR o por archivo

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android). Completa a [ADR 046](ADR_046_Compartir_Unificado_y_QR_Universal.md).

## Contexto
Cada tipo de información puede mostrarse como código QR desde su «Compartir». El lector existía, pero solo dentro de «Compartir»: el botón «Importar» de cada apartado abría directamente el selector de archivos. El dueño lo señaló: «importar debería poder también leer los QR, no solo leer los archivos que uno tiene en el cel». Además, Archivos se comparte por QR y no tenía «Importar».

## Decisión
1. **«Importar» pregunta por dónde llega**: «Escanear código QR» o «Elegir un archivo». Es una sola hoja, `ImportSheet`, que abre el centro de compartir con `openImport(...)`. La usan Materias, Docentes, Apuntes y, desde ahora, Archivos.
2. **El lector es el que ya había**, y acepta cualquier tipo. Si en Docentes se lee el código de una materia, se importa la materia. No se añade otro lector ni otro formato.
3. **En la app de Windows hay una tercera vía**, la primera de la lista: «Recibir del teléfono por QR». La PC muestra el código y el teléfono lo lee, así que sirve sin cámara.
4. **Lo que el dispositivo no puede hacer no se ofrece, o se explica**:
   - Sin cámara no aparece «Escanear código QR». Si solo queda el archivo, se abre sin preguntar. Saber si hay cámara no la enciende ni pide permiso.
   - Un navegador no abre conexiones a la red wifi: solo recibe lo que cabe entero en el código. Con los demás códigos, `unsupportedQrHint` dice qué hacer en vez de fallar.

## Alternativas descartadas
- **Un botón de QR al lado de «Importar».** En el teléfono la cabecera ya va justa, y serían dos botones para la misma intención.
- **Un lector por tipo que rechace los demás.** Obliga a acertar el apartado antes de leer.

## Consecuencias
- Elegir un archivo cuesta un toque más donde hay cámara.
- La Agenda no tiene «Importar»; una tarea o un examen por QR se lee desde cualquier «Importar» o desde «Compartir».
- No cambian el formato de los códigos, el cifrado, los permisos ni la CSP.

## Verificación
- `npm run test:share` cubre qué códigos atiende cada dispositivo.
- Navegador con cámara simulada: desde Docentes se leyó el código de una materia «(prueba)» y se importó con su clase. Un código que viaja por wifi muestra su explicación.
- Dos copias temporales de la app de Windows: un apunte grande pasó de una a la otra al leer su código.
