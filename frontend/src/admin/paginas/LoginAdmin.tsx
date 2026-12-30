import { useNavigate } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import { Ola } from '../../componentes/Basicos'
import { CajaError, Cargando } from '../comunes'
import { usePeticion } from '../utilidades'
import { guardarSesionAdmin } from '../sesionAdmin'

/** Login de demo del equipo: elegir un usuario_equipo (provisional hasta Firebase Auth, F4.1). */
export function LoginAdmin() {
  const navigate = useNavigate()
  const { datos, error, cargando, recargar } = usePeticion(() => adminApi.usuariosDemo(), [])

  const entrar = (id: number) => {
    guardarSesionAdmin(id)
    navigate('/admin')
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-crema p-8">
      <div className="w-full max-w-md overflow-hidden rounded-[28px] border border-borde bg-white">
        <div className="cabecera-atardecer relative overflow-hidden px-8 pt-8 pb-12 text-tinta">
          <img src="/marca/avion.webp" alt="" className="absolute top-2 right-4 w-28 animate-flotar" />
          <img src="/marca/logo.webp" alt="Profes Nómadas" className="mb-4 w-48" />
          <h1 className="m-0 mt-1 font-titulo text-[26px] leading-tight font-bold">Panel del equipo</h1>
          <Ola />
        </div>
        <div className="flex flex-col gap-3 p-8">
          <p className="m-0 text-sm text-texto">
            Acceso de demostración: elige con qué usuario del equipo quieres entrar. Cuando haya login real, aquí se
            pedirán las credenciales.
          </p>
          {cargando && <Cargando />}
          {error && <CajaError mensaje={error} reintentar={recargar} />}
          {datos && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {datos.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => entrar(u.id)}
                    className="flex w-full items-center justify-between rounded-2xl border border-borde bg-white px-4 py-3 text-left font-sans hover:border-coral focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none"
                  >
                    <span className="text-sm font-bold text-tinta">{u.email}</span>
                    <span className="rounded-xl bg-fondo-gris px-2.5 py-1 text-xs font-bold text-suave">{u.rol}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
