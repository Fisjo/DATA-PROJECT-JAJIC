import { createContext, useContext } from 'react'
import type { AvisoAyuda, Paso, Tracker } from '../api/tipos'

export interface ContextoTracker {
  tracker: Tracker
  pasoActual: Paso | null
  marcarHecho(pasoId: number, fechaReal: string): Promise<void>
  subirDocumento(documentoId: number, fichero: File): Promise<void>
  pedirAyuda(): Promise<AvisoAyuda>
  salir(): void
}

export const TrackerContext = createContext<ContextoTracker | null>(null)

export function useTracker(): ContextoTracker {
  const valor = useContext(TrackerContext)
  if (!valor) throw new Error('useTracker debe usarse dentro de LayoutProfe')
  return valor
}
