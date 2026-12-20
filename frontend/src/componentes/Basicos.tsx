import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { EstadoPaso, Paso } from '../api/tipos'
import { IconoCheck, IconoFlecha } from './Iconos'

/** Cabecera coral con degradado y esquinas inferiores redondeadas. */
export function Cabecera({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <header className={`cabecera-degradado rounded-b-[28px] text-white ${className}`}>{children}</header>
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[20px] border border-borde bg-white px-4 py-3.5 ${className}`}>{children}</section>
}

export function Titulo2({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h2 className={`m-0 font-titulo text-[17px] leading-tight font-normal ${className}`}>{children}</h2>
}

/** Barra de segmentos: hecho (salvia), en curso (blanco), pendiente (blanco translúcido). */
export function BarraProgreso({ pasos }: { pasos: Paso[] }) {
  const hechos = pasos.filter((p) => p.estado === 'hecho').length
  const colores: Record<EstadoPaso, string> = {
    hecho: 'bg-salvia-media',
    en_curso: 'bg-white',
    pendiente: 'bg-white/45',
  }
  return (
    <div
      className="mt-3.5 flex gap-1.5"
      role="img"
      aria-label={`${hechos} de ${pasos.length} pasos hechos`}
    >
      {pasos.map((p) => (
        <div key={p.id} className={`h-1.5 flex-1 rounded-[3px] ${colores[p.estado]}`} />
      ))}
    </div>
  )
}

/** Casilla de estado: verde con check, borde coral (estás aquí) o borde gris. */
export function CasillaEstado({ estado, pequena = false }: { estado: EstadoPaso | 'hecha'; pequena?: boolean }) {
  const tam = pequena ? 'size-[22px] rounded-[7px]' : 'size-[26px] rounded-lg'
  if (estado === 'hecho' || estado === 'hecha') {
    return (
      <span className={`${tam} flex flex-none items-center justify-center bg-salvia text-white`}>
        <IconoCheck />
      </span>
    )
  }
  if (estado === 'en_curso') {
    return <span className={`${tam} box-border flex-none border-[2.5px] border-coral bg-white`} />
  }
  return <span className={`${tam} box-border flex-none border-2 border-borde bg-white`} />
}

const claseBotonPrincipal =
  'inline-flex h-11 items-center gap-2.5 rounded-full border-0 bg-coral pr-2 pl-[18px] font-sans text-sm font-bold text-white no-underline disabled:opacity-60'

function Flechita() {
  return (
    <span className="flex size-7 items-center justify-center rounded-full bg-sobre text-coral">
      <IconoFlecha />
    </span>
  )
}

interface PropsBoton {
  children: ReactNode
  to?: string
  onClick?: () => void
  ancho?: boolean
  disabled?: boolean
}

/** Botón coral con la flecha en un círculo crema. */
export function BotonPrincipal({ children, to, onClick, ancho = false, disabled }: PropsBoton) {
  const extra = ancho ? 'h-[52px] w-full justify-between' : 'self-start'
  if (to) {
    return (
      <Link to={to} className={`${claseBotonPrincipal} ${extra}`}>
        <span>{children}</span>
        <Flechita />
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${claseBotonPrincipal} ${extra}`}>
      <span>{children}</span>
      <Flechita />
    </button>
  )
}

/** Botón con borde lila. */
export function BotonSecundario({ children, to, onClick, ancho = false, disabled }: PropsBoton) {
  const clase = `inline-flex h-11 flex-none items-center justify-center rounded-full border-2 border-lila bg-white px-4 font-sans text-sm font-bold text-lila no-underline disabled:opacity-60 ${ancho ? 'h-12 w-full' : ''}`
  if (to) {
    return (
      <Link to={to} className={clase}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={clase}>
      {children}
    </button>
  )
}

export function Cargando() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-crema text-sm text-suave" role="status">
      Cargando tu camino…
    </div>
  )
}
