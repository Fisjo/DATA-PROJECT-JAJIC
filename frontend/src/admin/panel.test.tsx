/** Pantallas del panel del equipo contra una API falsa: qué se ve y qué se manda. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  admin, config, documento, equipo, Fallo, ficha, fila, pagina, pasoCurso, resumen, ruta, simularApi, type Respuestas,
} from '../test/adminFalso'
import { Admin } from './Admin'
import { guardarSesionAdmin, leerSesionAdmin } from './sesionAdmin'

const comunes: Respuestas = {
  'GET /demo/usuarios-equipo': [admin, equipo],
  'GET /admin/yo': admin,
  'GET /admin/config': config,
  'GET /admin/resumen': resumen,
  'GET /admin/metricas/duraciones': [],
  'GET /admin/programas': [{ id: 3, nombre: 'creche' }],
  'GET /admin/rutas': [ruta],
  'GET /admin/rutas/7': ruta,
  'GET /admin/rutas/7/pasos': [pasoCurso(71, 1, 'Aprender a silbar'), pasoCurso(72, 2, 'Contar ovejas')],
  'GET /admin/profes': pagina([fila()]),
  'GET /admin/profes/id-f901': ficha,
  'GET /admin/documentos': [documento()],
  'GET /admin/documentos/doc-1/url': { url: 'https://example.com/doc' },
}

function abrir(url: string, respuestas: Respuestas = {}) {
  const api = simularApi({ ...comunes, ...respuestas })
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin/*" element={<Admin />} />
      </Routes>
    </MemoryRouter>,
  )
  return api
}

const pulsar = async (nombre: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name: nombre }))
const escribir = async (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(await screen.findByLabelText(etiqueta), { target: { value: valor } })

beforeEach(() => guardarSesionAdmin(1))
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('acceso', () => {
  it.each(['/admin', '/admin/profes', '/admin/profes/id-f901', '/admin/alta', '/admin/cursos', '/admin/documentos'])(
    'sin sesión, %s lleva al login y no pide ningún dato',
    async (url) => {
      localStorage.clear()
      const api = abrir(url)
      await screen.findByText(admin.email)
      expect(api.peticiones.map((p) => p.ruta)).toEqual(['/demo/usuarios-equipo'])
    },
  )

  it('al elegir un usuario entra al panel con él', async () => {
    localStorage.clear()
    abrir('/admin/login')
    await pulsar(new RegExp(equipo.email))
    await screen.findByRole('heading', { level: 1, name: 'Resumen' })
    expect(leerSesionAdmin()).toBe('2')
  })

  it('si la API ya no reconoce la sesión (401), la borra y vuelve al login', async () => {
    abrir('/admin', { 'GET /admin/yo': new Fallo(401, 'Ese usuario del equipo no existe.') })
    await screen.findByText(/elige con qué usuario/)
    expect(leerSesionAdmin()).toBeNull()
  })

  it('si la API está caída no echa a nadie: enseña el error', async () => {
    abrir('/admin', { 'GET /admin/yo': new Fallo(500, 'Base de datos caída') })
    expect((await screen.findAllByText('Base de datos caída')).length).toBeGreaterThan(0)
    expect(leerSesionAdmin()).toBe('1')
  })
})

describe('resumen', () => {
  it('pinta los números de la API', async () => {
    abrir('/admin')
    const enlace = await screen.findByRole('link', { name: /Documentos por revisar/ })
    expect(enlace.textContent).toContain('9')
    expect(enlace.getAttribute('href')).toBe('/admin/documentos')
  })

  it('los recordatorios piden confirmación: cancelar no manda nada', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const api = abrir('/admin', { 'POST /admin/recordatorios': { enviados: 6, codigos: [] } })
    await screen.findByRole('link', { name: /Documentos por revisar/ })
    await pulsar(/Recordar/)
    expect(api.de('POST /admin/recordatorios')).toHaveLength(0)
    confirmar.mockReturnValue(true)
    await pulsar(/Recordar/)
    await screen.findByText(/enviado a 6 profes/)
  })
})

describe('profes', () => {
  it('lista con enlace a la ficha, y los filtros de la URL llegan a la API', async () => {
    const api = abrir('/admin/profes?semaforo=parado&estado=activa&pagina=2')
    expect((await screen.findByRole('link', { name: 'F901' })).getAttribute('href')).toBe('/admin/profes/id-f901')
    expect(Object.fromEntries(api.de('GET /admin/profes')[0].params)).toMatchObject({
      semaforo: 'parado', estado: 'activa', pagina: '2',
    })
  })

  it('cambiar un filtro vuelve a la primera página', async () => {
    const api = abrir('/admin/profes?pagina=3', { 'GET /admin/profes': pagina([fila()], 100, 3) })
    await screen.findByRole('link', { name: 'F901' })
    await escribir('Estado', 'baja')
    await waitFor(() => expect(api.de('GET /admin/profes')).toHaveLength(2))
    const params = api.de('GET /admin/profes')[1].params
    expect([params.get('estado'), params.get('pagina')]).toEqual(['baja', '1'])
  })

  it('sin resultados lo dice, y un error se puede reintentar', async () => {
    let intentos = 0
    abrir('/admin/profes', {
      'GET /admin/profes': () => (++intentos === 1 ? new Fallo(500, 'Consulta fallida') : pagina([])),
    })
    await screen.findByText('Consulta fallida')
    await pulsar('Reintentar')
    await screen.findByText('No hay profes con estos filtros.')
  })
})

describe('ficha', () => {
  it('los datos personales solo se ven en su pestaña', async () => {
    abrir('/admin/profes/id-f901')
    await screen.findByText(/Contar ovejas/, { selector: 'strong' })
    expect(screen.queryByDisplayValue(ficha.datos_personales.email)).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'Datos personales' }))
    screen.getByDisplayValue(ficha.datos_personales.email)
  })

  it('marcar un paso como hecho pide confirmación', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const clave = 'POST /admin/profes/id-f901/pasos/72/hecho'
    const api = abrir('/admin/profes/id-f901', { [clave]: { mensaje: 'ok' } })
    await pulsar('Marcar como hecho')
    expect(api.de(clave)).toHaveLength(0)
    confirmar.mockReturnValue(true)
    await pulsar('Marcar como hecho')
    await waitFor(() => expect(api.de(clave)).toHaveLength(1))
  })

  it('una interacción necesita motivo y manda la nota limpia', async () => {
    const clave = 'POST /admin/profes/id-f901/interacciones'
    const api = abrir('/admin/profes/id-f901', { [clave]: { mensaje: 'ok' } })
    const boton = await screen.findByRole<HTMLButtonElement>('button', { name: 'Registrar' })
    expect(boton.disabled).toBe(true)
    await screen.findByRole('option', { name: 'Seguimiento' })
    await escribir('Motivo', 'seguimiento')
    await escribir(/Nota corta/, '  va bien  ')
    fireEvent.click(boton)
    await waitFor(() =>
      expect(api.de(clave)[0]?.cuerpo).toEqual({ canal: 'whatsapp', categoria: 'seguimiento', nota: 'va bien' }),
    )
  })
})

describe('alta', () => {
  async function hastaElResumen() {
    await pulsar('Continuar')
    await escribir('Nombre y apellidos', ' Persona Inventada ')
    await escribir('Email', 'nueva.inventada@example.com')
    await pulsar('Continuar')
    await screen.findByRole('option', { name: 'Crèche' })
    await escribir('Programa', '3')
    fireEvent.click(await screen.findByLabelText('1. Aprender a silbar'))
    await pulsar('Continuar')
  }

  it('recorre el asistente y manda la profe con su punto de partida', async () => {
    const api = abrir('/admin/alta', {
      'POST /admin/usuarios': {
        tipo: 'profe', id: 'id-nueva', codigo: 'P0001', credenciales: { estado: 'pendiente', mensaje: 'Pendiente' },
      },
    })
    await hastaElResumen()
    screen.getByText('2. Contar ovejas') // empieza en el primer paso sin marcar
    await pulsar('Dar de alta')
    await screen.findByText(/P0001/)
    expect(api.de('POST /admin/usuarios')[0].cuerpo).toEqual({
      tipo: 'profe', nombre: 'Persona Inventada', email: 'nueva.inventada@example.com', telefono: null, ruta_id: 7,
      formulario_inicial: {}, notas_llamada: null, pasos_hechos: [71],
    })
    expect(JSON.stringify({ ...localStorage })).not.toContain('nueva.inventada')
  })

  it('si el email ya existe enseña el error y no pierde lo escrito', async () => {
    abrir('/admin/alta', { 'POST /admin/usuarios': new Fallo(409, 'Ya hay otra profe con ese email.') })
    await hastaElResumen()
    await pulsar('Dar de alta')
    await screen.findByText('Ya hay otra profe con ese email.')
    screen.getByText('nueva.inventada@example.com')
  })

  it('quien no es admin no puede dar de alta al equipo', async () => {
    abrir('/admin/alta', { 'GET /admin/yo': equipo })
    expect((await screen.findByRole<HTMLButtonElement>('radio', { name: /^Equipo/ })).disabled).toBe(true)
  })
})

describe('documentos', () => {
  const clave = 'PATCH /admin/documentos/doc-1'

  it('validar', async () => {
    const api = abrir('/admin/documentos', { [clave]: { mensaje: 'Documento validado.' } })
    await pulsar(/^Validar/)
    await screen.findByText('Documento validado.')
    expect(api.de(clave)[0].cuerpo).toEqual({ estado: 'validado', motivo: null })
  })

  it('rechazar exige un motivo', async () => {
    const api = abrir('/admin/documentos', { [clave]: { mensaje: 'Documento rechazado.' } })
    await pulsar('Rechazar…')
    const boton = screen.getByRole<HTMLButtonElement>('button', { name: 'Rechazar documento' })
    await escribir(/Motivo del rechazo/, '   ')
    expect(boton.disabled).toBe(true)
    await escribir(/Motivo del rechazo/, 'Está borroso')
    fireEvent.click(boton)
    await screen.findByText('Documento rechazado.')
    expect(api.de(clave)[0].cuerpo).toEqual({ estado: 'rechazado', motivo: 'Está borroso' })
  })
})

describe('cursos', () => {
  it('bajar un paso manda el orden completo, y no se puede salir de la lista', async () => {
    const clave = 'POST /admin/rutas/7/pasos/reordenar'
    const api = abrir('/admin/cursos/7', {
      [clave]: [pasoCurso(72, 1, 'Contar ovejas'), pasoCurso(71, 2, 'Aprender a silbar')],
    })
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'Subir «Aprender a silbar»' })).disabled).toBe(true)
    await pulsar('Bajar «Aprender a silbar»')
    await waitFor(() => expect(api.de(clave)[0]?.cuerpo).toEqual({ paso_ids: [72, 71] }))
    await waitFor(() => {
      const pasos = within(screen.getByRole('list', { name: 'Pasos de la ruta' })).getAllByRole('listitem')
      expect(pasos[0].textContent).toContain('Contar ovejas')
    })
  })

  it('borrar un paso pide confirmación', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const api = abrir('/admin/cursos/7', { 'DELETE /admin/pasos/71': { mensaje: 'ok' } })
    await pulsar('Borrar «Aprender a silbar»')
    expect(api.de('DELETE /admin/pasos/71')).toHaveLength(0)
  })
})
