const ORDINALS = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo'];
const ORDINAL_ALIASES: Record<string, number> = { primero: 0, tercero: 2, septimo: 6, decimo: 9 };

const matchCase = (sample: string, word: string) =>
  sample === sample.toUpperCase() ? word.toUpperCase() : /^\p{Lu}/u.test(sample) ? word.charAt(0).toUpperCase() + word.slice(1) : word;

/**
 * El nombre que probablemente sigue a este semestre: «Semestre 2026-I» → «Semestre 2026-II»,
 * «2026-2» → «2027-1», «Sexto semestre» → «Séptimo semestre». Si no se reconoce, no se sugiere nada.
 */
export function nextSemesterName(current: string): string | null {
  const name = current.trim();
  const term = /^(.*?)(20\d{2})(\s*[-/. ]\s*)(II|I|2|1)$/i.exec(name);
  if (term) {
    const [, before, year, separator, half] = term;
    const first = half === '1' || half.toUpperCase() === 'I';
    const roman = /i/i.test(half);
    const next = roman ? matchCase(half, first ? 'ii' : 'i') : first ? '2' : '1';
    return `${before}${first ? year : Number(year) + 1}${separator}${next}`;
  }

  const word = /^(\p{L}+)(\s+(?:semestre|ciclo|nivel)\b.*)$/iu.exec(name);
  if (word) {
    const key = word[1].toLowerCase();
    const index = ORDINALS.includes(key) ? ORDINALS.indexOf(key) : (ORDINAL_ALIASES[key] ?? -1);
    if (index >= 0 && index < ORDINALS.length - 1) return `${matchCase(word[1], ORDINALS[index + 1])}${word[2]}`;
    return null;
  }

  const numbered = /^((?:semestre|ciclo|nivel)\s+)(\d{1,2})$/i.exec(name);
  return numbered ? `${numbered[1]}${Number(numbered[2]) + 1}` : null;
}
