/**
 * Lectura de public/version.json y canal propio de Android (ADR 050).
 *   npm run test:actualizaciones
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readFileSync } from 'node:fs';

import { isNewerVersion, parseVersionManifest, releaseForAndroid } from '../src/shared/utils/versionManifest.ts';

const base = 'https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/download';
const sha = (c) => c.repeat(64);
const manifest = {
  latestVersion: '1.7.11.33',
  releaseDate: '2026-12-22',
  apkDownloadUrl: `${base}/v1.7.11.33/Agenda-Universitaria-v1.7.11.33.apk`,
  apkSha256: sha('a'),
  desktopDownloadUrl: `${base}/v1.7.11.33/Agenda-Universitaria-Setup-v1.7.11.33.exe`,
  desktopSha256: sha('b'),
  webUrl: 'https://jorgebarrera117.github.io/Agenda-Universitaria/',
  highlights: ['Novedad de la PWA (prueba)'],
};
const android = {
  latestVersion: '2.0.0',
  releaseDate: '2026-12-30',
  apkUrl: 'https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/tag/v2.0.0',
  apkDownloadUrl: `${base}/v2.0.0/Agenda-Universitaria-Nativa-v2.0.0.apk`,
  apkSha256: sha('C'),
  highlights: ['La app de Android pasa a ser nativa (prueba)'],
};

test('sin canal de Android, el manifiesto queda igual que antes', () => {
  const info = parseVersionManifest(manifest);
  assert.equal(info.android, undefined);
  assert.deepEqual(releaseForAndroid(info), info);
  assert.equal(info.apkSha256, sha('a'));
});

test('con canal de Android completo, Android ve la versión nativa y Windows sigue igual', () => {
  const info = parseVersionManifest({ ...manifest, android });
  assert.equal(info.latestVersion, '1.7.11.33');
  assert.equal(info.desktopSha256, sha('b'));
  const forAndroid = releaseForAndroid(info);
  assert.equal(forAndroid.latestVersion, '2.0.0');
  assert.equal(forAndroid.apkDownloadUrl, android.apkDownloadUrl);
  assert.equal(forAndroid.apkSha256, sha('c'));
  assert.equal(forAndroid.releaseDate, '2026-12-30');
  assert.deepEqual(forAndroid.highlights, android.highlights);
  assert.equal(forAndroid.desktopDownloadUrl, manifest.desktopDownloadUrl);
  assert.equal(forAndroid.apkUrl, android.apkUrl);
});

test('la página de la Release de Android solo se acepta si es del proyecto', () => {
  const info = parseVersionManifest({ ...manifest, apkUrl: 'https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/latest', android: { ...android, apkUrl: 'https://example.com/falsa' } });
  assert.ok(info.android);
  assert.equal(releaseForAndroid(info).apkUrl, 'https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/latest');
});

test('el canal de Android gana aunque latestVersion sea más nueva', () => {
  const info = parseVersionManifest({ ...manifest, latestVersion: '3.0.0', android });
  assert.equal(releaseForAndroid(info).latestVersion, '2.0.0');
});

test('un canal de Android incompleto o de otro sitio se ignora entero', () => {
  const casos = [
    { ...android, apkSha256: 'corta' },
    { ...android, apkDownloadUrl: 'https://example.com/Agenda.apk' },
    { ...android, apkDownloadUrl: `${base}/v2.0.0/Agenda.exe` },
    { ...android, latestVersion: 'dos' },
    { latestVersion: '2.0.0' },
    'texto',
    [android],
  ];
  for (const caso of casos) {
    const info = parseVersionManifest({ ...manifest, android: caso });
    assert.equal(info.android, undefined, JSON.stringify(caso));
    assert.equal(releaseForAndroid(info).latestVersion, '1.7.11.33');
  }
});

test('sin novedades propias, Android muestra las generales', () => {
  const info = parseVersionManifest({ ...manifest, android: { ...android, highlights: [] } });
  assert.deepEqual(releaseForAndroid(info).highlights, manifest.highlights);
});

test('la nativa 2.0.0 es más nueva que cualquier 1.7.11.x', () => {
  assert.equal(isNewerVersion('2.0.0', '1.7.11.33'), true);
  assert.equal(isNewerVersion('2.0.0', '1.7.11.999'), true);
  assert.equal(isNewerVersion('1.7.11.33', '2.0.0'), false);
});

test('los version.json publicados son válidos y Android y la nativa apuntan al mismo APK', () => {
  const leer = (ruta) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
  const general = parseVersionManifest(leer('../public/version.json'));
  const nativa = leer('../public/nativa/version.json');
  assert.ok(general?.apkSha256 && general.desktopSha256);
  // Windows y la web leen la parte general; Android, el apartado `android`
  assert.ok(!general.apkDownloadUrl.includes('/v2.'), 'la parte general no debe apuntar a la nativa');
  const android = releaseForAndroid(general);
  assert.ok(general.android, 'falta el apartado android (ADR 050)');
  assert.equal(nativa.applicationId, 'com.agenda.universitaria');
  assert.equal(nativa.latestVersion, android.latestVersion);
  assert.equal(nativa.apkDownloadUrl, android.apkDownloadUrl);
  assert.equal(nativa.apkSha256, android.apkSha256);
  assert.ok(Number.isInteger(nativa.versionCode) && nativa.versionCode >= 200000);
});
