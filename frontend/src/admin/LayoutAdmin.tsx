import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { adminApi, ErrorApi } from '../api/admin'
import type { UsuarioEquipo } from '../api/tiposAdmin'
import { Cargando } from './comunes'
import { cerrarSesionAdmin, leerSesionAdmin } from './sesionAdmin'

const NAV = [
  { to: '/admin', texto: 'Resumen', fin: true },
  { to: '/admin/profes', texto: 'Profes', fin: false },
  { to: '/admin/documentos', texto: 'Documentos', fin: false },
  { to: '/admin/alta', texto: 'Alta de usuario', fin: false },
  { to: '/admin/cursos', texto: 'Cursos', fin: false },
]

/** Marco del panel del equipo (escritorio): barra lateral + contenido. */
export function LayoutAdmin() {
  const sesion = leerSesionAdmin()
  const navigate = useNavigate()
  const [usuario, setUsuario] = useState<UsuarioEquipo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'Profes Nómadas · Panel del equipo'
  }, [])

  useEffect(() => {
    if (!sesion) return
    adminApi.yo().then(setUsuario, (e: Error) => {
      if (e instanceof ErrorApi && e.estado === 401) {
        cerrarSesionAdmin()
        navigate('/admin/login', { replace: true })
      } else setError(e.message)
    })
  }, [sesion, navigate])

  if (!sesion) return <Navigate to="/admin/login" replace />

  const salir = () => {
    cerrarSesionAdmin()
    navigate('/admin/login')
  }

  return (
    <div className="flex min-h-dvh min-w-[1024px] bg-crema">
      <aside className="sticky top-0 flex h-dvh w-60 flex-none flex-col border-r border-borde bg-white px-4 py-6">
        <p className="m-0 px-3 font-titulo text-lg leading-tight text-tinta">
          Profes Nómadas
          <span className="block font-sans text-xs font-semibold tracking-wide text-suave uppercase">Panel del equipo</span>
        </p>
        <nav aria-label="Secciones del panel" className="mt-8 flex flex-col gap-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.fin}
              className={({ isActive }) =>
                `rounded-xl px-3 py-2.5 text-sm font-bold no-underline outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                  isActive ? 'bg-coral-claro text-coral-oscuro' : 'text-texto hover:bg-fondo-gris'
                }`
              }
            >
              {n.texto}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t border-linea px-3 pt-4 text-xs text-suave">
          {usuario ? (
            <span className="break-all">
              <strong className="block text-tinta">{usuario.email}</strong>
              Rol: {usuario.rol} · acceso de demo
            </span>
          ) : (
            error && <span className="text-coral-oscuro">{error}</span>
          )}
          <button type="button" onClick={salir} className="self-start text-sm font-bold text-coral">
            Cambiar de usuario
          </button>
          <NavLink to="/app/login" className="text-xs font-semibold text-suave">
            Ver la vista de la profe
          </NavLink>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        {usuario ? <Outlet context={usuario} /> : !error && <div className="px-8"><Cargando /></div>}
        {error && !usuario && <div className="p-8 text-sm text-coral-oscuro">{error}</div>}
      </main>
    </div>
  )
}
