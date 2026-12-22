/**
 * Color para algo recién creado: el primero de la paleta que aún no usa nadie, para que dos materias (o
 * dos docentes) nuevas no salgan del mismo color. Si ya se usaron todos, el primero.
 */
export function freeColor(palette: readonly string[], used: readonly { color?: string }[]): string {
  const taken = new Set(used.map((item) => item.color?.toLowerCase()));
  return palette.find((color) => !taken.has(color.toLowerCase())) ?? palette[0];
}
