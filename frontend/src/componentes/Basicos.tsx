import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { EstadoPaso, Paso } from '../api/tipos'
import { IconoCheck, IconoFlecha } from './Iconos'

/** Borde inferior en ola de las cabeceras, como los separadores a pincel de la web. */
export function Ola() {
  return (
    <svg
      viewBox="0 0 1200 40"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-x-0 -bottom-px h-7 w-full text-crema"
    >
      <path d="M0 26C180 6 340 6 560 20S980 40 1200 14V40H0Z" fill="currentColor" />
      <path d="M0 21C200 2 360 4 580 16S1000 34 1200 9" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".8" />
    </svg>
  )
}

/** Cabecera coral con degradado, nubes de la marca y borde inferior en ola. */
export function Cabecera({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <header className="cabecera-degradado relative overflow-hidden pb-5 text-white">
      <img src="/marca/nubes.webp" alt="" className="pointer-events-none absolute -top-3 -right-7 w-32 opacity-55" />
      <div className={`relative ${className}`}>{children}</div>
      <Ola />
    </header>
  )
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[20px] border border-borde bg-white px-4 py-3.5 shadow-tarjeta ${className}`}>{children}</section>
}

export function Titulo2({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h2 className={`m-0 font-titulo text-[17px] leading-tight font-bold ${className}`}>{children}</h2>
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
