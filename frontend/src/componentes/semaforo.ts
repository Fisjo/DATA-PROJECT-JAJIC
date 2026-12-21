import type { EstadoSemaforo } from '../api/tipos'

/** Textos y colores del semáforo: los mismos para la profe (/app) y para el equipo (/admin). */
export const SEMAFORO: Record<EstadoSemaforo, { texto: string; clase: string }> = {
  normal: { texto: 'Dentro de lo normal', clase: 'bg-salvia-claro text-salvia-oscuro' },
 feat/admin-gestion
  mas_lento: { texto: 'Va un poco más lento', clase: 'bg-ambar-claro text-ambar-oscuro' },
  parado: { texto: 'Más largo de lo habitual', clase: 'bg-coral-claro text-coral-oscuro' },
}
