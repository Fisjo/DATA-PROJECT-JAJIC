/**
 * API falsa del panel SOLO para los tests: contesta a fetch con datos inventados
 * y apunta cada petición, para comprobar qué se manda y con qué cabeceras.
 */
import { vi } from 'vitest'
import type { ConfigPanel, Documento, FichaProfe, PaginaProfes, ProfeFila, Resumen, Ruta } from '../api/tiposAdmin'

export interface Peticion {
  metodo: string
  ruta: string
  params: URLSearchParams
  usuario: string | null
  cuerpo: unknown
}

export type Respuestas = Record<string, unknown | ((p: Peticion) => unknown)>

/** Respuesta de error de la API: { detail } con su código HTTP. */
export class Fallo {
  estado: number
  detalle: unknown
  constructor(estado: number, detalle: unknown) {
    this.estado = estado
    this.detalle = detalle
  }
}

/** Claves «MÉTODO /ruta» (sin /api ni parámetros). Una petición sin respuesta preparada devuelve 404. */
export function simularApi(respuestas: Respuestas) {
  const peticiones: Peticion[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url, 'http://localhost')
      const p: Peticion = {
        metodo: init.method ?? 'GET',
        ruta: u.pathname.replace(/^\/api/, ''),
        params: u.searchParams,
        usuario: new Headers(init.headers).get('X-Demo-Usuario'),
        cuerpo: typeof init.body === 'string' ? JSON.parse(init.body) : (init.body ?? null),
      }
      peticiones.push(p)
      const preparada = respuestas[`${p.metodo} ${p.ruta}`] ?? new Fallo(404, `Sin respuesta: ${p.metodo} ${p.ruta}`)
      const r = typeof preparada === 'function' ? preparada(p) : preparada
      return r instanceof Fallo
        ? new Response(JSON.stringify({ detail: r.detalle }), { status: r.estado })
        : new Response(JSON.stringify(r), { status: 200 })
    }),
  )
  return {
    peticiones,
    de: (clave: string) => peticiones.filter((p) => `${p.metodo} ${p.ruta}` === clave),
  }
}

export const admin = { id: 1, email: 'admin.test@example.com', rol: 'admin' as const }
export const equipo = { id: 2, email: 'equipo.test@example.com', rol: 'equipo' as const }

export const fila = (cambios: Partial<ProfeFila> = {}): ProfeFila => ({
  id: 'id-f901',
  codigo: 'F901',
  nombre: 'Persona Inventada',
  estado: 'activa',
  programa: 'creche',
  ruta_id: 7,
  ruta: 'Ruta de prueba',
  paso_id: 72,
  paso_orden: 2,
  paso_nombre: 'Contar ovejas',
  total_pasos: 3,
  dias_en_paso: 12,
  ultima_interaccion: '2026-12-01T10:00:00Z',
  dias_sin_interaccion: 20,
  semaforo: 'parado',
  tracker: ['hecho', 'en_curso', 'pendiente'],
  ...cambios,
})

export const pagina = (profes: ProfeFila[], total = profes.length, numero = 1): PaginaProfes => ({
  total,
  pagina: numero,
  por_pagina: 25,
  profes,
})

export const ruta: Ruta = {
  id: 7,
  programa_id: 3,
  programa: 'creche',
  pais: 'IE',
  nombre: 'Ruta de prueba',
  activa: true,
  total_pasos: 2,
  profes: 0,
}

export const pasoCurso = (id: number, orden: number, nombre: string) => ({
  id,
  ruta_id: 7,
  orden,
  nombre,
  descripcion: null,
  dias_esperados: 10,
  requiere_documento: false,
  hito_codigo: null,
  activo: true,
  con_progreso: 0,
  recursos: [],
})

export const documento = (cambios: Partial<Documento> = {}): Documento => ({
  id: 'doc-1',
  profe_id: 'id-f901',
  codigo: 'F901',
  paso_id: 72,
  paso_nombre: 'Contar ovejas',
  tipo: 'titulo',
  tipo_descripcion: 'Título inventado',
  nombre_fichero: 'ficticio.png',
  estado: 'subido',
  motivo_rechazo: null,
  subido_en: '2026-12-01T10:00:00Z',
  ...cambios,
})

export const config: ConfigPanel = {
  vimeo_subida: false,
  max_fichero_mb: 10,
  categorias_interaccion: [{ clave: 'seguimiento', texto: 'Seguimiento' }],
  dias_inactividad: 14,
}

export const ficha: FichaProfe = {
  id: 'id-f901',
  codigo: 'F901',
  estado: 'activa',
  fecha_alta: '2026-10-01',
  programa: 'creche',
  ruta_id: 7,
  ruta: 'Ruta de prueba',
  pais: 'IE',
  semaforo: 'normal',
  dias_en_paso: 5,
  dias_sin_interaccion: 1,
  ultima_interaccion: '2026-12-01T10:00:00Z',
  pasos: [
    {
      paso_id: 72,
      orden: 1,
      nombre: 'Contar ovejas',
      activo: true,
      requiere_documento: false,
      estado: 'en_curso',
      inicio: '2026-12-01T10:00:00Z',
      fin: null,
      completado_por: null,
      dias: 5,
      dias_esperados: 10,
      referencia: { p50: 10, p75: 15, p90: 20, fuente: 'dias_esperados' },
    },
  ],
  documentos: [],
  historial: [],
  datos_personales: {
    nombre: 'Persona Inventada',
    email: 'persona.inventada@example.com',
    telefono: null,
    formulario_inicial: {},
    notas_llamada: null,
  },
}

export const resumen: Resumen = {
  profes_activas: 41,
  inactivas: 6,
  documentos_pendientes: 9,
  altas_mes: 3,
  por_programa: [{ clave: 'creche', texto: 'creche', total: 41 }],
  por_paso: [{ ruta: 'Ruta de prueba', orden: 1, paso: 'Contar ovejas', total: 41 }],
  semaforo: [{ clave: 'normal', texto: 'Normal', total: 41 }],
}
