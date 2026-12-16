import { useCallback, useState } from 'react';
import { navTransition } from '../utils/navTransition';

/**
 * Como `useState`, para el estado que decide qué pantalla se ve (una ficha, un formulario, una
 * subpágina): su setter anima la salida de la pantalla actual y la entrada de la nueva.
 * El tercer valor es el setter directo, para los cambios que se hacen durante el render (pedidos
 * de otra pestaña) o que no deben animarse.
 */
export function useNavState<T>(initial: T | (() => T)) {
  const [value, setValue] = useState<T>(initial);
  const setAnimated = useCallback((next: T | ((prev: T) => T)) => navTransition(() => setValue(next)), []);
  return [value, setAnimated, setValue] as const;
}
