/**
 * Solo lo recomendado se cuenta como pendiente: los permisos opcionales se piden al usar cada función
 * y no deben alarmar.
 */
export function permissionsTitle(pending: number, recommended: number): string {
  if (pending === 0) return 'Todo activado';
  if (recommended === 0) return 'Lo recomendado está activado';
  return recommended === 1 ? 'Falta 1 permiso recomendado' : `Faltan ${recommended} permisos recomendados`;
}

/** El estado de la fila «Permisos» del menú de Ajustes. */
export function permissionsValue(pending: number, recommended: number): string {
  if (pending === 0) return 'Todo activado';
  if (recommended === 0) return pending === 1 ? '1 opcional' : `${pending} opcionales`;
  return recommended === 1 ? 'Falta 1' : `Faltan ${recommended}`;
}
