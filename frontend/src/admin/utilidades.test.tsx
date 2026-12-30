/** Formatos del panel, sesión de demo y carga de datos. */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { documento, Fallo, simularApi } from '../test/adminFalso'
import { cerrarSesionAdmin, guardarSesionAdmin, leerSesionAdmin } from './sesionAdmin'
import { abrirDocumento, dias, fecha, textoPrograma, usePeticion } from './utilidades'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('formatos', () => {
  it('días: singular, plural, cero y sin dato', () => {
    expect([1, 5, 0, null].map(dias)).toEqual(['1 día', '5 días', '0 días', '—'])
  })
  it('programa: los conocidos con su tilde y los nuevos tal cual (R5)', () => {
    expect(['creche', 'universidad'].map(textoPrograma)).toEqual(['Crèche', 'Universidad'])
  })
  it('fecha en español y guion si no hay', () => {
    expect(fecha('2026-12-21T10:00:00Z')).toBe('21 dic 2026')
    expect(fecha(null)).toBe('—')
  })
})

it('la sesión de demo solo guarda el id, nada más', () => {
  guardarSesionAdmin(12)
  expect({ ...localStorage }).toEqual({ pn_demo_equipo_id: '12' })
  expect(leerSesionAdmin()).toBe('12')
  cerrarSesionAdmin()
  expect(localStorage).toHaveLength(0)
})

describe('usePeticion', () => {
  it('carga, enseña el error y se recupera al reintentar', async () => {
    const cargar = vi.fn().mockRejectedValueOnce(new Error('Se ha caído')).mockResolvedValue('datos')
    const { result } = renderHook(() => usePeticion(cargar, []))
    expect(result.current.cargando).toBe(true)
    await waitFor(() => expect(result.current.error).toBe('Se ha caído'))
    act(() => result.current.recargar())
    await waitFor(() => expect(result.current.datos).toBe('datos'))
    expect(result.current.error).toBeNull()
  })

  it('una respuesta antigua que llega tarde no pisa a la nueva', async () => {
    const resolver: Record<string, (v: string) => void> = {}
    const { result, rerender } = renderHook(
      ({ id }) => usePeticion(() => new Promise<string>((r) => (resolver[id] = r)), [id]),
      { initialProps: { id: 'a' } },
    )
    rerender({ id: 'b' })
    await act(async () => resolver.b('nueva'))
    await act(async () => resolver.a('antigua'))
    expect(result.current.datos).toBe('nueva')
  })
})

describe('abrirDocumento', () => {
  it('abre la URL firmada en otra pestaña', async () => {
    simularApi({ 'GET /admin/documentos/doc-1/url': { url: 'https://example.com/firmada' } })
    const ventana = { location: { href: '' }, close: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window)
    await abrirDocumento(documento().id)
    expect(ventana.location.href).toBe('https://example.com/firmada')
  })
  it('si falla, cierra la pestaña vacía y avisa', async () => {
    simularApi({ 'GET /admin/documentos/doc-1/url': new Fallo(404, 'No existe.') })
    const ventana = { location: { href: '' }, close: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window)
    const avisar = vi.spyOn(window, 'alert').mockImplementation(() => {})
    await abrirDocumento('doc-1')
    expect(ventana.close).toHaveBeenCalled()
    expect(avisar).toHaveBeenCalledWith('No existe.')
  })
})
