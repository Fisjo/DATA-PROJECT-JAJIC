import { describe, expect, it } from 'vitest'
import { aFechaLocal, diasEntre, fechaAmable, fechaCorta, haceDias, hoyISO } from './fechas'

// vite.config.ts fija la zona horaria Europe/Madrid para los tests.

describe('diasEntre', () => {
  it('cuenta los días entre dos fechas', () => {
    expect(diasEntre('2026-12-01', '2026-12-20')).toBe(19)
    expect(diasEntre('2026-12-20', '2026-12-20')).toBe(0)
  })

  it('nunca da números negativos', () => {
    expect(diasEntre('2026-12-20', '2026-12-01')).toBe(0)
  })

  it('no se equivoca con el cambio de hora (29 de marzo de 2026)', () => {
    expect(diasEntre('2026-03-28', '2026-03-30')).toBe(2)
    expect(diasEntre('2026-10-24', '2026-10-26')).toBe(2)
  })

  it('ignora la hora si la fecha la trae', () => {
    expect(diasEntre('2026-12-01T23:59:00', '2026-12-02T00:01:00')).toBe(1)
  })
})

describe('aFechaLocal', () => {
  it('pasa una hora UTC al día local: las 23:30 UTC ya es el día siguiente en Madrid', () => {
    expect(aFechaLocal('2026-12-20T23:30:00Z')).toBe('2026-12-21')
    expect(aFechaLocal('2026-12-20T10:00:00Z')).toBe('2026-12-20')
  })

  it('deja igual una fecha sin hora', () => {
    expect(aFechaLocal('2026-12-20')).toBe('2026-12-20')
  })
})

describe('hoyISO y haceDias', () => {
  it('haceDias(0) es hoy y haceDias(n) está n días atrás', () => {
    expect(haceDias(0)).toBe(hoyISO())
    expect(diasEntre(haceDias(30), hoyISO())).toBe(30)
  })

  it('usan el formato AAAA-MM-DD', () => {
    expect(hoyISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('fechaCorta y fechaAmable', () => {
  it('escribe la fecha corta en español, sin punto', () => {
    expect(fechaCorta('2026-12-03')).toBe('3 dic')
    expect(fechaCorta('2026-11-15')).toBe('15 nov')
  })

  it('pone "Hoy" delante cuando es hoy', () => {
    expect(fechaAmable(hoyISO())).toBe(`Hoy · ${fechaCorta(hoyISO())}`)
    expect(fechaAmable('2026-12-03')).toBe('3 dic')
  })
})
