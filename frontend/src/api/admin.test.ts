/** Cliente del panel: cabecera de sesión, parámetros y errores en español. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cerrarSesionAdmin, guardarSesionAdmin } from '../admin/sesionAdmin'
import { Fallo, pagina, simularApi } from '../test/adminFalso'
import { adminApi, ErrorApi } from './admin'

beforeEach(() => guardarSesionAdmin(5))
afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

it('manda el usuario de demo en la cabecera, y deja de mandarlo al cerrar sesión', async () => {
  const api = simularApi({ 'GET /admin/programas': [] })
  await adminApi.programas()
  cerrarSesionAdmin()
  await adminApi.programas()
  expect(api.peticiones.map((p) => p.usuario)).toEqual(['5', null])
})

it('solo pone en la URL los filtros con valor, y escapa la búsqueda', async () => {
  const api = simularApi({ 'GET /admin/profes': pagina([]) })
  await adminApi.listarProfes({ q: 'a&estado=baja', programa: undefined, semaforo: 'parado', pagina: 2 })
  expect(Object.fromEntries(api.peticiones[0].params)).toEqual({ q: 'a&estado=baja', semaforo: 'parado', pagina: '2' })
})

it('un material se manda como formulario, sin forzar Content-Type (lo pone el navegador)', async () => {
  const api = simularApi({ 'POST /admin/recursos/fichero': {} })
  await adminApi.subirMaterial(3, 'Guía', new File(['x'], 'guia.pdf'))
  const cuerpo = api.peticiones[0].cuerpo as FormData
  expect([cuerpo.get('paso_id'), cuerpo.get('titulo')]).toEqual(['3', 'Guía'])
  const [, init] = vi.mocked(fetch).mock.calls[0]
  expect(new Headers(init!.headers).has('Content-Type')).toBe(false)
})

describe('errores', () => {
  const error = () => adminApi.yo().then(() => null, (e: ErrorApi) => ({ estado: e.estado, mensaje: e.message }))

  it('enseña el mensaje de la API y conserva el código', async () => {
    simularApi({ 'GET /admin/yo': new Fallo(409, 'Ya hay otra profe con ese email.') })
    expect(await error()).toEqual({ estado: 409, mensaje: 'Ya hay otra profe con ese email.' })
  })

  it('si el detalle no es un texto, no lo vuelca en pantalla', async () => {
    simularApi({ 'GET /admin/yo': new Fallo(422, [{ input: 'persona.inventada@example.com' }]) })
    expect(await error()).toEqual({ estado: 422, mensaje: 'Error 422' })
  })

  it('un 500 que no es JSON da un mensaje entendible', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>Bad gateway</html>', { status: 502 }))
    expect((await error())!.mensaje).toContain('La API no responde')
  })

  it('sin conexión también', async () => {
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))
    expect(await error()).toMatchObject({ estado: 0, mensaje: expect.stringContaining('No hay conexión') })
  })

  it('el CSV avisa si falla en vez de descargar el error', async () => {
    simularApi({ 'GET /admin/profes/export.csv': new Fallo(500, 'x') })
    await expect(adminApi.exportarCsv({})).rejects.toThrow('No se ha podido exportar el CSV.')
  })
})
