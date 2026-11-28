import katex from 'katex';
import 'katex/dist/katex.min.css';

/**
 * Fórmulas matemáticas de los apuntes (LaTeX dibujado con KaTeX, sin internet: la librería y sus
 * fuentes van dentro de la app). El apunte guarda solo el código LaTeX en `data-latex`
 * (<span data-type="inline-math"> en la línea, <div data-type="block-math"> centrada aparte).
 */

/** Dibuja LaTeX como HTML. 'mathml' sirve para imprimir: el navegador lo pinta sin las fuentes de KaTeX. */
export function renderLatex(latex: string, displayMode: boolean, output: 'htmlAndMathml' | 'mathml' = 'htmlAndMathml'): string {
  return katex.renderToString(latex, { displayMode, throwOnError: false, output, strict: 'ignore' });
}

/** El error de LaTeX en palabras (para avisar mientras se escribe), o null si está bien. */
export function latexError(latex: string): string | null {
  if (!latex.trim()) return null;
  try {
    katex.renderToString(latex, { throwOnError: true, strict: 'ignore' });
    return null;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return message.replace(/^KaTeX parse error:\s*/, '');
  }
}

/** Dibuja todas las fórmulas guardadas dentro de un contenedor (lector de apuntes). */
export function renderMathIn(container: HTMLElement): void {
  container.querySelectorAll<HTMLElement>('[data-latex]').forEach((element) => {
    const latex = element.getAttribute('data-latex') ?? '';
    element.innerHTML = renderLatex(latex, element.getAttribute('data-type') === 'block-math');
  });
}

export interface FormulaTemplate {
  label: string;
  /** Cómo se ve la plantilla en su botón (LaTeX con valores de ejemplo). */
  latex: string;
  /** Lo que se inserta en el editor visual: «#?» son casillas para rellenar (por defecto, `latex`). */
  insert?: string;
}

/** Plantillas del editor de fórmulas, agrupadas como en una calculadora científica. */
export const FORMULA_TEMPLATE_GROUPS: { label: string; items: FormulaTemplate[] }[] = [
  {
    label: 'Estructuras',
    items: [
      { label: 'Fracción', latex: '\\frac{a}{b}', insert: '\\frac{#?}{#?}' },
      { label: 'Raíz cuadrada', latex: '\\sqrt{x}', insert: '\\sqrt{#?}' },
      { label: 'Raíz n-ésima', latex: '\\sqrt[n]{x}', insert: '\\sqrt[#?]{#?}' },
      { label: 'Potencia', latex: 'x^{2}', insert: '#?^{#?}' },
      { label: 'Subíndice', latex: 'x_{i}', insert: '#?_{#?}' },
      { label: 'Paréntesis', latex: '\\left( x \\right)', insert: '\\left(#?\\right)' },
      { label: 'Valor absoluto', latex: '\\left| x \\right|', insert: '\\left|#?\\right|' },
      { label: 'Vector', latex: '\\vec{v}', insert: '\\vec{#?}' },
    ],
  },
  {
    label: 'Cálculo',
    items: [
      { label: 'Integral', latex: '\\int_{a}^{b} f(x)\\,dx', insert: '\\int_{#?}^{#?} #?\\,dx' },
      { label: 'Sumatoria', latex: '\\sum_{i=1}^{n} x_i', insert: '\\sum_{#?}^{#?} #?' },
      { label: 'Límite', latex: '\\lim_{x \\to 0} f(x)', insert: '\\lim_{#? \\to #?} #?' },
      { label: 'Derivada', latex: '\\frac{dy}{dx}', insert: '\\frac{d#?}{d#?}' },
      { label: 'Derivada parcial', latex: '\\frac{\\partial f}{\\partial x}', insert: '\\frac{\\partial #?}{\\partial #?}' },
      { label: 'Productoria', latex: '\\prod_{i=1}^{n} x_i', insert: '\\prod_{#?}^{#?} #?' },
      { label: 'Matriz 2×2', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', insert: '\\begin{pmatrix} #? & #? \\\\ #? & #? \\end{pmatrix}' },
      { label: 'Sistema', latex: '\\begin{cases} x + y = 1 \\\\ x - y = 0 \\end{cases}', insert: '\\begin{cases} #? \\\\ #? \\end{cases}' },
    ],
  },
  {
    label: 'Símbolos',
    items: [
      { label: 'Más menos', latex: '\\pm' },
      { label: 'Por', latex: '\\times' },
      { label: 'Menor o igual', latex: '\\leq' },
      { label: 'Mayor o igual', latex: '\\geq' },
      { label: 'Distinto', latex: '\\neq' },
      { label: 'Aproximado', latex: '\\approx' },
      { label: 'Infinito', latex: '\\infty' },
      { label: 'Flecha', latex: '\\rightarrow' },
      { label: 'Implica', latex: '\\Rightarrow' },
      { label: 'Pertenece', latex: '\\in' },
      { label: 'Para todo', latex: '\\forall' },
      { label: 'Existe', latex: '\\exists' },
    ],
  },
  {
    label: 'Griegas',
    items: [
      { label: 'alfa', latex: '\\alpha' },
      { label: 'beta', latex: '\\beta' },
      { label: 'gamma', latex: '\\gamma' },
      { label: 'delta', latex: '\\delta' },
      { label: 'theta', latex: '\\theta' },
      { label: 'lambda', latex: '\\lambda' },
      { label: 'mu', latex: '\\mu' },
      { label: 'pi', latex: '\\pi' },
      { label: 'sigma', latex: '\\sigma' },
      { label: 'omega', latex: '\\omega' },
      { label: 'Delta', latex: '\\Delta' },
      { label: 'Omega', latex: '\\Omega' },
    ],
  },
];
