import { createContext, useCallback, useContext, useRef, useState } from 'react'

const Ctx = createContext(null)

export function AvisoProvider({ children }) {
  const [aviso, setAviso] = useState(null)
  const timer = useRef(null)

  const notificar = useCallback((msg, tipo = 'ok') => {
    clearTimeout(timer.current)
    setAviso({ msg, tipo })
    timer.current = setTimeout(() => setAviso(null), 4000)
  }, [])

  return <Ctx.Provider value={{ aviso, notificar }}>{children}</Ctx.Provider>
}

export const useAviso = () => useContext(Ctx)
