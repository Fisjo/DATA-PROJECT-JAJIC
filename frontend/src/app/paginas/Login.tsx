import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../../api/cliente'
import type { PerfilDemo } from '../../api/tipos'
import { BotonPrincipal, Cabecera, CasillaEstado } from '../../componentes/Basicos'
import { IconoCheck } from '../../componentes/Iconos'
import { guardarSesion, leerSesion } from '../../sesion'

/** Login de demo: elegir uno de los perfiles ficticios (hasta el 14 ene). */
export function Login() {
  const navigate = useNavigate()
  const [perfiles, setPerfiles] = useState<PerfilDemo[] | null>(null)
  const [elegido, setElegido] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    api.listarPerfilesDemo().then(
      (lista) => {
        setPerfiles(lista)
        setElegido(lista[0]?.profe_id ?? null)
      },
      () => setError(true),
    )
  }, [])

  if (leerSesion()) return <Navigate to="/app" replace />

  const entrar = () => {
    if (!elegido) return
    guardarSesion(elegido)
    navigate('/app')
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-crema">
      <Cabecera className="flex flex-col gap-3.5 px-6 pt-10 pb-[30px]">
        <img src="/marca/logo.webp" alt="Profes Nómadas" className="w-44 self-start brightness-0 invert" />
        <h1 className="m-0 max-w-[290px] font-titulo text-[30px] leading-[1.1] font-bold">
          Tu camino a Irlanda, paso a paso
        </h1>
        <p className="m-0 max-w-[270px] text-[15px] leading-[22px] font-medium">
          Entra para ver en qué paso estás y qué viene después.
        </p>
      </Cabecera>

      <div className="flex flex-1 flex-col gap-2.5 px-5 pt-[22px] pb-5">
        <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
          <legend className="mb-2.5 ml-1 p-0 text-xs font-bold tracking-[0.06em] text-suave">
            MODO DEMO · ELIGE UN PERFIL
          </legend>
          {perfiles === null && !error && <p className="m-0 text-sm text-suave">Cargando perfiles…</p>}
          {error && (
            <p role="alert" className="m-0 text-sm font-semibold text-coral-oscuro">
              No hemos podido cargar los perfiles. Recarga la página en un momento.
            </p>
          )}
          {perfiles?.map((perfil) => {
            const activo = perfil.profe_id === elegido
            return (
              <label
                key={perfil.profe_id}
                className={`flex cursor-pointer items-center gap-3.5 rounded-[20px] bg-white px-4 py-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-lila ${
                  activo ? 'border-2 border-coral' : 'border border-borde'
                }`}
              >
                <input
                  type="radio"
                  name="perfil"
                  value={perfil.profe_id}
                  checked={activo}
                  onChange={() => setElegido(perfil.profe_id)}
                  className="sr-only"
                />
                {activo ? (
                  <span className="flex size-[22px] flex-none items-center justify-center rounded-[7px] bg-coral text-white">
                    <IconoCheck />
                  </span>
                ) : (
                  <CasillaEstado estado="pendiente" pequena />
                )}
                <span className="flex flex-col gap-0.5">
                  <span className="text-base font-bold">{perfil.programa_texto}</span>
                  <span className="text-[13px] text-suave">
                    {perfil.paso_actual_orden
                      ? `Paso ${perfil.paso_actual_orden} de ${perfil.total_pasos} · ${perfil.paso_actual_nombre}`
                      : 'Camino completado'}
                  </span>
                </span>
              </label>
            )
          })}
        </fieldset>

        <div className="mt-1.5 flex flex-col">
          <BotonPrincipal ancho onClick={entrar} disabled={!elegido}>
            Entrar
          </BotonPrincipal>
        </div>

        <div className="flex-1" />
        <p className="m-0 text-center text-[13px] leading-[19px] text-suave">
          Perfiles de demostración con datos ficticios. Más adelante entrarás con tu email y contraseña.
        </p>
        <Link to="/admin" className="self-center px-3.5 py-2.5 text-sm font-bold text-coral no-underline">
          Acceso del equipo
        </Link>
      </div>
    </div>
  )
}

