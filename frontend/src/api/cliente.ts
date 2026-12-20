import { clienteMock } from './mock'
import type { AvisoAyuda, PerfilDemo, Tracker } from './tipos'

/**
 * Lo que la vista de la profe necesita de la API.
 * Las pantallas solo hablan con `api`; nunca con los datos de prueba.
 */
export interface ClienteApi {
  listarPerfilesDemo(): Promise<PerfilDemo[]>
  obtenerTracker(profeId: string): Promise<Tracker>
  marcarPasoHecho(profeId: string, pasoId: number, fechaReal: string): Promise<Tracker>
  subirDocumento(profeId: string, documentoId: number, fichero: File): Promise<Tracker>
  pedirAyuda(profeId: string): Promise<AvisoAyuda>
}

// F2.8e: sustituir por un cliente que haga fetch a la API real.
export const api: ClienteApi = clienteMock
