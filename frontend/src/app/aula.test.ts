import { describe, expect, it } from 'vitest'
import { crearClienteMock } from '../api/mock'
import { hoyISO } from '../fechas'
import { profesSemilla } from '../mocks/perfiles'
import { profeInventada } from '../test/profeInventada'
import { pasosAula, textoRecursos } from './aula'

const cliente = () => crearClienteMock([...profesSemilla, profeInventada], 0)

describe('qué paso se ve arriba en el Aula', () => {
  it.each([...profesSemilla, profeInventada].map((s) => [s.programa_texto, s.profe_id]))(
    '%s: por defecto, el paso en el que está; los demás debajo, en orden',
    async (_texto, profeId) => {
      const { pasos } = await cliente().obtenerTracker(profeId)
      const { principal, otros } = pasosAula(pasos)
      expect(principal?.estado).toBe('en_curso')
      expect(otros).toHaveLength(pasos.length - 1)
      expect(otros.map((p) => p.orden)).toEqual(pasos.filter((p) => p !== principal).map((p) => p.orden))
    },
  )

  it('si se pide otro paso en la URL, ese va arriba', async () => {
    const { pasos } = await cliente().obtenerTracker('demo-primaria')
    const { principal, otros } = pasosAula(pasos, String(pasos[4].id))
    expect(principal).toBe(pasos[4])
    expect(otros).not.toContain(pasos[4])
  })

  it('si el paso de la URL no existe, vuelve al paso actual', async () => {
    const { pasos } = await cliente().obtenerTracker('demo-primaria')
    expect(pasosAula(pasos, '999999').principal?.estado).toBe('en_curso')
  })

  it('si ya terminó todos los pasos, enseña el último', async () => {
    const c = cliente()
    for (const id of [9002, 9003, 9004]) await c.marcarPasoHecho(profeInventada.profe_id, id, hoyISO())
    const { pasos } = await c.obtenerTracker(profeInventada.profe_id)
    expect(pasosAula(pasos).principal).toBe(pasos.at(-1))
  })
})

describe('contador de recursos', () => {
  it('escribe bien el singular, el plural y el cero', () => {
    expect(textoRecursos(0)).toBe('Sin recursos todavía')
    expect(textoRecursos(1)).toBe('1 recurso')
    expect(textoRecursos(4)).toBe('4 recursos')
  })
})
