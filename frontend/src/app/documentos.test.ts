import { describe, expect, it } from 'vitest'
import { crearClienteMock } from '../api/mock'
import type { DocumentoPaso, EstadoPaso, Paso } from '../api/tipos'
import { profesSemilla } from '../mocks/perfiles'
import { estadoVisible, puedeSubir, resumenPapeles } from './documentos'

const doc = (estado: DocumentoPaso['estado']): DocumentoPaso => ({
  id: 1,
  titulo: 'Documento',
  obligatorio: true,
  estado,
  nombre_fichero: estado === 'pendiente' ? null : 'fichero.pdf',
  subido_en: null,
})
const paso = (estado: EstadoPaso) => ({ estado }) as Paso

describe('estado del documento que ve la profe', () => {
  it('"subido" se enseña como "En revisión"', () => {
    expect(estadoVisible(doc('subido'), paso('en_curso'))).toBe('en_revision')
  })

  it('un documento pendiente de un paso futuro "aún no toca"', () => {
    expect(estadoVisible(doc('pendiente'), paso('pendiente'))).toBe('aun_no_toca')
    expect(estadoVisible(doc('pendiente'), paso('en_curso'))).toBe('pendiente')
  })

  it('validado y rechazado se enseñan tal cual', () => {
    expect(estadoVisible(doc('validado'), paso('hecho'))).toBe('validado')
    expect(estadoVisible(doc('rechazado'), paso('hecho'))).toBe('rechazado')
  })
})

describe('cuándo se puede subir', () => {
  it('se puede subir si el paso ya empezó y el documento no está validado', () => {
    expect(puedeSubir(doc('pendiente'), paso('en_curso'))).toBe(true)
    expect(puedeSubir(doc('rechazado'), paso('hecho'))).toBe(true)
    expect(puedeSubir(doc('subido'), paso('en_curso'))).toBe(true)
  })

  it('no se puede subir si está validado o si el paso aún no toca', () => {
    expect(puedeSubir(doc('validado'), paso('hecho'))).toBe(false)
    expect(puedeSubir(doc('pendiente'), paso('pendiente'))).toBe(false)
  })
})

describe('resumen de Papeles', () => {
  const cliente = crearClienteMock(profesSemilla, 0)

  it('primaria (como en el diseño): 2 de 5 validados y 1 en revisión', async () => {
    const r = resumenPapeles((await cliente.obtenerTracker('demo-primaria')).pasos)
    expect(r).toMatchObject({ total: 5, validados: 2, enRevision: 1 })
    expect(r.delPasoActual.map((f) => [f.documento.titulo, f.estado])).toEqual([
      ['Justificante de la solicitud', 'en_revision'],
      ['Garda Vetting', 'pendiente'],
    ])
    expect(r.otros.map((f) => [f.documento.titulo, f.estado])).toEqual([
      ['Pasaporte o DNI', 'validado'],
      ['Título universitario', 'validado'],
      ['Contrato firmado', 'aun_no_toca'],
    ])
  })

  it('secundaria: su paso actual no pide documentos', async () => {
    const r = resumenPapeles((await cliente.obtenerTracker('demo-secundaria')).pasos)
    expect(r.delPasoActual).toEqual([])
    expect(r).toMatchObject({ total: 5, validados: 4, enRevision: 0 })
  })

  it('cuenta igual con cualquier ruta: el total sale de los documentos que pide cada paso', async () => {
    for (const s of profesSemilla) {
      const t = await cliente.obtenerTracker(s.profe_id)
      const total = t.pasos.reduce((n, p) => n + p.documentos.length, 0)
      const r = resumenPapeles(t.pasos)
      expect(r.total).toBe(total)
      expect(r.delPasoActual.length + r.otros.length).toBe(total)
    }
  })
})
