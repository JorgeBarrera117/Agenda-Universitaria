/** Lo mínimo de una clase del horario para calcular la próxima. */
interface SlotTime {
  dayOfWeek: number; // 1 = lunes … 7 = domingo
  startTime: string; // «HH:mm»
  endTime: string;
}

const DAY_SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

const minutesOf = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/**
 * «Próxima clase: hoy 18:30», «Próxima clase: mié 08:00» o «En clase ahora, hasta las 10:00»
 * (nextClassLabel de la versión nativa). La hora, en el formato elegido en Ajustes. Sin clases, null.
 */
export function nextClassLabel(
  slots: readonly SlotTime[],
  now: Date = new Date(),
  formatTime: (time: string) => string = (time) => time
): string | null {
  if (slots.length === 0) return null;
  const today = ((now.getDay() + 6) % 7) + 1;
  // Minutos desde el lunes 00:00: la próxima es la primera que empieza después de ahora (o la que está en curso)
  const nowWeek = (today - 1) * 1440 + now.getHours() * 60 + now.getMinutes();
  const distance = (slot: SlotTime) => {
    const start = (slot.dayOfWeek - 1) * 1440 + minutesOf(slot.startTime);
    const end = (slot.dayOfWeek - 1) * 1440 + minutesOf(slot.endTime);
    if (nowWeek >= start && nowWeek < end) return -1;
    return start >= nowWeek ? start - nowWeek : start + 7 * 1440 - nowWeek;
  };
  const next = slots.reduce((best, slot) => (distance(slot) < distance(best) ? slot : best));
  if (distance(next) === -1) return `En clase ahora, hasta las ${formatTime(next.endTime)}`;
  const when = next.dayOfWeek === today && distance(next) < 1440 ? 'hoy' : next.dayOfWeek === (today % 7) + 1 ? 'mañana' : DAY_SHORT[next.dayOfWeek - 1];
  return `Próxima clase: ${when} ${formatTime(next.startTime)}`;
}
