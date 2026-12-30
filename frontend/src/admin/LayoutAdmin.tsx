import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { adminApi, ErrorApi } from '../api/admin'
import type { UsuarioEquipo } from '../api/tiposAdmin'
import { IconoAlta, IconoAula, IconoPersonas, IconoProceso } from '../componentes/Iconos'
import { Cargando } from './comunes'
import { cerrarSesionAdmin, leerSesionAdmin } from './sesionAdmin'

const NAV = [
  { to: '/admin', texto: 'Resumen', fin: true, Icono: IconoProceso },
  { to: '/admin/profes', texto: 'Profes', fin: false, Icono: IconoPersonas },
  { to: '/admin/alta', texto: 'Nueva alta', fin: false, Icono: IconoAlta },
  { to: '/admin/cursos', texto: 'Cursos', fin: false, Icono: IconoAula },
]

/** Marco del panel del equipo (escritorio): barra lateral + contenido. */
export function LayoutAdmin() {
  const sesion = leerSesionAdmin()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [usuario, setUsuario] = useState<UsuarioEquipo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dudas, setDudas] = useState(0)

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

  // Dudas sin responder: se refresca al cambiar de pantalla. Si falla, no se enseña el aviso.
  useEffect(() => {
    window.scrollTo(0, 0)
    if (!sesion) return
    adminApi.listarProfes({ atencion: 'duda', por_pagina: 1 }).then(
      (r) => setDudas(r.total),
      () => setDudas(0),
    )
  }, [sesion, pathname])

  if (!sesion) return <Navigate to="/admin/login" replace />

  const salir = () => {
    cerrarSesionAdmin()
    navigate('/admin/login')
  }

  return (
    <div className="flex min-h-dvh min-w-[1024px] bg-crema">
      <aside className="sticky top-0 flex h-dvh w-60 flex-none flex-col border-r border-linea bg-white px-4 py-6">
        <Link to="/admin" className="px-3">
          <img src="/marca/logo.webp" alt="Profes Nómadas" className="w-full" />
        </Link>
        <nav aria-label="Secciones del panel" className="mt-9 flex flex-col gap-1.5">
          {NAV.map(({ to, texto, fin, Icono }) => (
            <NavLink
              key={to}
              to={to}
              end={fin}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-bold no-underline transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                  isActive ? 'bg-mostaza-claro text-coral' : 'text-texto hover:bg-crema hover:text-tinta'
                }`
              }
            >
              <Icono size={20} />
              {texto}
              {to === '/admin/profes' && dudas > 0 && (
                <span className="ml-auto rounded-full bg-coral px-2 py-0.5 text-xs text-white tabular-nums">
                  {dudas}
                  <span className="sr-only"> dudas sin responder</span>
                </span>
              )}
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
