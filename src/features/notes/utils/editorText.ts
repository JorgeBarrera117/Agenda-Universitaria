/** Una fecha en palabras («sábado, 28 de noviembre de 2026»); con mayúscula si abre un párrafo. */
export function dateText(date: Date, capitalize: boolean): string {
  const text = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  return capitalize ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/** Completa lo escrito como enlace: sin esquema se asume https; un correo pasa a mailto. */
export function normalizeLinkUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^(https?:|mailto:|tel:)/i.test(text)) return text;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return `mailto:${text}`;
  return `https://${text}`;
}

/** ¿Parece una dirección? Sin espacios y con un punto («unal.edu.co»), o con su esquema. */
export function looksLikeLink(raw: string): boolean {
  const text = raw.trim();
  return /^(https?:\/\/|mailto:|tel:)\S+$/i.test(text) || /^[^\s.]+(\.[^\s.]+)+$/.test(text);
}
