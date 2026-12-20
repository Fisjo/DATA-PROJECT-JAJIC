import { Link, useLocation } from 'react-router-dom'
import { IconoAula, IconoAyuda, IconoPapeles, IconoProceso } from './Iconos'

const enlaces = [
  // "Mi camino" y el detalle de un paso también cuentan como pestaña Proceso.
  { to: '/app', texto: 'Proceso', Icono: IconoProceso, activa: (r: string) => /^\/app(\/(camino|paso)(\/.*)?)?\/?$/.test(r) },
  { to: '/app/aula', texto: 'Aula', Icono: IconoAula, activa: (r: string) => r.startsWith('/app/aula') },
  { to: '/app/papeles', texto: 'Papeles', Icono: IconoPapeles, activa: (r: string) => r.startsWith('/app/papeles') },
  { to: '/app/ayuda', texto: 'Ayuda', Icono: IconoAyuda, activa: (r: string) => r.startsWith('/app/ayuda') },
]

/** Barra inferior fija, con aria-current="page" en la pestaña activa. */
export function BarraNav() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Navegación principal"
      className="sticky bottom-0 z-10 flex h-[68px] flex-none border-t border-borde bg-white px-2 pb-[env(safe-area-inset-bottom)]"
    >
      {enlaces.map(({ to, texto, Icono, activa }) => {
        const esActiva = activa(pathname)
        return (
          <Link
            key={to}
            to={to}
            aria-current={esActiva ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center justify-center gap-[3px] text-xs no-underline ${
              esActiva ? 'font-bold text-coral' : 'font-medium text-suave'
            }`}
          >
            <Icono />
            <span>{texto}</span>
          </Link>
        )
      })}
    </nav>
  )
}
