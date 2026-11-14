import { useState, useEffect } from 'react';

/**
 * Hook reutilizável para debounce de valores (ex: campos de busca e filtros rápidos).
 * Evita execuções síncronas excessivas no banco de dados SQLite local.
 *
 * @param {any} value - Valor monitorado
 * @param {number} delay - Tempo de espera em milissegundos (padrão: 250ms)
 * @returns {any} Valor estabilizado após o tempo de espera
 */
export function useDebounce(value, delay = 250) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

export default useDebounce;
