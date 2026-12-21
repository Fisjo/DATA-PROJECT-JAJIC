import { describe, expect, it } from 'vitest'
import type { VoyBien } from '../api/tipos'
import { escalaVoyBien } from './escalaVoyBien'

const datos = (dias: number, desde: number, hasta: number, limite: number): VoyBien => ({
  dias_en_paso: dias,
  rango_normal: { desde, hasta },
  limite_parado: limite,
  estado: 'normal',
})

describe('barra "¿Voy bien?"', () => {
  it('coloca el rango y la marca en su sitio (ejemplo del diseño de primaria)', () => {
    // 75 días, lo normal entre 60 y 120, parado a partir de 150.
    expect(escalaVoyBien(datos(75, 60, 120, 150))).toEqual({
      escala: 150,
      desde: 40,
      hasta: 80,
      marca: 50,
      verDesde: true,
      verHasta: true,
    })
  })

  it('si lleva más días que el límite, la escala crece y la marca queda al final', () => {
    const e = escalaVoyBien(datos(200, 60, 120, 150))
    expect(e.escala).toBe(200)
    expect(e.marca).toBe(100)
    expect(e.hasta).toBe(60)
  })

  it('oculta la etiqueta "desde" si se pisa con el 0', () => {
    const e = escalaVoyBien(datos(2, 3, 50, 100))
    expect(e.verDesde).toBe(false)
    expect(e.verHasta).toBe(true)
  })

  it('oculta la etiqueta "desde" si se pisa con "hasta"', () => {
    expect(escalaVoyBien(datos(40, 40, 45, 100)).verDesde).toBe(false)
  })

  it('oculta la etiqueta "hasta" si se pisa con el final de la escala', () => {
    expect(escalaVoyBien(datos(10, 20, 95, 100)).verHasta).toBe(false)
  })

  it('no se rompe con datos raros (todo a 0)', () => {
    const e = escalaVoyBien(datos(0, 0, 0, 0))
    expect(e.escala).toBe(1)
    expect([e.desde, e.hasta, e.marca]).toEqual([0, 0, 0])
  })
})
