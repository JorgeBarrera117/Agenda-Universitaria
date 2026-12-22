/**
 * Pruebas de la Sala Local (ADR 053): textos con cantidades, invitación, opciones y grupos de la conversación.
 *   npm run test:sala
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  avatarInitials,
  invitationText,
  leaveText,
  optionsSummary,
  parseRoomOptions,
  readInvitation,
  roomNameIdeas,
  rulesSummary,
  unsavedItems,
  waitingText,
} from '../src/features/localRoom/utils/roomText.ts';
import { textPieces, threadRows } from '../src/features/localRoom/utils/roomThread.ts';
import { fillForSmallText, hexLuminance } from '../src/shared/utils/ink.ts';

const RULES = { waitingRoom: true, locked: false, readOnly: false, textEnabled: true, privateChat: true, trustedAutoAdmit: true };

test('iniciales: solo letras, primera y última palabra', () => {
  assert.equal(avatarInitials('Ana María Torres'), 'AT');
  assert.equal(avatarInitials('Diego Ramírez (prueba)'), 'DP');
  assert.equal(avatarInitials('Íñigo'), 'Í');
  assert.equal(avatarInitials('Ana 2.º'), 'A');
  assert.equal(avatarInitials(' 123 '), '?');
});

test('quién espera para entrar', () => {
  assert.equal(waitingText(['Ana Torres']), 'Ana quiere entrar');
  assert.equal(waitingText(['Ana Torres', 'Bruno Gil']), 'Ana y Bruno quieren entrar');
  assert.equal(waitingText(['Ana', 'Bruno', 'Eva']), 'Ana y 2 más quieren entrar');
});

test('la invitación copiada se vuelve a leer al pegarla', () => {
  const invite = { hosts: ['192.168.1.20'], port: 43210, pin: '482913', name: 'Sala 2026' };
  assert.deepEqual(readInvitation(invitationText(invite)), { address: '192.168.1.20:43210', pin: '482913' });
  assert.deepEqual(readInvitation('192.168.1.20 : 43210'), { address: '192.168.1.20:43210', pin: undefined });
  assert.deepEqual(readInvitation('PIN: 4821'), { address: undefined, pin: '4821' });
  assert.deepEqual(readInvitation('PIN: 48213'), { address: undefined, pin: undefined });
  assert.ok(!invitationText({ ...invite, hosts: ['dev'] }).includes('Dirección'));
});

test('el PIN no se confunde con un número del nombre de la sala', () => {
  const invite = { hosts: ['192.168.1.20'], port: 43210, pin: '4821', name: 'Cálculo 2026' };
  assert.equal(readInvitation(invitationText(invite)).pin, '4821');
});

test('opciones guardadas: lo dañado vuelve a lo normal', () => {
  const normal = { pinLength: 4, waitingRoom: true, lan: true, nearby: true };
  assert.deepEqual(parseRoomOptions(null), normal);
  assert.deepEqual(parseRoomOptions('{roto'), normal);
  assert.deepEqual(parseRoomOptions('{"pinLength":5,"lan":"no"}'), normal);
  assert.deepEqual(parseRoomOptions('{"pinLength":6,"waitingRoom":false}'), { ...normal, pinLength: 6, waitingRoom: false });
});

test('resúmenes de opciones y controles', () => {
  const options = { pinLength: 4, waitingRoom: true, lan: false, nearby: true };
  assert.equal(optionsSummary(options, { lan: true, nearby: false }), 'PIN de 4 cifras · apruebas quién entra · oculta en esta red');
  assert.equal(rulesSummary(RULES), 'Apruebas quién entra · todos escriben · con chats privados');
  assert.equal(rulesSummary({ ...RULES, locked: true, readOnly: true, privateChat: false }), 'Entrada cerrada · solo tú publicas · sin chats privados');
});

const message = (id, authorId, minute, extra = {}) => ({ id, authorId, authorName: authorId, authorColor: '#1e6bd6', createdAt: minute * 60_000, text: id, ...extra });

test('al salir se cuenta lo que no se guardó', () => {
  const messages = [message('a', 'ana', 0, { item: { id: 'i1' } }), message('b', 'ana', 0, { item: { id: 'i2' } }), message('c', 'yo', 0, { item: { id: 'i3' } }), message('d', 'ana', 0)];
  assert.equal(unsavedItems(messages, 'yo', new Set(['i1'])), 1);
  assert.match(leaveText(false, 3, 1), /No guardaste 1 elemento que/);
  assert.match(leaveText(true, 3, 0), /^Salen las otras 3 personas/);
  assert.match(leaveText(true, 1, 2), /^Sale la otra persona .* No guardaste 2 elementos/);
  assert.match(leaveText(true, 0, 0), /^Se borra la conversación\./);
});

test('nombres sugeridos: la clase en curso y las que faltan hoy', () => {
  const classes = [
    { name: 'Física', start: 600, end: 720 },
    { name: 'Cálculo', start: 480, end: 600 },
    { name: 'Física', start: 900, end: 960 },
    { name: 'Historia', start: 780, end: 840 },
  ];
  assert.deepEqual(roomNameIdeas(classes, 500), ['Cálculo', 'Física']);
  assert.deepEqual(roomNameIdeas(classes, 650), ['Física', 'Historia']);
  assert.deepEqual(roomNameIdeas(classes, 1000), []);
});

test('mensajes seguidos de una persona forman un grupo', () => {
  const rows = threadRows([message('a', 'ana', 0), message('b', 'ana', 1), message('s', 'ana', 1, { system: true }), message('c', 'ana', 2), message('d', 'eva', 2), message('e', 'eva', 9)]);
  assert.deepEqual(rows.map((r) => [r.first, r.last]), [[true, false], [false, true], [true, true], [true, true], [true, true], [true, true]]);
});

test('enlaces: solo http(s), sin el punto final', () => {
  assert.deepEqual(textPieces('Mira https://ejemplo.com/a?b=1. Gracias'), [{ text: 'Mira ' }, { text: 'https://ejemplo.com/a?b=1', url: 'https://ejemplo.com/a?b=1' }, { text: '. Gracias' }]);
  assert.deepEqual(textPieces('javascript:alert(1) y 3.5'), [{ text: 'javascript:alert(1) y 3.5' }]);
  assert.equal(textPieces('a http://x.co b https://y.co').map((p) => p.text).join(''), 'a http://x.co b https://y.co');
});

test('las iniciales se leen sobre los ocho colores de la sala (4,5:1)', () => {
  for (const color of ['#1e6bd6', '#0f8a6d', '#b3261e', '#8e44ad', '#c76a00', '#00838f', '#6d4c41', '#3f51b5', '#ffe082', '#808080']) {
    const { backgroundColor, color: ink } = fillForSmallText(color);
    const [a, b] = [hexLuminance(backgroundColor), hexLuminance(ink.toLowerCase())].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${color} → ${backgroundColor}`);
  }
});
