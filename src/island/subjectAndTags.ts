/** Materia y etiquetas a partir de la línea de impresión que manda Android: «materia · fecha · #a #b». */
export function subjectAndTags(meta: string): { subject: string; tags: string[] } {
  const parts = meta.split(' · ');
  const subject = parts[0]?.trim() || 'Personal';
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  // Las etiquetas van unidas con espacios y pueden tener espacios dentro («#tema de examen»)
  const tags = last.trim().startsWith('#') ? last.trim().slice(1).split(/\s+#/).filter(Boolean) : [];
  return { subject, tags };
}
