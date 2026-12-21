/**
 * Contrato entre la vista de la profe (/app) y la API.
 *
 * Hoy lo cumple el cliente de prueba (src/api/mock.ts). Cuando exista el
 * backend (tareas F2.3-F2.6 de plan.md), la API real debe devolver estas
 * mismas formas y solo cambia src/api/cliente.ts.
 *
 * Campos que todavía no están en el ER del README (pendiente de acordar con
 * el equipo): Paso.depende_de, Paso.fecha_real / fecha_registro, Paso.tareas,
 * Paso.siguiente_accion, Paso.documentos (varios por paso) y el bloque VoyBien.
 */

/**
 * Clave del programa tal como venga de la BBDD ("creche", "primaria", "secundaria"…).
 * Es texto libre a propósito: un programa o país nuevo no debe obligar a tocar el código (R5).
 * Para mostrarlo se usa siempre `programa_texto`.
 */
export type Programa = string

export type EstadoPaso = 'hecho' | 'en_curso' | 'pendiente'

/** De quién depende que el paso avance. */
export type DependeDe = 'profe' | 'equipo' | 'externo'

/** Semáforo calculado por el backend (F2.4). El frontend solo lo muestra. */
export type EstadoSemaforo = 'normal' | 'mas_lento' | 'parado'

/**
 * Estado de un documento en la BBDD. "subido" es "En revisión" para la profe.
 * "pendiente" = todavía no ha subido nada.
 */
export type EstadoDocumento = 'pendiente' | 'subido' | 'validado' | 'rechazado'

export type EstadoTarea = 'hecha' | 'en_curso' | 'pendiente'

export interface PerfilDemo {
  profe_id: string
  codigo: string
  programa: Programa
  programa_texto: string
  paso_actual_orden: number | null
  paso_actual_nombre: string | null
  total_pasos: number
}

export interface Recurso {
  id: number
  tipo: 'video' | 'enlace' | 'material'
  titulo: string
  url: string
  /** Texto corto para la etiqueta: "Vídeo · 4 min", "PDF", "Enlace". */
  detalle: string
}

export interface Tarea {
  id: number
  titulo: string
  estado: EstadoTarea
  nota: string | null
}

/** Un documento que pide un paso (un paso puede pedir varios, o ninguno). */
export interface DocumentoPaso {
  id: number
  titulo: string
  obligatorio: boolean
  estado: EstadoDocumento
  /** Solo si ya se ha subido algo. */
  nombre_fichero: string | null
  /** Momento de la última subida. ISO 8601. */
  subido_en: string | null
}

export interface Paso {
  id: number
  orden: number
  nombre: string
  descripcion: string
  depende_de: DependeDe[]
  /** Cómo se lo decimos a la profe: "el Teaching Council", "la profe y el equipo". */
  depende_de_texto: string
  estado: EstadoPaso
  /** Día en que ocurrió de verdad (lo elige la profe). AAAA-MM-DD. */
  fecha_real: string | null
  /** Momento en que se apuntó en la app. ISO 8601. */
  fecha_registro: string | null
  /** Día en que empezó el paso (fin del anterior o fecha de alta). AAAA-MM-DD. */
  inicio: string | null
  documentos: DocumentoPaso[]
  siguiente_accion: string
  recursos: Recurso[]
  tareas: Tarea[]
}

export interface VoyBien {
  dias_en_paso: number
  /** Duración habitual del paso, en días. */
  rango_normal: { desde: number; hasta: number }
  /** A partir de aquí se considera parado (p90). */
  limite_parado: number
  estado: EstadoSemaforo
}

export interface Tracker {
  profe_id: string
  codigo: string
  /** Solo para el saludo de la propia profe. */
  nombre_visible: string
  programa: Programa
  programa_texto: string
  pasos: Paso[]
  voy_bien: VoyBien | null
}

export interface AvisoAyuda {
  paso_orden: number | null
  paso_nombre: string | null
  canal: 'email'
}
