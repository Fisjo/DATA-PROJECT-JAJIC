import type { Paso } from '../api/tipos'

export interface PasosAula {
  /** El paso cuyos recursos se ven arriba. */
  principal: Paso | null
  /** Los demás pasos, en el orden de la ruta. */
  otros: Paso[]
}

/**
 * Qué paso se enseña arriba en el Aula: el que se ha pedido en la URL; si no,
 * el paso en el que está la profe; y si ya terminó, el último.
 */
export function pasosAula(pasos: Paso[], pasoId?: string): PasosAula {
  const principal =
    pasos.find((p) => String(p.id) === pasoId) ??
    pasos.find((p) => p.estado === 'en_curso') ??
    pasos.at(-1) ??
    null
  return { principal, otros: pasos.filter((p) => p !== principal) }
}

export function textoRecursos(n: number): string {
  if (n === 0) return 'Sin recursos todavía'
  return n === 1 ? '1 recurso' : `${n} recursos`
}
