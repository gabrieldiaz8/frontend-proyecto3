import { useEffect, useState } from 'react'

export function useDebouncedValue<T>(valor: T, ms = 300): T {
  const [debounced, setDebounced] = useState(valor)

  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(valor)
    }, ms)

    return () => {
      clearTimeout(id)
    }
  }, [valor, ms])

  return debounced
}
