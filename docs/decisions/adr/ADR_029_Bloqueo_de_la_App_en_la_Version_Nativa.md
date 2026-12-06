---
title: "ADR 029: Bloqueo de la app con PIN y huella en la versión nativa"
date_created: 2026-12-06
date_modified: 2026-12-06
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, seguridad, pbkdf2, biometria]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 029: Bloqueo de la app con PIN y huella en la versión nativa

## Estado
**Aceptado** como paso A17 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta solo
al proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.17-borrador). La app que se
publica no cambia.

## Contexto
- La web ya tiene un bloqueo (`appLockService.ts`, `AppLockScreen.tsx`, `SecuritySettings.tsx`):
  - PIN de 4 a 6 números;
  - código de recuperación;
  - espera tras 5 fallos;
  - huella o bloqueo del teléfono en Android;
  - «Volver a pedir el PIN» tras 0, 1, 5 o 15 minutos fuera.
- Es una **pantalla de privacidad, no un cifrado**: los datos siguen legibles en el almacenamiento de
  la app. La nativa debe dar lo mismo, sin prometer más.
- La nativa llega a Android 7 (minSdk 24). Java solo trae `PBKDF2WithHmacSHA256` desde Android 8.
- En Android, girar la pantalla recrea la actividad. Con «Siempre», un bloqueo ingenuo volvería a
  pedir el PIN al girar.

## Decisión
1. **La lógica es común** (`features/security/AppLock.kt`). Usa el mismo formato y las mismas reglas
   que la web:
   - PBKDF2-HMAC-SHA-256, 150 000 iteraciones, sal aleatoria de 16 bytes, resultado en Base64;
   - comparación en tiempo constante;
   - código de recuperación `XXXX-XXXX-XXXX` sin letras que se confundan;
   - 5 fallos dan 30 s de espera, más 30 s por cada tanda nueva.

   La plataforma solo aporta guardar y leer, PBKDF2 y bytes aleatorios (`LockPlatform`).
2. **Se guarda aparte**, en unas preferencias propias (`bloqueo`), no en la base ni en `appSettings`.
   Así no viaja en las copias ni a otro teléfono, como el `localStorage` aparte de la web. La app
   tiene `allowBackup="false"`, así que tampoco va a la copia de Google.
3. **PBKDF2 escrito a mano con `Mac("HmacSHA256")`**: un solo bloque de 32 bytes, que es lo mismo que
   hace `crypto.subtle.deriveBits`. Funciona igual en Android 7 y 8+. El cálculo corre fuera del hilo
   de la pantalla (`Dispatchers.Default`).
4. **La huella usa `androidx.biometric` 1.1.0**, la misma librería y la misma configuración que la app
   actual (`BIOMETRIC_WEAK | DEVICE_CREDENTIAL`: huella, rostro o el PIN del teléfono). Por eso
   `MainActivity` pasa a ser `FragmentActivity`, que es una `ComponentActivity`.
5. **Un bloqueo por proceso** (`LockHolder`):
   - la actividad avisa en `onStop`/`onStart`;
   - `onStop` no cuenta si `isChangingConfigurations` (girar la pantalla);
   - mientras está abierto el diálogo de la huella, salir no cuenta, como en la web.
6. **La pantalla de bloqueo es una ventana (`Dialog`) a pantalla completa**:
   - queda encima de cualquier otro diálogo abierto;
   - Atrás ni un toque fuera la cierran;
   - llega bajo las barras del sistema con `decorFitsSystemWindows = false`, mediante una función
     `expect`/`actual`, porque esa opción solo existe en Android;
   - la ventana de permisos y el recordatorio de copia esperan a que se desbloquee.

## Consecuencias
- **A favor:**
  - el mismo comportamiento que la app actual, probado en el emulador: activar, «Siempre» y 1 minuto,
    PIN incorrecto, espera de 30 s, recuperación con el código y PIN nuevo, y desactivar;
  - girar la pantalla no bloquea.
- **En contra:**
  - no cifra nada: quien tenga acceso de depuración o *root* puede leer los datos;
  - la miniatura de «recientes» sigue mostrando la app, como en la web;
  - quien olvide el PIN y el código solo puede borrar los datos de la app.
- **Pendiente:** Windows (fase D) necesitará su propia `LockPlatform`, sin huella.

## Alternativas descartadas
- **Cifrar la base (SQLCipher) con una llave del Keystore.** Protegería de verdad, pero cambia la base
  de Room, añade una librería nativa pesada y la web no lo tiene. Se puede estudiar aparte.
- **`EncryptedSharedPreferences`.** Está obsoleta, y guardar una derivación lenta con sal ya basta para
  no exponer el PIN.
- **`FLAG_SECURE`** para ocultar la miniatura. También impide las capturas de pantalla, que los
  estudiantes usan para compartir el horario.
- **Framework `BiometricPrompt` sin librería.** Solo existe desde Android 9, y la combinación con el
  PIN del teléfono, desde Android 11.
