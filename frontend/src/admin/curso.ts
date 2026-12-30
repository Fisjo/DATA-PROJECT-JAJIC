import type { CursoNuevo, PasoCurso } from '../api/tiposAdmin'

/** Lógica del creador de cursos (sin React, para poder probarla). */

export interface Etapa {
  clave: string
  nombre: string
  descripcion: string
  dias: number | null
  documento: boolean
  hito: string | null
  /** Etapa de otro curso de la que se copian los vídeos y enlaces. */
  copiar_de: number | null
  recursos: number
}

let siguiente = 0
export function etapaNueva(nombre = ''): Etapa {
  siguiente += 1
  return { clave: `n${siguiente}`, nombre, descripcion: '', dias: null, documento: false, hito: null, copiar_de: null, recursos: 0 }
}

/** Etapas de un curso existente como punto de partida de otro. Los ficheros subidos no se copian. */
export function etapasDesde(pasos: PasoCurso[]): Etapa[] {
  return pasos
    .filter((p) => p.activo)
    .map((p) => {
      const recursos = p.recursos.filter((r) => !r.es_fichero).length
      return {
        ...etapaNueva(p.nombre),
        descripcion: p.descripcion ?? '',
        dias: p.dias_esperados,
        documento: p.requiere_documento,
        hito: p.hito_codigo,
        copiar_de: recursos ? p.id : null,
        recursos,
      }
    })
}

export function mover<T>(lista: T[], desde: number, hasta: number): T[] {
  const copia = [...lista]
  const [x] = copia.splice(desde, 1)
  copia.splice(hasta, 0, x)
  return copia
}

export const totalDias = (dias: (number | null)[]) => dias.reduce<number>((s, d) => s + (d ?? 0), 0)

/** 95 → 'unos 3 meses'. Para que el equipo vea si el curso tiene sentido. */
export function duracionTexto(dias: number): string {
  if (dias < 45) return `${dias} días`
  return `unos ${Math.round(dias / 30)} meses`
}

/** Qué falta para poder crear el curso, o null si está listo. */
export function falta(programa: string, nombre: string, pais: string, etapas: Etapa[]): string | null {
  if (!programa.trim()) return 'Elige para qué tipo de profe es.'
  if (!/^[A-Z]{2}$/.test(pais)) return 'Elige el país.'
  if (!nombre.trim()) return 'Ponle un nombre al curso.'
  if (!etapas.length) return 'Añade al menos una etapa.'
  if (etapas.some((e) => !e.nombre.trim())) return 'Hay alguna etapa sin nombre.'
  return null
}

export const pasosParaApi = (etapas: Etapa[]): CursoNuevo['pasos'] =>
  etapas.map((e) => ({
    nombre: e.nombre.trim(),
    descripcion: e.descripcion.trim() || null,
    dias_esperados: e.dias,
    requiere_documento: e.documento,
    hito_codigo: e.hito,
    copiar_recursos_de: e.copiar_de,
  }))
