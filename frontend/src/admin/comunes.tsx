import type { ReactNode } from 'react'
import type { EstadoPaso } from '../api/tipos'
import type { EstadoProfe } from '../api/tiposAdmin'

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 text-sm text-suave">
      <span className="size-4 animate-spin rounded-full border-2 border-borde border-t-coral" aria-hidden="true" />
      {texto}
    </div>
  )
}

export function CajaError({ mensaje, reintentar }: { mensaje: string; reintentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-coral-claro px-4 py-3 text-sm text-coral-oscuro">
      <span className="font-semibold">{mensaje}</span>
      {reintentar && (
        <button type="button" onClick={reintentar} className="font-bold underline">
          Reintentar
        </button>
      )}
    </div>
  )
}

export function Aviso({ children, tono = 'ok' }: { children: ReactNode; tono?: 'ok' | 'error' }) {
  const clase = tono === 'ok' ? 'bg-salvia-claro text-salvia-oscuro' : 'bg-coral-claro text-coral-oscuro'
  return (
    <p role={tono === 'ok' ? 'status' : 'alert'} className={`m-0 rounded-2xl px-4 py-3 text-sm font-semibold ${clase}`}>
      {children}
    </p>
  )
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="m-0 rounded-2xl border border-dashed border-borde px-4 py-8 text-center text-sm text-suave">{children}</p>
}

/** Mini-tracker de una fila: hecho (salvia), en curso (coral), pendiente (gris). */
export function MiniTracker({ pasos }: { pasos: EstadoPaso[] }) {
  const colores: Record<EstadoPaso, string> = {
    hecho: 'bg-salvia-media',
    en_curso: 'bg-coral',
    pendiente: 'bg-fondo-gris',
  }
  const hechos = pasos.filter((p) => p === 'hecho').length
  return (
    <div className="flex w-28 gap-[3px]" role="img" aria-label={`${hechos} de ${pasos.length} pasos hechos`}>
      {pasos.map((p, i) => (
        <span key={i} className={`h-1.5 flex-1 rounded-[3px] ${colores[p]}`} />
      ))}
    </div>
  )
}

const ESTADO_PROFE: Record<EstadoProfe, { texto: string; clase: string }> = {
  activa: { texto: 'Activa', clase: 'bg-salvia-claro text-salvia-oscuro' },
  pausada: { texto: 'Pausada', clase: 'bg-ambar-claro text-ambar-oscuro' },
  llegada: { texto: 'Llegada', clase: 'bg-sobre text-tinta' },
  baja: { texto: 'Baja', clase: 'bg-fondo-gris text-suave' },
}

export function EtiquetaEstado({ estado }: { estado: EstadoProfe }) {
  return (
    <span className={`rounded-xl px-2.5 py-1 text-xs font-bold whitespace-nowrap ${ESTADO_PROFE[estado].clase}`}>
      {ESTADO_PROFE[estado].texto}
    </span>
  )
}

export function Campo({
  etiqueta,
  ayuda,
  children,
  className = '',
}: {
  etiqueta: string
  ayuda?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm font-semibold text-tinta ${className}`}>
      {etiqueta}
      {children}
      {ayuda && <span className="text-xs font-normal text-suave">{ayuda}</span>}
    </label>
  )
}

export function BotonTexto({
  children,
  onClick,
  disabled,
  peligro = false,
  etiqueta,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  peligro?: boolean
  etiqueta?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={etiqueta}
      className={`rounded-lg px-2 py-1 text-sm font-bold disabled:opacity-40 ${peligro ? 'text-coral-oscuro' : 'text-lila'} hover:bg-fondo-gris`}
    >
      {children}
    </button>
  )
}

/** Marco de cada pantalla: cabecera con el degradado coral y el contenido debajo. */
export function PaginaAdmin({
  titulo,
  subtitulo,
  acciones,
  children,
}: {
  titulo: ReactNode
  subtitulo?: ReactNode
  acciones?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <header className="cabecera-degradado rounded-b-[28px] px-8 pt-7 pb-6 text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="m-0 font-titulo text-[26px] leading-tight font-normal">{titulo}</h1>
            {subtitulo && <div className="mt-1 text-sm text-white/90">{subtitulo}</div>}
          </div>
          {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 px-8 py-6">{children}</div>
    </>
  )
}

