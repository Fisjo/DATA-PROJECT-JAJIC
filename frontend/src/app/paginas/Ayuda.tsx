import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import type { AvisoAyuda } from '../../api/tipos'
import { BotonPrincipal, BotonSecundario, Cabecera, Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { IconoCheck } from '../../componentes/Iconos'
import { useTracker } from '../contexto'

/** Pestaña Ayuda: un solo botón que avisa al equipo. */
export function Ayuda() {
  const { pedirAyuda, pasoActual } = useTracker()
  const navigate = useNavigate()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pedir = async () => {
    setEnviando(true)
    setError(null)
    try {
      const aviso = await pedirAyuda()
      navigate('/app/ayuda/enviada', { state: { aviso } })
    } catch {
      setError('No hemos podido enviar el aviso. Inténtalo de nuevo en un momento.')
      setEnviando(false)
    }
  }

  return (
    <>
      <Cabecera className="flex flex-col gap-3 px-6 pt-[34px] pb-[26px]">
        <h1 className="m-0 font-titulo text-[28px] leading-[1.1] font-normal">¿Necesitas ayuda?</h1>
        <p className="m-0 max-w-[290px] text-[15px] leading-[22px] font-medium">
          Avisamos al equipo de Profes Nómadas y te escriben lo antes posible.
        </p>
      </Cabecera>
      <div className="flex flex-col gap-3 px-4 pt-4 pb-3">
        <Tarjeta className="flex flex-col gap-2">
          <Titulo2>Cómo funciona</Titulo2>
          <p className="m-0 text-sm leading-5 text-texto">
            {pasoActual ? (
              <>
                Les diremos que estás en el <strong>paso {pasoActual.orden}, «{pasoActual.nombre}»</strong>, para que
                te ayuden con más rapidez.
              </>
            ) : (
              'Les diremos que ya has terminado tu camino.'
            )}
          </p>
          <p className="m-0 text-sm leading-5 text-texto">
            Te contestarán por <strong>email</strong>.
          </p>
        </Tarjeta>
        {error && (
          <p role="alert" className="m-0 text-[13px] font-semibold text-coral-oscuro">
            {error}
          </p>
        )}
        <BotonPrincipal ancho onClick={pedir} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Pedir ayuda'}
        </BotonPrincipal>
      </div>
    </>
  )
}

/** Confirmación tras pedir ayuda. */
export function AyudaEnviada() {
  const location = useLocation()
  const aviso = (location.state as { aviso?: AvisoAyuda } | null)?.aviso

  if (!aviso) return <Navigate to="/app/ayuda" replace />

  return (
    <>
      <Cabecera className="flex flex-col gap-3.5 px-6 pt-[34px] pb-[26px]">
        <span className="flex size-[52px] items-center justify-center rounded-2xl bg-white text-salvia">
          <IconoCheck size={26} />
        </span>
        <h1 className="m-0 font-titulo text-[28px] leading-[1.1] font-normal">¡Aviso enviado!</h1>
        <p className="m-0 max-w-[290px] text-[15px] leading-[22px] font-medium">
          El equipo de Profes Nómadas ya sabe que necesitas ayuda y te responderá lo antes posible.
        </p>
      </Cabecera>

      <div className="flex flex-1 flex-col gap-3 px-4 pt-4 pb-3">
        <Tarjeta className="flex flex-col gap-2">
          <Titulo2>Qué ha pasado</Titulo2>
          {aviso.paso_orden && (
            <p className="m-0 text-sm leading-5 text-texto">
              Les hemos dicho que estás en el{' '}
              <strong>
                paso {aviso.paso_orden}, «{aviso.paso_nombre}»
              </strong>
              , para que te ayuden con más rapidez.
            </p>
          )}
          <p className="m-0 text-sm leading-5 text-texto">
            Te contestarán por <strong>email</strong>. Mientras tanto, puedes seguir con tu camino.
          </p>
        </Tarjeta>
        <div className="min-h-2 flex-1" />
        <div className="flex flex-col gap-2.5">
          <BotonPrincipal ancho to="/app">
            Volver a mi proceso
          </BotonPrincipal>
          <BotonSecundario ancho to="/app/camino">
            Ver mi camino
          </BotonSecundario>
        </div>
      </div>
    </>
  )
}
