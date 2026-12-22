/**
 * Contrato del panel del equipo (/admin) con la API FastAPI (/api/admin).
 * Las formas siguen a backend/app/esquemas.py. Programas, rutas y pasos son
 * texto libre que viene de la BBDD (R5): nada de listas cerradas aquí.
 */
import type { EstadoPaso, EstadoSemaforo } from './tipos'

export type EstadoProfe = 'activa' | 'pausada' | 'llegada' | 'baja'
export type EstadoDocumento = 'subido' | 'validado' | 'rechazado'
export type CanalInteraccion = 'whatsapp' | 'email' | 'llamada'

export interface UsuarioEquipo {
  id: number
  email: string
  rol: 'admin' | 'equipo'
}

export interface ProfeFila {
  id: string
  codigo: string
  nombre: string
  estado: EstadoProfe
  programa: string
  ruta_id: number
  ruta: string
  paso_id: number | null
  paso_orden: number | null
  paso_nombre: string | null
  total_pasos: number
  dias_en_paso: number | null
  ultima_interaccion: string
  dias_sin_interaccion: number
  semaforo: EstadoSemaforo | null
  tracker: EstadoPaso[]
}

export interface PaginaProfes {
  total: number
  pagina: number
  por_pagina: number
  profes: ProfeFila[]
}

export interface FiltrosProfes {
  orden?: 'inactividad' | 'codigo' | 'dias_en_paso'
  programa?: number
  ruta?: number
  paso?: number
  semaforo?: EstadoSemaforo
  estado?: EstadoProfe
  q?: string
  pagina?: number
  por_pagina?: number
}

export interface Referencia {
  p50: number
  /** Por encima del p75, el paso va "más lento" (amarillo). */
  p75: number
  /** Por encima del p90, "más largo de lo habitual" (rojo). */
  p90: number
  fuente: 'historico' | 'dias_esperados'
}

export interface PasoProgreso {
  paso_id: number
  orden: number
  nombre: string
  activo: boolean
  requiere_documento: boolean
  estado: EstadoPaso
  inicio: string | null
  fin: string | null
  completado_por: 'profe' | 'admin' | 'documento' | null
  dias: number | null
  dias_esperados: number | null
  referencia: Referencia | null
}

export interface Documento {
  id: string
  profe_id: string
  codigo: string
  paso_id: number | null
  paso_nombre: string | null
  tipo: string
  tipo_descripcion: string | null
  nombre_fichero: string
  estado: EstadoDocumento
  motivo_rechazo: string | null
  subido_en: string
}

export interface ElementoHistorial {
  clase: 'evento' | 'interaccion'
  tipo: string
  texto: string
  ts: string
  autor: string | null
}

export interface DatosPersonales {
  nombre: string
  email: string
  telefono: string | null
  formulario_inicial: Record<string, unknown>
  notas_llamada: string | null
}

export interface FichaProfe {
  id: string
  codigo: string
  estado: EstadoProfe
  fecha_alta: string
  programa: string
  ruta_id: number
  ruta: string
  pais: string
  semaforo: EstadoSemaforo | null
  dias_en_paso: number | null
  dias_sin_interaccion: number
  ultima_interaccion: string
  pasos: PasoProgreso[]
  documentos: Documento[]
  historial: ElementoHistorial[]
  datos_personales: DatosPersonales
}

export interface Programa {
  id: number
  nombre: string
}

export interface Ruta {
  id: number
  programa_id: number
  programa: string
  pais: string
  nombre: string
  activa: boolean
  total_pasos: number
  profes: number
}

export interface Recurso {
  id: number
  paso_id: number
  tipo: 'video' | 'enlace' | 'material'
  titulo: string
  url: string | null
  embed: string | null
  es_fichero: boolean
}

export interface PasoCurso {
  id: number
  ruta_id: number
  orden: number
  nombre: string
  descripcion: string | null
  dias_esperados: number | null
  requiere_documento: boolean
  hito_codigo: string | null
  activo: boolean
  con_progreso: number
  recursos: Recurso[]
}

export interface DatosPaso {
  nombre: string
  descripcion: string | null
  dias_esperados: number | null
  requiere_documento: boolean
  hito_codigo: string | null
}

export interface AltaProfe {
  tipo: 'profe'
  nombre: string
  email: string
  telefono: string | null
  ruta_id: number
  formulario_inicial: Record<string, string>
  notas_llamada: string | null
  pasos_hechos: number[]
}

export interface AltaEquipo {
  tipo: 'equipo'
  email: string
  rol: 'admin' | 'equipo'
}

export interface ResultadoAlta {
  tipo: 'profe' | 'equipo'
  id: string
  codigo: string | null
  credenciales: { estado: 'pendiente'; mensaje: string }
}

export interface Contador {
  clave: string
  texto: string
  total: number
}

export interface Resumen {
  profes_activas: number
  inactivas: number
  documentos_pendientes: number
  altas_mes: number
  por_programa: Contador[]
  por_paso: { ruta: string; orden: number; paso: string; total: number }[]
  semaforo: Contador[]
}

export interface DuracionesRuta {
  ruta_id: number
  ruta: string
  programa: string
  pasos: {
    paso_id: number
    orden: number
    paso: string
    dias_esperados: number | null
    muestra: number
    mediana: number | null
    p90: number | null
  }[]
}

export interface ConfigPanel {
  vimeo_subida: boolean
  max_fichero_mb: number
  categorias_interaccion: { clave: string; texto: string }[]
  dias_inactividad: number
}
