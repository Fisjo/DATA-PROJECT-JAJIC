/**
 * Cliente del panel del equipo: fetch a /api/admin (en local, Vite lo pasa a la API en :8000).
 * Login de demo: el id del usuario del equipo va en la cabecera X-Demo-Usuario (hasta F4.1).
 */
import { leerSesionAdmin } from '../admin/sesionAdmin'
import type {
  AltaEquipo,
  AltaProfe,
  CanalInteraccion,
  ConfigPanel,
  DatosPaso,
  DatosPersonales,
  Documento,
  DuracionesRuta,
  EstadoDocumento,
  EstadoProfe,
  FichaProfe,
  FiltrosProfes,
  PaginaProfes,
  PasoCurso,
  Programa,
  Recurso,
  Resumen,
  ResultadoAlta,
  Ruta,
  UsuarioEquipo,
} from './tiposAdmin'

export class ErrorApi extends Error {
  estado: number
  constructor(estado: number, mensaje: string) {
    super(mensaje)
    this.estado = estado
  }
}

function cabeceras(extra?: HeadersInit): Headers {
  const h = new Headers(extra)
  const id = leerSesionAdmin()
  if (id) h.set('X-Demo-Usuario', id)
  return h
}

async function pedir<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api${ruta}`, { ...init, headers: cabeceras(init.headers) })
  } catch {
    throw new ErrorApi(0, 'No hay conexión con la API. ¿Está arrancada en el puerto 8000?')
  }
  if (!r.ok) {
    let mensaje = `Error ${r.status}`
    try {
      const cuerpo = await r.json()
      if (typeof cuerpo.detail === 'string') mensaje = cuerpo.detail
    } catch {
      if (r.status >= 500) mensaje = 'La API no responde. ¿Está arrancada y con la base de datos levantada?'
    }
    throw new ErrorApi(r.status, mensaje)
  }
  return (await r.json()) as T
}

const json = (metodo: string, cuerpo: unknown): RequestInit => ({
  method: metodo,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
})

function query(params: object): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const adminApi = {
  usuariosDemo: () => pedir<UsuarioEquipo[]>('/demo/usuarios-equipo'),
  yo: () => pedir<UsuarioEquipo>('/admin/yo'),
  config: () => pedir<ConfigPanel>('/admin/config'),

  // Profes
  listarProfes: (f: FiltrosProfes) => pedir<PaginaProfes>(`/admin/profes${query(f)}`),
  ficha: (id: string) => pedir<FichaProfe>(`/admin/profes/${id}`),
  editarProfe: (id: string, cambios: Partial<DatosPersonales> & { estado?: EstadoProfe }) =>
    pedir<{ mensaje: string }>(`/admin/profes/${id}`, json('PATCH', cambios)),
  marcarPasoHecho: (id: string, pasoId: number) =>
    pedir<{ mensaje: string }>(`/admin/profes/${id}/pasos/${pasoId}/hecho`, { method: 'POST' }),
  registrarInteraccion: (id: string, datos: { canal: CanalInteraccion; categoria: string; nota: string | null }) =>
    pedir<{ mensaje: string }>(`/admin/profes/${id}/interacciones`, json('POST', datos)),
  enviarRecordatorios: (datos: { profe_ids?: string[]; dias_minimos?: number }) =>
    pedir<{ enviados: number; codigos: string[] }>('/admin/recordatorios', json('POST', datos)),
  async exportarCsv(f: Omit<FiltrosProfes, 'q' | 'pagina' | 'por_pagina' | 'orden'>): Promise<Blob> {
    const r = await fetch(`/api/admin/profes/export.csv${query(f)}`, { headers: cabeceras() })
    if (!r.ok) throw new ErrorApi(r.status, 'No se ha podido exportar el CSV.')
    return r.blob()
  },

  // Alta
  alta: (datos: AltaProfe | AltaEquipo) => pedir<ResultadoAlta>('/admin/usuarios', json('POST', datos)),

  // Resumen y métricas
  resumen: () => pedir<Resumen>('/admin/resumen'),
  duraciones: () => pedir<DuracionesRuta[]>('/admin/metricas/duraciones'),

  // Cursos
  programas: () => pedir<Programa[]>('/admin/programas'),
  crearPrograma: (nombre: string) => pedir<Programa>('/admin/programas', json('POST', { nombre })),
  rutas: () => pedir<Ruta[]>('/admin/rutas'),
  ruta: (id: number) => pedir<Ruta>(`/admin/rutas/${id}`),
  crearRuta: (datos: { programa_id: number; pais: string; nombre: string }) =>
    pedir<Ruta>('/admin/rutas', json('POST', datos)),
  editarRuta: (id: number, datos: { nombre?: string; pais?: string; activa?: boolean }) =>
    pedir<Ruta>(`/admin/rutas/${id}`, json('PATCH', datos)),
  pasos: (rutaId: number) => pedir<PasoCurso[]>(`/admin/rutas/${rutaId}/pasos`),
  crearPaso: (rutaId: number, datos: DatosPaso) => pedir<PasoCurso>(`/admin/rutas/${rutaId}/pasos`, json('POST', datos)),
  editarPaso: (pasoId: number, datos: Partial<DatosPaso> & { activo?: boolean }) =>
    pedir<PasoCurso>(`/admin/pasos/${pasoId}`, json('PATCH', datos)),
  borrarPaso: (pasoId: number) => pedir<{ mensaje: string }>(`/admin/pasos/${pasoId}`, { method: 'DELETE' }),
  reordenar: (rutaId: number, pasoIds: number[]) =>
    pedir<PasoCurso[]>(`/admin/rutas/${rutaId}/pasos/reordenar`, json('POST', { paso_ids: pasoIds })),
  crearRecurso: (pasoId: number, datos: { tipo: 'video' | 'enlace'; titulo: string; url: string }) =>
    pedir<Recurso>(`/admin/pasos/${pasoId}/recursos`, json('POST', datos)),
  borrarRecurso: (id: number) => pedir<{ mensaje: string }>(`/admin/recursos/${id}`, { method: 'DELETE' }),
  urlRecurso: (id: number) => pedir<{ url: string }>(`/admin/recursos/${id}/url`),
  subirMaterial: (pasoId: number, titulo: string, fichero: File) => {
    const f = new FormData()
    f.set('paso_id', String(pasoId))
    f.set('titulo', titulo)
    f.set('fichero', fichero)
    return pedir<Recurso>('/admin/recursos/fichero', { method: 'POST', body: f })
  },
  subirVimeo: (pasoId: number, titulo: string, fichero: File) => {
    const f = new FormData()
    f.set('paso_id', String(pasoId))
    f.set('titulo', titulo)
    f.set('fichero', fichero)
    return pedir<Recurso>('/admin/recursos/vimeo', { method: 'POST', body: f })
  },

  // Documentos
  documentos: (estado: EstadoDocumento = 'subido') => pedir<Documento[]>(`/admin/documentos${query({ estado })}`),
  revisarDocumento: (id: string, estado: 'validado' | 'rechazado', motivo?: string) =>
    pedir<{ mensaje: string }>(`/admin/documentos/${id}`, json('PATCH', { estado, motivo: motivo || null })),
  urlDocumento: (id: string) => pedir<{ url: string }>(`/admin/documentos/${id}/url`),
}

