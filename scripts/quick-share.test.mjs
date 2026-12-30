/**
 * Pruebas del contrato ADR 046 (agenda-share://v1, escáner QR universal, anti zip-bomb,
 * cifrado por bloques con AAD, .agevent y agenda_link). Sin dependencias externas:
 *   npm run test:share
 */
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;

const proto = await import('../src/features/share/services/quickShareProtocol.ts');
const cryptoMod = await import('../src/features/share/services/quickShareCrypto.ts');
const formats = await import('../src/features/share/services/eventAndLinkFormat.ts');

test('inline URI ida y vuelta y rechazo de document inline', async () => {
  const json = JSON.stringify({ hello: 'mundo', n: 42 });
  const encoded = await cryptoMod.encodeInlineJson(json);
  const uri = proto.buildQuickShareInlineUri('agenda_event', encoded);
  assert.ok(uri.startsWith('agenda-share://v1?'));

  const parsed = proto.parseQuickShareUri(uri);
  assert.deepEqual(parsed, { mode: 'inline', kind: 'agenda_event', payload: encoded });

  const decoded = await cryptoMod.decodeInlineJson(parsed.payload);
  assert.equal(decoded, json);

  // `document` nunca puede viajar en modo inline
  const badDoc = `agenda-share://v1?m=inline&k=document&d=${encoded}`;
  assert.equal(proto.parseQuickShareUri(badDoc), null);
});

test('lan URI ida y vuelta y validaciones estrictas de seguridad', () => {
  const key = cryptoMod.createQuickShareKey();
  assert.equal(key.length, 43);
  const token = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8';
  const uri = proto.buildQuickShareLanUri({
    mode: 'lan',
    kind: 'document',
    hosts: ['192.168.1.20', '10.0.0.5'],
    port: 51234,
    token,
    key,
    title: 'Guía de Cálculo II',
  });
  const parsed = proto.parseQuickShareUri(uri);
  assert.deepEqual(parsed, {
    mode: 'lan',
    kind: 'document',
    hosts: ['192.168.1.20', '10.0.0.5'],
    port: 51234,
    token,
    key,
    title: 'Guía de Cálculo II',
  });

  // IP pública rechazada
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&k=note&h=8.8.8.8&p=50000&t=${token}&key=${key}`), null);
  // Puerto fuera de rango rechazado
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&k=note&h=192.168.1.10&p=80&t=${token}&key=${key}`), null);
  // Token corto rechazado
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&k=note&h=192.168.1.10&p=50000&t=short&key=${key}`), null);
  // Clave inválida rechazada
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&k=note&h=192.168.1.10&p=50000&t=${token}&key=bad`), null);
});

test('clasificador del escáner QR universal distingue share, room, transfer y ajenos', async () => {
  const key = cryptoMod.createQuickShareKey();
  const token = '0123456789abcdef0123456789abcdef';
  const shareUri = proto.buildQuickShareInlineUri('contact', await cryptoMod.encodeInlineJson('{"ok":true}'));
  assert.equal(proto.classifyUniversalQr(shareUri).type, 'quick-share');

  const roomUri = 'agenda-room://v1?h=192.168.1.40&p=42000&pin=1234&n=Calculo';
  assert.equal(proto.classifyUniversalQr(roomUri).type, 'room');

  const transferUri = `agenda-transfer://v1?d=up&h=192.168.1.40&p=42001&t=${token}&k=${key}`;
  assert.equal(proto.classifyUniversalQr(transferUri).type, 'transfer');

  assert.equal(proto.classifyUniversalQr('https://example.com').type, 'unknown');
  assert.equal(proto.classifyUniversalQr('agenda-share://v1?m=lan&k=note&h=8.8.8.8').type, 'unknown');
});

test('lan-upload URI (d=up) ida y vuelta, clasificador y validaciones estrictas', () => {
  const key = cryptoMod.createQuickShareKey();
  const token = 'f1e2d3c4b5a69788796a5b4c3d2e1f0a1b2c';
  const uri = proto.buildQuickShareUploadUri({
    mode: 'lan-upload',
    hosts: ['192.168.1.50'],
    port: 52100,
    token,
    key,
    deviceName: 'PC Escritorio',
  });
  assert.ok(uri.includes('m=lan'));
  assert.ok(uri.includes('d=up'));
  assert.ok(!uri.includes('&k='));

  const parsed = proto.parseQuickShareUri(uri);
  assert.deepEqual(parsed, {
    mode: 'lan-upload',
    hosts: ['192.168.1.50'],
    port: 52100,
    token,
    key,
    deviceName: 'PC Escritorio',
  });
  assert.equal(proto.classifyUniversalQr(uri).type, 'quick-share');

  // IP pública, puerto inválido, token corto y clave mala rechazados
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&d=up&h=8.8.8.8&p=52100&t=${token}&key=${key}`), null);
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&d=up&h=192.168.1.50&p=443&t=${token}&key=${key}`), null);
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&d=up&h=192.168.1.50&p=52100&t=short&key=${key}`), null);
  assert.equal(proto.parseQuickShareUri(`agenda-share://v1?m=lan&d=up&h=192.168.1.50&p=52100&t=${token}&key=bad`), null);
});

test('anti zip-bomb aborta payloads inline que descomprimen más de 128 KiB', async () => {
  const bomb = new TextEncoder().encode('A'.repeat(proto.QUICK_SHARE_INLINE_MAX_DECOMPRESSED + 4096));
  const compressed = await cryptoMod.compressGzip(bomb);
  const encoded = cryptoMod.bytesToBase64Url(compressed);
  assert.ok(encoded.length < proto.QUICK_SHARE_INLINE_MAX_BUILD, 'El gzip repetitivo debe caber en un QR inline');
  await assert.rejects(() => cryptoMod.decodeInlineJson(encoded), cryptoMod.QuickShareCryptoError);
});

