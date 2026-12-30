import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { EstadoPaso, EstadoSemaforo } from '../api/tipos'
import type { EstadoProfe, MotivoAtencion, Opcion, ProfeFila } from '../api/tiposAdmin'
import { Ola } from '../componentes/Basicos'
import { ChipSemaforo } from '../componentes/ChipSemaforo'
import { IconoAyuda, IconoDocumento, IconoLuna, IconoReloj, IconoSeguir, IconoVolver } from '../componentes/Iconos'
import { claseTarjetaEnlace, dias, diasDesde, enlaceProfe, iniciales } from './utilidades'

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

/** Mini-tracker de una fila: hecho (salvia), en curso (color de su semáforo), pendiente (gris). */
export function MiniTracker({ pasos, semaforo }: { pasos: EstadoPaso[]; semaforo?: EstadoSemaforo | null }) {
  const colores: Record<EstadoPaso, string> = {
    hecho: 'bg-salvia-media',
    en_curso: semaforo ? { normal: 'bg-bien', mas_lento: 'bg-lento', parado: 'bg-parado' }[semaforo] : 'bg-suave',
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

/** Pastilla con el motivo por el que hay que mirar a una profe. */
const MOTIVO: Record<MotivoAtencion, { clase: string; Icono: typeof IconoAyuda }> = {
  duda: { clase: 'bg-rosa-claro text-lila', Icono: IconoAyuda },
  documentos: { clase: 'bg-ambar-claro text-ambar-oscuro', Icono: IconoDocumento },
  retraso: { clase: 'bg-rojo-claro text-rojo', Icono: IconoReloj },
  inactiva: { clase: 'bg-fondo-gris text-texto', Icono: IconoLuna },
}

type DatosMotivo = Pick<ProfeFila, 'duda_desde' | 'docs_pendientes' | 'dias_en_paso' | 'dias_sin_interaccion'>

export function textoMotivo(m: MotivoAtencion, p: DatosMotivo): string {
  if (m === 'duda') {
    const d = p.duda_desde ? diasDesde(p.duda_desde) : 0
    return d === 0 ? 'Duda de hoy' : `Duda sin responder, ${dias(d)}`
  }
  if (m === 'documentos') return p.docs_pendientes === 1 ? '1 documento por revisar' : `${p.docs_pendientes} documentos por revisar`
  if (m === 'retraso') return `${dias(p.dias_en_paso)} en la misma etapa`
  return `Sin actividad, ${dias(p.dias_sin_interaccion)}`
}

export function ChipMotivo({ motivo, profe }: { motivo: MotivoAtencion; profe: DatosMotivo }) {
  const { clase, Icono } = MOTIVO[motivo]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${clase}`}>
      <Icono size={13} />
      {textoMotivo(motivo, profe)}
    </span>
  )
}

/** Círculo con las iniciales. El aro indica el semáforo (que siempre va también en texto cerca). */
export function Avatar({ nombre, semaforo }: { nombre: string; semaforo?: EstadoSemaforo | null }) {
  const aro = semaforo ? { normal: 'ring-bien', mas_lento: 'ring-lento', parado: 'ring-parado' }[semaforo] : 'ring-borde'
  return (
    <span
      aria-hidden="true"
      className={`flex size-10 flex-none items-center justify-center rounded-full bg-mostaza-claro font-titulo text-[13px] font-bold text-tinta ring-2 ring-offset-2 ${aro}`}
    >
      {iniciales(nombre)}
    </span>
  )
}

/** Tarjeta de una profe: se pincha entera y lleva a su ficha en Profes. */
export function TarjetaProfe({ profe, compacta = false }: { profe: ProfeFila; compacta?: boolean }) {
  return (
    <Link to={enlaceProfe(profe)} className={`flex items-start gap-3.5 p-4 text-tinta ${claseTarjetaEnlace}`}>
      <Avatar nombre={profe.nombre} semaforo={profe.semaforo} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-bold">{profe.nombre}</span>
        <span className="truncate text-xs text-suave">
          {compacta
            ? `${profe.codigo}${profe.ciudad ? ` · ${profe.ciudad}` : ''}`
            : `${profe.ruta} · ${profe.paso_nombre ?? 'Camino completado'}`}
        </span>
        <span className="mt-1 flex flex-wrap gap-1.5">
          {profe.motivos.slice(0, 2).map((m) => (
            <ChipMotivo key={m} motivo={m} profe={profe} />
          ))}
          {profe.motivos.length === 0 && profe.semaforo && <ChipSemaforo estado={profe.semaforo} />}
        </span>
      </span>
      <IconoSeguir size={16} className="mt-3 flex-none text-suave" />
    </Link>
  )
}

/** Pastillas de elección única o múltiple. Con `varias`, cada pulsación añade o quita. */
export function Pastillas({
  etiqueta,
  opciones,
  valor,
  onChange,
  varias = false,
}: {
  etiqueta: string
  opciones: Opcion[]
  valor: string[]
  onChange: (valor: string[]) => void
  varias?: boolean
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-2">
      {opciones.map((o) => {
        const activa = valor.includes(o.clave)
        return (
          <button
            key={o.clave}
            type="button"
            aria-pressed={activa}
            onClick={() => onChange(varias ? (activa ? valor.filter((v) => v !== o.clave) : [...valor, o.clave]) : activa ? [] : [o.clave])}
            className={`h-9 rounded-full border px-3.5 font-sans text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
              activa ? 'border-coral bg-coral text-white' : 'border-borde bg-white text-texto hover:border-tinta'
            }`}
          >
            {o.texto}
          </button>
        )
      })}
    </div>
  )
}

/** Marco de cada pantalla: cabecera con el atardecer de la marca, borde en ola y el contenido debajo. */
export function PaginaAdmin({
  titulo,
  subtitulo,
  acciones,
  dibujo = 'nubes',
  volver,
  children,
}: {
  titulo: ReactNode
  subtitulo?: ReactNode
  acciones?: ReactNode
  dibujo?: 'nubes' | 'avion' | 'nube-gato'
  volver?: { to: string; texto: string }
  children: ReactNode
}) {
  return (
    <>
      <header className="cabecera-atardecer relative overflow-hidden px-8 pt-7 pb-14 text-tinta">
        <img
          src={`/marca/${dibujo}.webp`}
          alt=""
          className="pointer-events-none absolute top-1 right-[34%] w-32 animate-flotar opacity-90 max-xl:hidden"
        />
        <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {volver && (
              <Link to={volver.to} className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-tinta no-underline hover:underline">
                <IconoVolver size={16} />
                {volver.texto}
              </Link>
            )}
            <h1 className="m-0 font-titulo text-[30px] leading-tight font-bold tracking-tight">{titulo}</h1>
            {subtitulo && <div className="mt-1.5 text-[15px] text-texto">{subtitulo}</div>}
          </div>
          {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
        </div>
        <Ola />
      </header>
      <div className="mx-auto mt-2 flex w-full max-w-[1304px] flex-col gap-5 px-8 pb-12">{children}</div>
    </>
  )
}
