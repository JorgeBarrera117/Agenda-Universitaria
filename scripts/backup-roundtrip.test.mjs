/**
 * Pruebas del respaldo versión 2 y del contrato compartido entre PWA y Nativa.
 * Sin dependencias; Node 24 ejecuta TypeScript directamente:
 *   npm run test:backup
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import {
  INVALID_BACKUP_MESSAGE,
  parseBackupPayload,
  validateDocumentsPayload,
} from '../src/shared/utils/backupSchema.ts';
import {
  AGENDA_EVENT_TYPES,
  AGENDA_LIMITS,
  AGENDA_REMINDER_LEADS,
  AGENDA_STUDY_LEADS,
} from '../src/features/agenda/types/index.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const contract = JSON.parse(
  readFileSync(resolve(__dirname, '../docs/architecture/shared-contract.json'), 'utf8')
);

const identitySanitizer = (html) => html.replace(/<script[\s\S]*?<\/script>/gi, '');

const tinyPngDataUrl =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test('contrato compartido coincide con constantes de la PWA', () => {
  assert.equal(contract.backupVersion, 2);
  assert.deepEqual(contract.agendaLimits, AGENDA_LIMITS);
  assert.deepEqual(contract.agendaEventTypes, AGENDA_EVENT_TYPES);
  assert.deepEqual(contract.agendaReminderLeads, AGENDA_REMINDER_LEADS);
  assert.deepEqual(contract.agendaStudyLeads, AGENDA_STUDY_LEADS);
  assert.ok(contract.qrPrefixes.includes('agenda-share://v1?'));
  assert.ok(contract.qrPrefixes.includes('agenda-room://v1?'));
  assert.ok(contract.qrPrefixes.includes('agenda-transfer://v1?'));
});

test('respaldo v2 completo hace round-trip y sanitiza apuntes', () => {
  const payload = {
    version: 2,
    exportedAt: '2026-12-19T12:00:00.000Z',
    scope: 'full',
    data: {
      subjects: [{ id: 's1', name: 'Cálculo', color: '#00639B' }],
      professors: [{ id: 'p1', name: 'Ing. Ana', subjectIds: ['s1', 42] }],
      scheduleSlots: [{ id: 'sl1', subjectId: 's1', dayOfWeek: 1, startTime: '08:00', endTime: '10:00' }],
      notes: [
        {
          id: 'n1',
          subjectId: 's1',
          title: 'Tema 1',
          content: '<p>Hola</p><script>alert(1)</script>',
          tags: ['parcial', 99],
          docFormat: 'apa',
          pageSetup: { size: 'carta', margins: 'moderado', pageNumbers: true },
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-02T00:00:00.000Z',
        },
      ],
      images: [
        { id: 'i1', noteId: 'n1', name: 'foto.png', dataUrl: tinyPngDataUrl, createdAt: '2026-12-01T00:00:00.000Z' },
        { id: 'i2', noteId: 'n1', name: 'mal.svg', dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' },
      ],
      audios: [
        { id: 'a1', noteId: 'n1', name: 'voz', durationMs: 2500, dataUrl: 'data:audio/webm;codecs=opus;base64,AAAA' },
      ],
      agendaEvents: [
        {
          id: 'e1',
          type: 'task',
          title: 'Taller'.repeat(40),
          date: '2026-12-20',
          time: '23:59',
          subjectId: 's1',
          place: 'Aula 101',
          notes: 'Entrega en PDF',
          remind: '1d',
          reminders: ['1h', '1d', 'invalido'],
          remindAt: ['2026-12-19T18:00', 'bad'],
          sound: 'v1',
          dailyReminder: { days: 3, time: '19:00' },
          done: false,
          checklist: Array.from({ length: AGENDA_LIMITS.steps + 5 }, (_, i) => ({ id: `c${i}`, text: `Paso ${i}`, done: i === 0 })),
        },
        {
          id: 'e2',
          type: 'exam',
          title: 'Parcial 1',
          date: '2026-12-22',
          study: ['7d', '1d', '99d'],
          done: true,
        },
        {
          id: 'bad-date',
          type: 'reminder',
          title: 'Ignorar',
          date: 'no-es-fecha',
        },
      ],
      agendaSounds: [
        { id: 'v1', name: 'Cumpleaños: Ana', mimeType: 'audio/webm', durationMs: 4200, dataUrl: 'data:audio/webm;codecs=opus;base64,AAAA', createdAt: '2026-12-20T10:00:00.000Z' },
        { id: 'v2', name: '  ', durationMs: 900_000, dataUrl: 'data:audio/mp4;base64,AAAA' },
        { id: 'v3', name: 'No es audio', dataUrl: 'data:text/html;base64,AAAA' },
        { id: 'x'.repeat(81), name: 'Id demasiado largo', dataUrl: 'data:audio/webm;base64,AAAA' },
      ],
      studySessions: [
        { id: 'st1', subjectId: 's1', startedAt: '2026-12-18T10:00:00.000Z', minutes: 50 },
        { id: 'st2', startedAt: '2026-12-18T10:00:00.000Z', minutes: -5 },
      ],
      campusCourses: [{ code: 'SOF-101', name: 'Calidad', subjectId: 's1' }],
      campusEvents: [
        {
          uid: 'u1',
          course: 'SOF-101',
          kind: 'due',
          title: 'Entrega 1',
          date: '2026-12-20',
          time: '23:59',
          inCalendar: true,
          attachments: [
            { name: 'Guía', url: 'https://campus.example.edu/guia.pdf', kind: 'file' },
            { name: 'XSS', url: 'javascript:alert(1)', kind: 'link' },
          ],
        },
      ],
    },
  };

  const parsed = parseBackupPayload(payload, { sanitizeHtml: identitySanitizer });
  assert.equal(parsed.subjects.length, 1);
  assert.deepEqual(parsed.professors[0].subjectIds, ['s1']);
  assert.equal(parsed.notes[0].content, '<p>Hola</p>');
  assert.deepEqual(parsed.notes[0].tags, ['parcial']);
  assert.equal(parsed.notes[0].docFormat, 'apa');
  assert.deepEqual(parsed.notes[0].pageSetup, { size: 'carta', margins: 'moderado', pageNumbers: true });
  assert.equal(parsed.images.length, 1);
  assert.equal(parsed.images[0].mimeType, 'image/png');
  assert.equal(parsed.audios.length, 1);
  assert.equal(parsed.agendaEvents.length, 2);
  assert.equal(parsed.agendaEvents[0].title.length, AGENDA_LIMITS.title);
  assert.equal(parsed.agendaEvents[0].checklist.length, AGENDA_LIMITS.steps);
  assert.deepEqual(parsed.agendaEvents[0].reminders, ['1h', '1d']);
  assert.deepEqual(parsed.agendaEvents[0].remindAt, ['2026-12-19T18:00']);
  assert.equal(parsed.agendaEvents[0].sound, 'v1');
  assert.deepEqual(
    parsed.agendaSounds.map(({ id, name, durationMs, mimeType }) => ({ id, name, durationMs, mimeType })),
    [
      { id: 'v1', name: 'Cumpleaños: Ana', durationMs: 4200, mimeType: 'audio/webm;codecs=opus' },
      { id: 'v2', name: 'Mi grabación', durationMs: 60_000, mimeType: 'audio/mp4' },
    ]
  );
  assert.deepEqual(parsed.agendaEvents[1].study, ['7d', '1d']);
  assert.equal(parsed.agendaEvents[1].done, true);
  assert.equal(parsed.studySessions.length, 1);
  assert.equal(parsed.campusCourses.length, 1);
  assert.equal(parsed.campusEvents[0].inCalendar, true);
  assert.equal(parsed.campusEvents[0].attachments.length, 1);
});

test('retrocompatibilidad: respaldo antiguo devuelve null en secciones nuevas', () => {
  const parsed = parseBackupPayload(
    {
      version: 1,
      data: { subjects: [{ id: 's1', name: 'Álgebra' }] },
    },
    { sanitizeHtml: identitySanitizer }
  );
  assert.equal(parsed.agendaEvents, null);
  assert.equal(parsed.agendaSounds, null);
  assert.equal(parsed.studySessions, null);
  assert.equal(parsed.campusCourses, null);
  assert.deepEqual(parsed.campusEvents, []);
});

test('rechaza respaldos con forma inválida', () => {
  assert.throws(() => parseBackupPayload(null, { sanitizeHtml: identitySanitizer }), new RegExp(INVALID_BACKUP_MESSAGE));
  assert.throws(() => parseBackupPayload({ data: {} }, { sanitizeHtml: identitySanitizer }), new RegExp(INVALID_BACKUP_MESSAGE));
  assert.throws(
    () => parseBackupPayload({ data: { subjects: [{ id: 's1' }] } }, { sanitizeHtml: identitySanitizer }),
    /incompleto/
  );
});

test('valida documentos de Biblioteca y rechaza enlaces peligrosos o archivos vacíos', () => {
  const valid = validateDocumentsPayload([
    {
      id: 'd1',
      subjectId: 's1',
      name: 'Guía PDF',
      fileExtension: 'pdf',
      mimeType: 'application/pdf',
      sizeBytes: 12,
      createdAt: '2026-12-19T00:00:00.000Z',
      dataUrl: tinyPngDataUrl,
    },
    {
      id: 'd2',
      subjectId: 's1',
      name: 'Drive',
      createdAt: '2026-12-19T00:00:00.000Z',
      isExternalLink: true,
      externalUrl: 'https://drive.google.com/file/d/123',
    },
  ]);
  assert.equal(valid.metadata.length, 2);
  assert.equal(valid.blobs.length, 1);

  assert.throws(
    () =>
      validateDocumentsPayload([
        {
          id: 'd3',
          subjectId: 's1',
          name: 'Malo',
          createdAt: '2026-12-19T00:00:00.000Z',
          isExternalLink: true,
          externalUrl: 'javascript:alert(1)',
        },
      ]),
    /no es válido/
  );

  assert.throws(
    () =>
      validateDocumentsPayload([
        {
          id: 'd4',
          subjectId: 's1',
          name: 'Sin datos',
          createdAt: '2026-12-19T00:00:00.000Z',
        },
      ]),
    /sin contenido/
  );
});
