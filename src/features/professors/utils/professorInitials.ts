/**
 * Iniciales del docente para su círculo: las de su nombre, no las del título («Dra. Elena García» es EG),
 * como en la app de Android. Si solo hay título, su primera letra.
 */
export function professorInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const own = words.filter((word) => /^\p{L}/u.test(word) && !word.endsWith('.'));
  return (own.length > 0 ? own.slice(0, 2) : words.slice(0, 1)).map((word) => word[0]).join('').toUpperCase();
}
