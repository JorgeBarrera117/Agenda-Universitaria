/**
 * Los colores de error y éxito son iguales en todas las paletas (src/index.css). Comprueba que se lean
 * (WCAG ≥ 4.5:1) sobre los fondos de cada paleta incluida, en claro y en oscuro, y que cada contenedor
 * se lea con su propia tinta. Sin dependencias:
 *   npm run test:colores
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// theme.ts importa sin extensión (lo resuelve Vite); Node necesita «.ts»
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier.startsWith('.') && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { MATERIAL_COLOR_PALETTES } = await import('../src/shared/utils/theme.ts');
const { ensureReadableTokens } = await import('../src/shared/utils/readableTokens.ts');

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').replace(/\r/g, '');
const start = css.indexOf('--color-md-error: ');
const [light, dark] = css.slice(start).split('.dark {');
const token = (block, name) => {
  const match = new RegExp(`--color-md-${name}: (#[0-9A-Fa-f]{6});`).exec(block);
  assert.ok(match, `Falta --color-md-${name} en src/index.css`);
  return match[1];
};
const STATUS = { light, dark };

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const mode of ['light', 'dark']) {
  test(`contenedores de error y aviso, ${mode}`, () => {
    for (const name of ['error', 'warning']) {
      const ratio = contrast(token(STATUS[mode], `on-${name}-container`), token(STATUS[mode], `${name}-container`));
      assert.ok(ratio >= 4.5, `${name}-container: ${ratio.toFixed(2)}`);
    }
  });

  test(`error y éxito sobre las paletas, ${mode}`, () => {
    const failures = [];
    for (const [id, palette] of Object.entries(MATERIAL_COLOR_PALETTES)) {
      const tokens = ensureReadableTokens(palette[mode], mode === 'dark');
      for (const name of ['error', 'success'])
        for (const background of ['surface', 'cardBg', 'surfaceContainer']) {
          const ratio = contrast(token(STATUS[mode], name), tokens[background]);
          if (ratio < 4.5) failures.push(`${id} ${name}/${background} ${ratio.toFixed(2)}`);
        }
    }
    assert.deepEqual(failures, []);
  });
}
