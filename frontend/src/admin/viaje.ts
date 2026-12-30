import type { EtapaViaje } from '../api/tiposAdmin'

/** Geometría y cálculos del gráfico "El viaje" (sin React, para poder probarlos). */

export const ANCHO_ETAPA = 132
export const ALTO_VIAJE = 215
const CENTRO = 92
const ONDA = 26

export interface Punto {
  x: number
  y: number
}

/** Un punto por parada, repartidas a lo ancho y subiendo y bajando como un vuelo. */
export function puntosViaje(paradas: number): Punto[] {
  return Array.from({ length: paradas }, (_, i) => ({
    x: ANCHO_ETAPA * (i + 0.5),
    y: Math.round(CENTRO + (i % 2 === 0 ? ONDA : -ONDA)),
  }))
}

/** Curva suave que pasa por todos los puntos. */
export function trazado(puntos: Punto[]): string {
  return puntos
    .map((p, i) => {
      if (i === 0) return `M${p.x} ${p.y}`
      const medio = (puntos[i - 1].x + p.x) / 2
      return `C${medio} ${puntos[i - 1].y} ${medio} ${p.y} ${p.x} ${p.y}`
    })
    .join(' ')
}

/** El área del círculo crece con el número de profes (radio entre 24 y 42 px). */
export function radio(total: number, max: number): number {
  return total === 0 || max === 0 ? 20 : Math.round(24 + 18 * Math.sqrt(total / max))
}

/** La etapa donde más profes hay paradas; si no hay ninguna, donde más profes hay. */
export function etapaAtascada(etapas: EtapaViaje[]): EtapaViaje | null {
  if (!etapas.length) return null
  return [...etapas].sort((a, b) => b.parado - a.parado || b.total - a.total)[0]
}

/** Arcos del aro (fracción de inicio y de tamaño) de los estados que tienen alguna profe. */
export function arcos(etapa: Pick<EtapaViaje, 'normal' | 'mas_lento' | 'parado'>) {
  const total = etapa.normal + etapa.mas_lento + etapa.parado
  let inicio = 0
  return (['normal', 'mas_lento', 'parado'] as const)
    .filter((estado) => etapa[estado] > 0)
    .map((estado) => {
      const arco = { estado, inicio, tam: etapa[estado] / total }
      inicio += arco.tam
      return arco
    })
}
