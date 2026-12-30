import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../api/admin'
import type { EstadoProfe, MotivoAtencion } from '../api/tiposAdmin'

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

const paises = new Intl.DisplayNames(['es'], { type: 'region' })

/** 'IE' → 'Irlanda'. Si el código no existe, se devuelve tal cual. */
export function nombrePais(codigo: string): string {
  try {
    return paises.of(codigo.toUpperCase()) ?? codigo
  } catch {
    return codigo
  }
}

export const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('')

/** Lleva a la ficha, abierta por la pestaña donde está lo que hay que resolver. */
export function enlaceProfe(p: { id: string; motivos: MotivoAtencion[] }): string {
  const ver = p.motivos[0] === 'documentos' ? 'documentos' : p.motivos[0] === 'duda' ? 'historial' : ''
  return `/admin/profes/${p.id}${ver && `?ver=${ver}`}`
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

/** Días completos que han pasado desde un instante. */
export const diasDesde = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000))

export const claseCampo =
  'h-10 w-full rounded-xl border border-borde bg-white px-3 font-sans text-sm text-tinta outline-none focus-visible:border-coral focus-visible:ring-2 focus-visible:ring-coral/25 disabled:bg-fondo-gris'

const foco = 'outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2'

/** Botón blanco sobre la cabecera. */
export const claseBotonCabecera = `inline-flex h-11 items-center gap-2 rounded-full border-0 bg-white px-5 font-sans text-sm font-bold text-coral no-underline shadow-tarjeta transition hover:shadow-alta disabled:opacity-60 ${foco}`

export const claseBoton = `inline-flex h-11 items-center justify-center gap-2 rounded-full border-0 bg-coral px-5 font-sans text-sm font-bold text-white no-underline transition hover:bg-coral-oscuro disabled:opacity-50 ${foco}`

export const claseBoton2 = `inline-flex h-11 items-center justify-center gap-2 rounded-full border border-borde bg-white px-5 font-sans text-sm font-bold text-tinta no-underline transition hover:border-tinta disabled:opacity-50 ${foco}`

/** Tarjeta entera en la que se puede pinchar. */
export const claseTarjetaEnlace = `rounded-[20px] border border-borde bg-white no-underline transition hover:-translate-y-0.5 hover:border-coral hover:shadow-alta ${foco}`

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
