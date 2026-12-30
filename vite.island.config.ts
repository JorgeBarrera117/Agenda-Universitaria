import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Isla del editor para la versión nativa (ADR 024): el mismo editor de apuntes (TipTap) empaquetado
 * como una página suelta, sin el resto de la app. La app nativa la sirve desde sus assets dentro de
 * un WebView y le pasa el apunte por un puente de mensajes (src/island/bridge.ts).
 *
 * Desarrollo: `npx vite --config vite.island.config.ts` (sin puente, carga un apunte de ejemplo).
 * Paquete: `npm run build:island` → dist-island/, que se copia a la app nativa.
 */

const islandFile = (name: string) => normalizePath(fileURLToPath(new URL(`./src/island/${name}`, import.meta.url)));

/**
 * Notas de voz en la isla (ADR 030): la isla no tiene Dexie, así que dos módulos de la web se cambian
 * por versiones que hablan con la app nativa por el puente. Los componentes (grabadora, reproductor)
 * son los mismos. Las versiones de la isla sí pueden importar los originales.
 */
const ISLAND_SWAPS: ReadonlyArray<[RegExp, string]> = [
  [/features\/notes\/hooks\/useNoteAudios\.ts$/, islandFile('islandNoteAudios.ts')],
  [/features\/notes\/services\/noteAudioShareService\.ts$/, islandFile('islandNoteAudioShare.ts')],
];

function islandSwaps(): Plugin {
  const replacements = new Set(ISLAND_SWAPS.map(([, file]) => file));
  return {
    name: 'island-swaps',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || replacements.has(normalizePath(importer))) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const id = normalizePath(resolved.id);
      const swap = ISLAND_SWAPS.find(([pattern]) => pattern.test(id));
      return swap ? swap[1] : null;
    },
  };
}

export default defineConfig({
  root: 'island',
  base: './',
  publicDir: false,
  plugins: [islandSwaps(), react(), tailwindcss()],
  build: {
    outDir: '../dist-island',
    emptyOutDir: true,
    // El WebView del sistema en Android 7 (minSdk 24) ya entiende ES2019 si está actualizado
    target: 'es2020',
  },
  server: { port: 5174 },
});
