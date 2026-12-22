/**
 * Pruebas de Estudio (ADR 053): resumen de la semana, sesiones anotadas a mano, textos y límites del ritmo.
 *   npm run test:estudio
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clockOf,
  cutMessage,
  formatSessions,
  formatStudyMinutes,
  overlappingSession,
  phaseEndText,
  sessionProblem,
  startOfWeekIso,
  stepValue,
  studySubjectOf,
  summarizeWeek,
} from '../src/features/study/utils/studyStats.ts';
import { STUDY_PRESETS, clampStudyConfig, studyProfileOf } from '../src/features/study/types/index.ts';

const at = (d, h, m = 0) => new Date(2026, 11, d, h, m);
const session = (id, start, minutes, subjectId) => ({ id, startedAt: start.toISOString(), minutes, subjectId });

test('semana: empieza el lunes a las 00:00, también en domingo', () => {
  for (const day of [21, 22, 27]) assert.equal(startOfWeekIso(at(day, 15)), at(21, 0).toISOString());
  assert.equal(startOfWeekIso(at(28, 0)), at(28, 0).toISOString());
});

test('semana: suma por día y por materia, de más a menos', () => {
  const week = summarizeWeek([session('a', at(21, 9), 25, 'm'), session('b', at(22, 9), 40, 'f'), session('c', at(22, 23), 20, 'm'), session('d', at(27, 9), 5)]);
  assert.equal(week.totalMinutes, 90);
  assert.equal(week.sessions, 4);
  assert.deepEqual(week.byDay, [25, 60, 0, 0, 0, 0, 5]);
  assert.deepEqual(week.bySubject.map((r) => [r.subjectId, r.minutes, r.sessions]), [['m', 45, 2], ['f', 40, 1], ['', 5, 1]]);
});

test('semana: una materia eliminada se junta con «Sin materia»', () => {
  const known = new Set(['m']);
  const week = summarizeWeek([session('a', at(21, 9), 10, 'borrada'), session('b', at(21, 10), 5), session('c', at(21, 11), 30, 'm')], known);
  assert.deepEqual(week.bySubject.map((r) => [r.subjectId, r.minutes]), [['m', 30], ['', 15]]);
  assert.equal(studySubjectOf(session('a', at(21, 9), 10, 'borrada')), 'borrada');
});

test('textos: minutos, sesiones, hora y avisos', () => {
  assert.deepEqual([0, 45, 60, 150].map(formatStudyMinutes), ['0 min', '45 min', '1 h', '2 h 30 min']);
  assert.deepEqual([1, 3].map(formatSessions), ['1 sesión', '3 sesiones']);
  assert.equal(clockOf(at(22, 7, 5)), '07:05');
  assert.equal(cutMessage('Sesión terminada.', 9), 'Sesión terminada. Se guardaron 9 min.');
  assert.equal(cutMessage('Ciclo reiniciado.', null), 'Ciclo reiniciado.');
  assert.match(phaseEndText('focus', false, true, 5), /Descansa 5 min/);
  assert.match(phaseEndText('focus', false, false, 5), /Te toca un descanso de 5 min/);
  assert.match(phaseEndText('break', true, false, 25), /otro ciclo\?$/);
  assert.match(phaseEndText('break', false, true, 25), /Empezó la siguiente sesión/);
});

test('sesión a mano: no puede empezar ni terminar en el futuro', () => {
  const now = at(22, 12);
  assert.equal(sessionProblem(at(22, 11, 35), 25, now), null);
  assert.equal(sessionProblem(at(21, 12), 600, now), null);
  assert.match(sessionProblem(at(22, 13), 25, now), /aún no llega/);
  assert.match(sessionProblem(at(22, 11, 50), 25, now), /después de ahora/);
  assert.match(sessionProblem(new Date(NaN), 25, now), /Elige el día/);
});

test('sesión a mano: avisa si se cruza con otra, sin contarse a sí misma', () => {
  const list = [session('a', at(22, 9), 30)];
  assert.equal(overlappingSession(list, at(22, 9, 20), 25)?.id, 'a');
  assert.equal(overlappingSession(list, at(22, 9, 30), 25), undefined);
  assert.equal(overlappingSession(list, at(22, 8, 30), 30), undefined);
  assert.equal(overlappingSession(list, at(22, 9), 30, 'a'), undefined);
});

test('− y +: de cinco en cinco, sin salir de los límites', () => {
  assert.equal(stepValue(25, 1, 5, 5, 120), 30);
  assert.equal(stepValue(27, 1, 5, 5, 120), 30);
  assert.equal(stepValue(27, -1, 5, 5, 120), 25);
  assert.equal(stepValue(5, -1, 5, 1, 600), 1);
  assert.equal(stepValue(1, 1, 5, 1, 600), 5);
  assert.equal(stepValue(118, 1, 5, 5, 120), 120);
  assert.equal(stepValue(4, 1, 1, 2, 8), 5);
});

test('ritmo: los perfiles se reconocen y un descanso no supera la sesión', () => {
  for (const preset of Object.values(STUDY_PRESETS)) assert.equal(studyProfileOf(clampStudyConfig(preset)), preset.id);
  assert.equal(studyProfileOf(clampStudyConfig({ focusMin: 30 })), 'custom');
  const short = clampStudyConfig({ focusMin: 5, shortBreakMin: 20, longBreakMin: 60 });
  assert.equal(short.shortBreakMin, 5);
  assert.equal(short.longBreakMin, 10);
});
