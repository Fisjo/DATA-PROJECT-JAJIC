/**
 * Las pantallas pintan los pasos, sus nombres, el total, los recursos y los
 * documentos a partir de los datos (R5).
 * Se prueban con las 3 profes de demo y con una ruta inventada de 4 pasos:
 * si alguna pantalla tuviera un paso o un "6" escrito a mano, estos tests fallarían.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearClienteMock } from '../../api/mock'
import type { Tracker } from '../../api/tipos'
import { profesSemilla } from '../../mocks/perfiles'
import { profeInventada } from '../../test/profeInventada'
import { TrackerContext } from '../contexto'
import { resumenPapeles } from '../documentos'
import { Aula } from './Aula'
import { Camino } from './Camino'
import { Inicio } from './Inicio'
import { Papeles } from './Papeles'

afterEach(cleanup)

const todas = [...profesSemilla, profeInventada]
const cliente = crearClienteMock(todas, 0)

function pintar(pantalla: React.ReactNode, tracker: Tracker, subirDocumento = async () => {}) {
  const pasoActual = tracker.pasos.find((p) => p.estado === 'en_curso') ?? null
  const noUsado = async () => {}
  render(
    <MemoryRouter>
      <TrackerContext.Provider
        value={{
          tracker,
          pasoActual,
          marcarHecho: noUsado,
          subirDocumento,
          pedirAyuda: async () => ({ paso_orden: null, paso_nombre: null, canal: 'email' }),
          salir: () => {},
        }}
      >
        {pantalla}
      </TrackerContext.Provider>
    </MemoryRouter>,
  )
  return pasoActual!
}

describe.each(todas.map((s) => [s.programa_texto, s.profe_id]))('%s', (_texto, profeId) => {
  it('Mi proceso: título "Paso N de total", tareas del paso y "¿Voy bien?" salen de los datos', async () => {
    const tracker = await cliente.obtenerTracker(profeId)
    const actual = pintar(<Inicio />, tracker)

    screen.getByRole('heading', {
      level: 1,
      name: `Paso ${actual.orden} de ${tracker.pasos.length} · ${actual.nombre}`,
    })
    screen.getByText(`Hola, ${tracker.nombre_visible} · ${tracker.programa_texto}`)
    screen.getByText(actual.siguiente_accion)
    for (const tarea of actual.tareas) screen.getByText(tarea.titulo)
    screen.getByText(`${tracker.voy_bien!.dias_en_paso} días`)
    screen.getByText(actual.depende_de_texto)
    expect(screen.getByRole('link', { name: 'Ver todos mis pasos' }).getAttribute('href')).toBe('/app/camino')
  })

  it('Mi proceso: aunque el paso actual no tenga tareas, se puede ir a Mi camino', async () => {
    const tracker = await cliente.obtenerTracker(profeId)
    const sinTareas = { ...tracker, pasos: tracker.pasos.map((p) => ({ ...p, tareas: [] })) }
    pintar(<Inicio />, sinTareas)

    expect(screen.queryByText('Esta fase')).toBeNull()
    expect(screen.getByRole('link', { name: 'Ver todos mis pasos' }).getAttribute('href')).toBe('/app/camino')
  })

  it('Mi camino: todos los pasos en orden, con el total y el paso actual marcado', async () => {
    const tracker = await cliente.obtenerTracker(profeId)
    const actual = pintar(<Camino />, tracker)
    const hechos = tracker.pasos.filter((p) => p.estado === 'hecho').length

    screen.getByText(`${hechos} de ${tracker.pasos.length} pasos hechos`)
    const enlaces = within(screen.getByRole('list')).getAllByRole('link')
    expect(enlaces).toHaveLength(tracker.pasos.length)
    tracker.pasos.forEach((paso, i) => {
      expect(enlaces[i].textContent).toContain(`${paso.orden}. ${paso.nombre}`)
      expect(enlaces[i].getAttribute('href')).toBe(`/app/paso/${paso.id}`)
    })
    const marcado = enlaces.filter((a) => a.getAttribute('aria-current') === 'step')
    expect(marcado).toHaveLength(1)
    expect(marcado[0].textContent).toContain(`Estás aquí · Depende de: ${actual.depende_de_texto}`)
  })

  it('Aula: arriba los recursos del paso actual y debajo los demás pasos con su nº de recursos', async () => {
    const tracker = await cliente.obtenerTracker(profeId)
    const actual = pintar(<Aula />, tracker)

    screen.getByRole('heading', { level: 2, name: `Paso ${actual.orden} · ${actual.nombre}` })
    for (const r of actual.recursos) {
      expect(screen.getByText(r.titulo).closest('a')?.getAttribute('href')).toBe(r.url)
    }
    const otros = tracker.pasos.filter((p) => p !== actual)
    for (const p of otros) {
      const enlace = screen.getByText(`Paso ${p.orden} · ${p.nombre}`).closest('a')
      expect(enlace?.getAttribute('href')).toBe(`/app/aula/${p.id}`)
    }
  })

  it('Papeles: contadores, barra y documentos salen de los datos', async () => {
    const tracker = await cliente.obtenerTracker(profeId)
    pintar(<Papeles />, tracker)
    const r = resumenPapeles(tracker.pasos)

    screen.getByText(new RegExp(`^${r.validados} de ${r.total} validados`))
    expect(screen.getByRole('img', { name: `${r.validados} de ${r.total} documentos validados` }).children).toHaveLength(r.total)
    for (const f of [...r.delPasoActual, ...r.otros]) screen.getAllByText(f.documento.titulo)
  })
})

it('Papeles: al elegir un fichero se sube el documento correcto', async () => {
  const tracker = await cliente.obtenerTracker('demo-primaria')
  const subir = vi.fn(async () => {})
  pintar(<Papeles />, tracker, subir)

  // En primaria, el único documento que se puede subir ahora es el Garda Vetting.
  const garda = tracker.pasos.flatMap((p) => p.documentos).find((d) => d.titulo === 'Garda Vetting')!
  screen.getByRole('button', { name: 'Subir documento: Garda Vetting' })
  const fichero = new File(['%PDF-1.4'], 'garda.pdf', { type: 'application/pdf' })
  fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [fichero] } })
  await waitFor(() => expect(subir).toHaveBeenCalledWith(garda.id, fichero))
})

it('con la ruta inventada no aparece ningún nombre de paso de las rutas reales', async () => {
  const tracker = await cliente.obtenerTracker(profeInventada.profe_id)
  pintar(<Camino />, tracker)
  const nombresReales = new Set(profesSemilla.flatMap((s) => s.pasos.map((p) => p.nombre)))
  for (const nombre of nombresReales) {
    expect(screen.queryByText(new RegExp(`\\d\\. ${nombre}$`))).toBeNull()
  }
  screen.getByText('1 de 4 pasos hechos')
})
