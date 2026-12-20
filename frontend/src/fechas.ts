/** Utilidades de fechas sin hora (AAAA-MM-DD), en hora local. */

function aFecha(iso: string): Date {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(a, m - 1, d)
}

function aISO(fecha: Date): string {
  const a = fecha.getFullYear()
  const m = String(fecha.getMonth() + 1).padStart(2, '0')
  const d = String(fecha.getDate()).padStart(2, '0')
  return `${a}-${m}-${d}`
}

/**
 * Día local (AAAA-MM-DD) de una fecha con hora en ISO 8601 ("2026-12-20T23:30:00Z").
 * Si ya es solo una fecha, la devuelve tal cual.
 */
export function aFechaLocal(isoConHora: string): string {
  return isoConHora.length <= 10 ? isoConHora : aISO(new Date(isoConHora))
}

export function hoyISO(): string {
  return aISO(new Date())
}

export function haceDias(dias: number): string {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() - dias)
  return aISO(fecha)
}

export function diasEntre(desde: string, hasta: string): number {
  const ms = aFecha(hasta).getTime() - aFecha(desde).getTime()
  return Math.max(0, Math.round(ms / 86_400_000))
}

const formatoCorto = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })

/** "12 sept" */
export function fechaCorta(iso: string): string {
  return formatoCorto.format(aFecha(iso)).replace('.', '')
}

/** "Hoy · 19 dic" o "12 sept" */
export function fechaAmable(iso: string): string {
  return iso === hoyISO() ? `Hoy · ${fechaCorta(iso)}` : fechaCorta(iso)
}
