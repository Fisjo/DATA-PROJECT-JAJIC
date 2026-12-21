import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../api/admin'
import type { EstadoProfe } from '../api/tiposAdmin'

/** Utilidades del panel (no componentes): peticiones, formatos y clases compartidas. */

/** Carga datos de la API con estado de carga/error y una función para recargar. */
export function usePeticion<T>(cargar: () => Promise<T>, deps: unknown[]) {
  const [datos, setDatos] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [vuelta, setVuelta] = useState(0)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError(null)
    cargar().then(
      (d) => {
        if (!vigente) return
        setDatos(d)
        setCargando(false)
      },
      (e: Error) => {
        if (!vigente) return
        setError(e.message)
        setCargando(false)
      },
    )
    return () => {
      vigente = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, vuelta])

  const recargar = useCallback(() => setVuelta((v) => v + 1), [])
  return { datos, error, cargando, recargar, setDatos }
}

export const TEXTO_ESTADO_PROFE: Record<EstadoProfe, string> = {
  activa: 'Activa',
  pausada: 'Pausada',
  llegada: 'Llegada',
  baja: 'Baja',
}

/** "creche" → "Crèche"; si el programa es nuevo, se muestra tal cual con mayúscula inicial. */
export function textoPrograma(clave: string): string {
  const conocidos: Record<string, string> = { creche: 'Crèche', primaria: 'Primaria', secundaria: 'Secundaria' }
  return conocidos[clave] ?? clave.charAt(0).toUpperCase() + clave.slice(1)
}

const formatoFecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
const formatoFechaHora = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export const fecha = (iso: string | null) => (iso ? formatoFecha.format(new Date(iso)).replace('.', '') : '—')
export const fechaHora = (iso: string) => formatoFechaHora.format(new Date(iso)).replace('.', '')
export const dias = (n: number | null) => (n === null ? '—' : n === 1 ? '1 día' : `${n} días`)

export const claseCampo =
  'h-10 w-full rounded-xl border border-borde bg-white px-3 font-sans text-sm text-tinta outline-none focus-visible:border-coral focus-visible:ring-2 focus-visible:ring-coral/25 disabled:bg-fondo-gris'

/** Botón blanco sobre la cabecera coral. */
export const claseBotonCabecera =
  'inline-flex h-10 items-center gap-2 rounded-full border-0 bg-white px-4 font-sans text-sm font-bold text-coral no-underline disabled:opacity-60'

/** Abre un documento con su URL firmada temporal (el bucket es privado). */
export async function abrirDocumento(id: string): Promise<void> {
  // Se abre la pestaña antes de pedir la URL para que el navegador no la bloquee.
  const ventana = window.open('', '_blank')
  try {
    const { url } = await adminApi.urlDocumento(id)
    if (ventana) ventana.location.href = url
    else window.location.href = url
  } catch (e) {
    ventana?.close()
    window.alert((e as Error).message)
  }
}
