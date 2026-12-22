export const EMAIL_ERROR = 'Revisa el correo: debe ser como nombre@universidad.edu';

/** Forma básica de un correo. Vacío es válido: el correo es opcional. */
export function isEmailOk(value: string): boolean {
  const email = value.trim();
  return !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