test('cifrado por bloques AES-256-GCM valida AAD exacto', async () => {
  const key = cryptoMod.createQuickShareKey();
  const plain = new TextEncoder().encode('bloque-secreto-de-prueba-512k');
  const sealed = await cryptoMod.sealQuickShareChunk(plain, key, 'document', 0, 3);

  const opened = await cryptoMod.openQuickShareChunk(sealed, key, 'document', 0, 3);
  assert.deepEqual(Array.from(opened), Array.from(plain));

  // Alterar kind, index o chunks debe fallar por etiqueta GCM
  await assert.rejects(() => cryptoMod.openQuickShareChunk(sealed, key, 'note', 0, 3), cryptoMod.QuickShareCryptoError);
  await assert.rejects(() => cryptoMod.openQuickShareChunk(sealed, key, 'document', 1, 3), cryptoMod.QuickShareCryptoError);
  await assert.rejects(() => cryptoMod.openQuickShareChunk(sealed, key, 'document', 0, 2), cryptoMod.QuickShareCryptoError);
});

test('.agevent ida y vuelta, IDs reiniciados y detección de duplicados', () => {
  const sample = {
    id: 'orig-1',
    type: 'exam',
    title: 'Parcial 2 (prueba)',
    date: '2026-12-22',
    time: '09:30',
    subjectId: 'sub-1',
    place: 'Aula 204',
    notes: 'Llevar calculadora\nRepasar capítulo 3',
    remind: '1d',
    done: true,
    checklist: [{ id: 'c1', text: 'Repasar derivadas', done: true }],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  assert.equal(formats.ageventFileName('Parcial 2: Cálculo'), 'Evento_Parcial_2_Calculo.agevent');
  const raw = formats.buildAgevent(sample, 'Cálculo II', '1.7.11.29');
  const parsed = formats.parseAgeventContent(raw);
  assert.equal(parsed.payload.kind, 'exam');
  assert.equal(parsed.payload.title, 'Parcial 2 (prueba)');
  assert.equal(parsed.payload.subject, 'Cálculo II');
  assert.deepEqual(parsed.payload.checklist, ['Repasar derivadas']);

  const dto = formats.toImportedEventDto(parsed, 'sub-local');
  assert.equal(dto.done, false);
  assert.equal(dto.subjectId, 'sub-local');
  assert.equal(dto.checklist?.[0].done, false);
  assert.notEqual(dto.checklist?.[0].id, 'c1');

  const dup = formats.findDuplicateAgendaEvent(parsed, [
    { ...sample, title: '  parcial   2 (prueba) ' },
  ]);
  assert.ok(dup);
  assert.equal(formats.findDuplicateAgendaEvent(parsed, [{ ...sample, date: '2026-12-23' }]), undefined);
});

test('agenda_link permite solo http/https y rechaza esquemas peligrosos', () => {
  assert.equal(formats.isSafeHttpUrl('https://example.edu/guia.pdf'), true);
  assert.equal(formats.isSafeHttpUrl('http://campus.local/curso'), true);
  assert.equal(formats.isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(formats.isSafeHttpUrl('file:///etc/passwd'), false);
  assert.equal(formats.isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(formats.isSafeHttpUrl('content://com.android/file'), false);

  const built = formats.buildAglink({ name: 'Sílabo', externalUrl: 'https://example.edu/silabo' }, 'Cálculo II');
  const parsed = formats.parseAglinkContent(built);
  assert.equal(parsed.name, 'Sílabo');
  assert.equal(parsed.url, 'https://example.edu/silabo');
  assert.equal(parsed.subjectName, 'Cálculo II');

  assert.throws(() => formats.buildAglink({ name: 'Malo', externalUrl: 'javascript:void(0)' }));
  const fakePayload = JSON.stringify({
    app: 'agenda-universitaria',
    type: 'agenda_link',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    appVersion: '1.7.11.29',
    payload: { name: 'X', url: 'file:///C:/secret.txt' },
  });
  assert.throws(() => formats.parseAglinkContent(fakePayload));
});

test('ADR 063: cada dispositivo dice qué códigos no puede atender', async () => {
  const token = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8';
  const key = cryptoMod.createQuickShareKey();
  const inline = proto.classifyUniversalQr(proto.buildQuickShareInlineUri('subject', await cryptoMod.encodeInlineJson('{"a":1}')));
  const lan = proto.classifyUniversalQr(proto.buildQuickShareLanUri({ mode: 'lan', kind: 'note', hosts: ['192.168.1.20'], port: 51234, token, key }));
  assert.equal(inline.type, 'quick-share');
  assert.equal(lan.type, 'quick-share');

  // Lo que cabe entero en el código se lee en cualquier parte, también en el navegador
  for (const device of ['android', 'windows', 'browser']) assert.equal(proto.unsupportedQrHint(inline, device), null);
  // Lo que viaja por wifi necesita la app
  assert.equal(proto.unsupportedQrHint(lan, 'android'), null);
  assert.equal(proto.unsupportedQrHint(lan, 'windows'), null);
  assert.match(proto.unsupportedQrHint(lan, 'browser'), /navegador/);
  // Un código ajeno tiene su propio aviso
  assert.equal(proto.unsupportedQrHint({ type: 'unknown' }, 'browser'), null);
});
