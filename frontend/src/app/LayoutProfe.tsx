import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import { api } from '../api/cliente'
import type { Tracker } from '../api/tipos'
import { BarraNav } from '../componentes/BarraNav'
import { Cargando } from '../componentes/Basicos'
import { cerrarSesion, leerSesion } from '../sesion'
import { TrackerContext, type ContextoTracker } from './contexto'

/**
 * Marco común de /app: comprueba la sesión de demo, carga el tracker de la
 * profe y lo comparte con todas las pantallas. Columna de móvil centrada.
 */
export function LayoutProfe() {
  const profeId = leerSesion()
  const navigate = useNavigate()
  const [tracker, setTracker] = useState<Tracker | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!profeId) return
    api.obtenerTracker(profeId).then(setTracker, (e: Error) => setError(e.message))
  }, [profeId])

  const salir = useCallback(() => {
    cerrarSesion()
    navigate('/app/login')
  }, [navigate])

  const contexto = useMemo<ContextoTracker | null>(() => {
    if (!tracker || !profeId) return null
    return {
      tracker,
      pasoActual: tracker.pasos.find((p) => p.estado === 'en_curso') ?? null,
      marcarHecho: async (pasoId, fechaReal) => setTracker(await api.marcarPasoHecho(profeId, pasoId, fechaReal)),
      subirDocumento: async (documentoId, fichero) =>
        setTracker(await api.subirDocumento(profeId, documentoId, fichero)),
      pedirAyuda: () => api.pedirAyuda(profeId),
      salir,
    }
  }, [tracker, profeId, salir])

  if (!profeId) return <Navigate to="/app/login" replace />

  if (error) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="m-0 text-sm text-texto">No hemos podido cargar tu camino. {error}</p>
        <button type="button" onClick={salir} className="h-11 rounded-full bg-coral px-5 font-bold text-white">
          Volver a entrar
        </button>
      </div>
    )
  }

  if (!contexto) return <Cargando />

  return (
    <TrackerContext.Provider value={contexto}>
      <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-crema shadow-[0_0_0_1px_var(--color-linea)]">
        <main className="flex flex-1 flex-col">
          <Outlet />
        </main>
        <BarraNav />
      </div>
    </TrackerContext.Provider>
  )
}
