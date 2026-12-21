import type { VoyBien } from '../api/tipos'

/** Distancia mínima entre dos etiquetas del eje (en tanto por uno) para que no se pisen. */
const SEPARACION_MINIMA = 0.12

export interface EscalaVoyBien {
  /** Último número del eje: el límite de "parado" o los días que lleva, lo que sea mayor. */
  escala: number
  /** Posiciones en % (0–100) sobre la barra. */
  desde: number
  hasta: number
  marca: number
  /** Si se pintan las etiquetas "desde" y "hasta" del eje. */
  verDesde: boolean
  verHasta: boolean
}

/**
 * Cuenta de la barra "¿Voy bien?". Solo DIBUJA los datos que llegan de la API:
 * no decide si la profe va bien o no (eso es el semáforo, que calcula el backend).
 */
export function escalaVoyBien({ dias_en_paso, rango_normal, limite_parado }: VoyBien): EscalaVoyBien {
  const escala = Math.max(limite_parado, dias_en_paso, 1)
  const pos = (n: number) => Math.min(100, Math.max(0, (n / escala) * 100))
  const separadas = (a: number, b: number) => Math.abs(a - b) / escala >= SEPARACION_MINIMA

  return {
    escala,
    desde: pos(rango_normal.desde),
    hasta: pos(rango_normal.hasta),
    marca: pos(dias_en_paso),
    verDesde: separadas(rango_normal.desde, 0) && separadas(rango_normal.desde, rango_normal.hasta),
    verHasta: separadas(rango_normal.hasta, escala),
  }
}
