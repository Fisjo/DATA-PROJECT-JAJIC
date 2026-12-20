import { Link, useNavigate } from 'react-router-dom'
import type { Paso } from '../../api/tipos'
import { BarraProgreso, BotonPrincipal, Cabecera, CasillaEstado, Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { fechaCorta } from '../../fechas'
import { useTracker } from '../contexto'

function subtitulo(paso: Paso): string {
  if (paso.estado === 'hecho' && paso.fecha_real) return `Hecho el ${fechaCorta(paso.fecha_real)}`
  if (paso.estado === 'en_curso') return `Estás aquí · Depende de: ${paso.depende_de_texto}`
  return `Depende de: ${paso.depende_de_texto}`
}

/** "Mi camino": todos los pasos de la ruta con su estado. */
export function Camino() {
  const { tracker } = useTracker()
  const navigate = useNavigate()
  const hechos = tracker.pasos.filter((p) => p.estado === 'hecho').length

  return (
    <>
      <Cabecera className="px-5 pt-[22px] pb-[18px]">
        <p className="m-0 mb-1.5 text-[13px] font-semibold">{tracker.programa_texto}</p>
        <h1 className="m-0 font-titulo text-[25px] leading-[1.12] font-normal">Mi camino a Irlanda</h1>
        <p className="m-0 mt-1.5 text-sm font-semibold">
          {hechos} de {tracker.pasos.length} pasos hechos
        </p>
        <BarraProgreso pasos={tracker.pasos} />
      </Cabecera>

      <div className="flex flex-col gap-3 px-4 pt-3.5 pb-2.5">
        <Tarjeta className="py-1.5">
          <ol className="m-0 list-none p-0">
            {tracker.pasos.map((paso, i) => {
              const actual = paso.estado === 'en_curso'
              const ultimo = i === tracker.pasos.length - 1
              return (
                <li key={paso.id}>
                  <Link
                    to={`/app/paso/${paso.id}`}
                    aria-current={actual ? 'step' : undefined}
                    className={`flex items-center gap-3.5 text-tinta no-underline ${
                      actual
                        ? '-mx-1 my-1 rounded-2xl border-2 border-coral bg-coral-claro p-3'
                        : `py-3 ${ultimo ? '' : 'border-b border-linea'}`
                    }`}
                  >
                    <CasillaEstado estado={paso.estado} />
                    <span className="flex flex-col gap-[3px]">
                      <span className={`text-[15px] font-bold ${paso.estado === 'pendiente' ? 'text-suave' : ''}`}>
                        {paso.orden}. {paso.nombre}
                      </span>
                      <span className={`text-xs ${actual ? 'text-texto' : 'text-suave'}`}>{subtitulo(paso)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </Tarjeta>

        <Tarjeta className="flex flex-col gap-1.5">
          <Titulo2>¿Algo no te cuadra?</Titulo2>
          <p className="m-0 mb-1.5 text-sm leading-5 text-texto">Escríbenos y el equipo te echa una mano.</p>
          <BotonPrincipal onClick={() => navigate('/app/ayuda')}>Pedir ayuda</BotonPrincipal>
        </Tarjeta>
      </div>
    </>
  )
}
