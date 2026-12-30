/** Iconos de trazo del diseño. Todos son decorativos (aria-hidden). */
import type { ReactNode } from 'react'

interface Props {
  className?: string
  size?: number
}

function Svg({ size = 22, className, children, strokeWidth = 2.2 }: Props & { children: ReactNode; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  )
}

export const IconoCheck = (p: Props) => (
  <Svg size={14} strokeWidth={3.2} {...p}>
    <path d="M5 12l5 5 9-12" />
  </Svg>
)

export const IconoFlecha = (p: Props) => (
  <Svg size={14} strokeWidth={3} {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
)

export const IconoVolver = (p: Props) => (
  <Svg strokeWidth={2.6} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
)

export const IconoProceso = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M15.5 8.5l-2 5-5 2 2-5z" />
  </Svg>
)

export const IconoAula = (p: Props) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M10 9l5 3-5 3z" />
  </Svg>
)

export const IconoPapeles = (p: Props) => (
  <Svg {...p}>
    <path d="M7 3h7l4 4v14H7z" />
    <path d="M14 3v4h4M10 12h5M10 16h5" />
  </Svg>
)

export const IconoAyuda = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01" />
  </Svg>
)

export const IconoEnlace = (p: Props) => (
  <Svg size={20} strokeWidth={2.4} {...p}>
    <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
  </Svg>
)

export const IconoDocumento = (p: Props) => (
  <Svg size={20} strokeWidth={2.4} {...p}>
    <path d="M7 3h7l4 4v14H7z" />
    <path d="M14 3v4h4M10 13h5M10 17h5" />
  </Svg>
)

export const IconoSubir = (p: Props) => (
  <Svg size={16} strokeWidth={3} {...p}>
    <path d="M12 16V5M6.5 10.5L12 5l5.5 5.5M5 19h14" />
  </Svg>
)

export const IconoSeguir = (p: Props) => (
  <Svg size={18} strokeWidth={2.4} {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
)

export const IconoPlay = ({ size = 20, className }: Props) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M8 5v14l11-7z" />
  </svg>
)

export const IconoReloj = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
)

export const IconoLuna = (p: Props) => (
  <Svg {...p}>
    <path d="M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z" />
  </Svg>
)

export const IconoMapa = (p: Props) => (
  <Svg {...p}>
    <path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </Svg>
)

export const IconoPersonas = (p: Props) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.5-3.5 3-5.5 6.500-5.500s6 2 6.500 5.500M16 4.800a3.500 3.500 0 010 6.400M18 14.800c2 .7 3.200 2.500 3.500 5.200" />
  </Svg>
)

export const IconoAlta = (p: Props) => (
  <Svg {...p}>
    <circle cx="10" cy="8" r="3.5" />
    <path d="M3 20c.5-3.500 3.200-5.500 7-5.500 1.200 0 2.300.2 3.200.6M18 14v6M15 17h6" />
  </Svg>
)

export const IconoMas = (p: Props) => (
  <Svg size={16} strokeWidth={3} {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)

export const IconoAgarrar = ({ size = 18, className }: Props) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" />))}
  </svg>
)
