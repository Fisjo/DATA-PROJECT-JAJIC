import type { DocumentoPaso, Paso } from '../api/tipos'

/** Cómo ve la profe el estado de un documento (con "En revisión" y "Aún no toca"). */
export type EstadoVisible = 'validado' | 'en_revision' | 'rechazado' | 'pendiente' | 'aun_no_toca'

export const TEXTO_ESTADO: Record<EstadoVisible, string> = {
  validado: 'Validado',
  en_revision: 'En revisión',
  rechazado: 'Rechazado',
  pendiente: 'Pendiente',
  aun_no_toca: 'Aún no toca',
}

export function estadoVisible(doc: DocumentoPaso, paso: Paso): EstadoVisible {
  if (doc.estado === 'subido') return 'en_revision'
  if (doc.estado === 'pendiente' && paso.estado === 'pendiente') return 'aun_no_toca'
  return doc.estado
}

/** Se puede subir (o cambiar) un documento si su paso ya ha empezado y no está validado. */
export function puedeSubir(doc: DocumentoPaso, paso: Paso): boolean {
  return paso.estado !== 'pendiente' && doc.estado !== 'validado'
}

export interface FilaDocumento {
  documento: DocumentoPaso
  paso: Paso
  estado: EstadoVisible
  puedeSubir: boolean
}

export interface ResumenPapeles {
  total: number
  validados: number
  enRevision: number
  /** Documentos del paso en el que está la profe. */
  delPasoActual: FilaDocumento[]
  /** El resto, en el orden de la ruta: los de pasos hechos y los de pasos que vienen. */
  otros: FilaDocumento[]
}

/** Agrupa y cuenta los documentos de toda la ruta para la pantalla Papeles. */
export function resumenPapeles(pasos: Paso[]): ResumenPapeles {
  const filas = pasos.flatMap((paso) =>
    paso.documentos.map((documento) => ({
      documento,
      paso,
      estado: estadoVisible(documento, paso),
      puedeSubir: puedeSubir(documento, paso),
    })),
  )
  return {
    total: filas.length,
    validados: filas.filter((f) => f.estado === 'validado').length,
    enRevision: filas.filter((f) => f.estado === 'en_revision').length,
    delPasoActual: filas.filter((f) => f.paso.estado === 'en_curso'),
    otros: filas.filter((f) => f.paso.estado !== 'en_curso'),
  }
}
