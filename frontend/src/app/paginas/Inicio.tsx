import { Link, useLocation } from 'react-router-dom'
import { BarraProgreso, BotonPrincipal, Cabecera, CasillaEstado, Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { VoyBien } from '../../componentes/VoyBien'
import { useTracker } from '../contexto'

/** Portada "Mi proceso": dónde estoy, si voy bien y qué hago ahora. */
export function Inicio() {
  const { tracker, pasoActual, salir } = useTracker()
  const location = useLocation()
  const pasoHecho = (location.state as { pasoHecho?: string } | null)?.pasoHecho
  const total = tracker.pasos.length

  return (
    <>
      <Cabecera className="px-5 pt-[22px] pb-[18px]">
        <p className="m-0 mb-1.5 text-[13px] font-semibold">
          Hola, {tracker.nombre_visible} · {tracker.programa_texto}
        </p>
        <h1 className="m-0 max-w-[290px] font-titulo text-[25px] leading-[1.12] font-normal">
          {pasoActual ? `Paso ${pasoActual.orden} de ${total} · ${pasoActual.nombre}` : '¡Has completado tu camino!'}
        </h1>
        <BarraProgreso pasos={tracker.pasos} />
      </Cabecera>

      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-2.5">
        {pasoHecho && (
          <p role="status" className="m-0 rounded-2xl bg-salvia-claro px-4 py-3 text-sm font-semibold text-salvia-oscuro">
            ¡Bien hecho! Has completado «{pasoHecho}».
          </p>
        )}

        {pasoActual && tracker.voy_bien && (
          <VoyBien datos={tracker.voy_bien} dependeDe={pasoActual.depende_de_texto} />
        )}

        {pasoActual ? (
          <Tarjeta className="flex flex-col gap-1.5">
            <Titulo2>Tu próximo paso</Titulo2>
            <p className="m-0 mb-1.5 text-sm leading-5 text-texto">{pasoActual.siguiente_accion}</p>
            <BotonPrincipal to={`/app/paso/${pasoActual.id}`}>Ver cómo hacerlo</BotonPrincipal>
          </Tarjeta>
        ) : (
          <Tarjeta className="flex flex-col gap-1.5">
            <Titulo2>Bienvenida a Irlanda</Titulo2>
            <p className="m-0 text-sm leading-5 text-texto">
              Has terminado todos los pasos. El equipo sigue aquí si necesitas cualquier cosa.
            </p>
          </Tarjeta>
        )}

        {pasoActual && pasoActual.tareas.length > 0 && (
          <Tarjeta className="pb-1.5">
            <div className="mb-1 flex items-center justify-between">
              <Titulo2>Esta fase</Titulo2>
              <Link to="/app/camino" className="-my-2.5 py-2.5 text-[13px] font-bold text-coral no-underline">
                Ver todos mis pasos
              </Link>
            </div>
            <ul className="m-0 list-none p-0">
              {pasoActual.tareas.map((t) => (
                <li key={t.id} className="flex items-center gap-3 border-t border-linea py-2">
                  <CasillaEstado estado={t.estado} pequena />
                  <span className="flex flex-col gap-px">
                    <span className="text-sm leading-[18px]">{t.titulo}</span>
                    {t.nota && <span className="text-xs text-suave">{t.nota}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}

        {/* Sin tarjeta "Esta fase" (paso sin tareas o camino terminado), el enlace a Mi camino va suelto. */}
        {!(pasoActual && pasoActual.tareas.length > 0) && (
          <Link to="/app/camino" className="self-center py-2.5 text-sm font-bold text-coral no-underline">
            Ver todos mis pasos
          </Link>
        )}

        <button
          type="button"
          onClick={salir}
          className="h-11 self-center border-0 bg-transparent px-3 font-sans text-[13px] font-semibold text-suave underline"
        >
          Cambiar de perfil (demo)
        </button>
      </div>
    </>
  )
}
