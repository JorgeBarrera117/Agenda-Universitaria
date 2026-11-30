/**
 * Desde dónde el editor de apuntes usa el diseño de PC (cinta arriba, barra de estado, ventana de
 * datos): tabletas y PC, con al menos 768 px de ancho y 560 px de alto. El alto evita que un
 * teléfono acostado (ancho pero muy bajo) reciba la cinta grande.
 *
 * Debe coincidir con la variante `wide:` de index.css: el código decide dónde va la cinta y el CSS
 * muestra su hueco; si no coincidieran, la cinta quedaría en un hueco oculto.
 */
export const WIDE_EDITOR_QUERY = '(min-width: 768px) and (min-height: 560px)';
