import type { ElementoHistorial } from '../api/tiposAdmin'

export interface GrupoHistorial {
  h: ElementoHistorial
  veces: number
}

/** Junta los accesos seguidos en una sola línea para que se vea lo importante. Queda el más reciente. */
export function agruparAccesos(historial: ElementoHistorial[]): GrupoHistorial[] {
  const grupos: GrupoHistorial[] = []
  for (const h of historial) {
    const ultimo = grupos[grupos.length - 1]
    if (h.tipo === 'login' && ultimo?.h.tipo === 'login') ultimo.veces += 1
    else grupos.push({ h, veces: 1 })
  }
  return grupos
}
