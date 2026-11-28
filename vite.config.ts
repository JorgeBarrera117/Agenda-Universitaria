import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * En desarrollo Vite inyecta scripts inline (React Refresh), por eso index.html conserva
 * 'unsafe-inline'. En el build de producción se sustituye script-src por 'self' más el hash
 * SHA-256 de cada script inline, de modo que un HTML inyectado (p. ej. en un apunte) no pueda
 * ejecutar manejadores on* ni bloques <script>.
 * 'wasm-unsafe-eval' solo permite compilar WebAssembly (no eval de JavaScript): lo necesita el
 * decodificador de fotos HEIC, que corre en un worker creado desde un blob: (ver worker-src).
 */
function strictScriptCsp(): Plugin {
  return {
    name: 'strict-script-csp',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
          ([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`
        );
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval'", ...hashes].join(' ');
        const updated = html.replace(/script-src [^;]*;/, `${scriptSrc};`);
        if (updated === html) {
          throw new Error('strict-script-csp: no se encontró la directiva script-src en index.html');
        }
        return updated;
      },
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  // Exportar apuntes (Word/Markdown) y el editor visual de fórmulas cargan estas librerías a demanda; en desarrollo se preparan al
  // arrancar para que Vite no las descubra tarde y responda «504 Outdated Optimize Dep»
  optimizeDeps: {
    include: ['docx', 'turndown', 'turndown-plugin-gfm', 'mathlive'],
  },
  plugins: [
    strictScriptCsp(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Se registra a mano en main.tsx solo en la web: dentro del APK el service worker serviría
      // el JavaScript de la versión anterior tras cada actualización (ver registerServiceWorker.ts)
      injectRegister: false,
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      manifest: {
        name: 'Agenda Universitaria',
        short_name: 'AgendaUni',
        description: 'PWA Offline-First para horarios de clases, profesores y apuntes clasificados',
        theme_color: '#0F224C',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'portrait-primary',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        // wav: tonos de notificación para preescucha sin conexión
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,woff,wav}'],
        // El decodificador de fotos HEIC (~3 MB) supera el límite por defecto (2 MB) y debe quedar
        // en caché para convertir fotos sin conexión
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024
      }
    })
  ],
  build: {
    rolldownOptions: {
      output: {
        // Rolldown mete en el chunk de un grupo también las dependencias de sus módulos. Con el
        // antiguo manualChunks, react-dom y jsx-runtime acababan dentro de 'editor' (vía @tiptap/react)
        // y TipTap se precargaba al arrancar aunque NotesView sea lazy. Con prioridades, 'vendor'
        // y 'db' reclaman sus módulos antes que los grupos de carga diferida.
        codeSplitting: {
          groups: [
            { name: 'vendor', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 4 },
            { name: 'db', test: /[\\/]node_modules[\\/](dexie|dexie-react-hooks)[\\/]/, priority: 3 },
            { name: 'editor', test: /[\\/]node_modules[\\/](@tiptap|prosemirror-[^\\/]+)[\\/]/, priority: 2 },
            { name: 'markdown', test: /[\\/]node_modules[\\/](react-markdown|remark-gfm)[\\/]/, priority: 2 },
          ],
        },
      },
    },
  }
});
