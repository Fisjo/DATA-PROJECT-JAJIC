import { Link, useParams } from 'react-router-dom'
import type { EstadoPaso, Paso, Recurso } from '../../api/tipos'
import { Cabecera, CasillaEstado, Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { IconoDocumento, IconoEnlace, IconoPlay, IconoSeguir } from '../../componentes/Iconos'
import { pasosAula, textoRecursos } from '../aula'
import { useTracker } from '../contexto'

const ICONO_RECURSO: Record<Recurso['tipo'], { clase: string; Icono: () => React.ReactNode }> = {
  video: { clase: 'bg-tinta text-white', Icono: () => <IconoPlay size={18} /> },
  enlace: { clase: 'bg-salvia-claro text-salvia-oscuro', Icono: () => <IconoEnlace /> },
  material: { clase: 'bg-sobre text-miel', Icono: () => <IconoDocumento /> },
}

const CHIP_PASO: Record<EstadoPaso, { texto: string; clase: string }> = {
  en_curso: { texto: 'Estás aquí', clase: 'bg-coral-chip text-coral' },
  hecho: { texto: 'Hecho', clase: 'bg-salvia-claro text-salvia-oscuro' },
  pendiente: { texto: 'Más adelante', clase: 'bg-fondo-gris text-suave' },
}

function FilaRecurso({ recurso, primera }: { recurso: Recurso; primera: boolean }) {
  const { clase, Icono } = ICONO_RECURSO[recurso.tipo]
  return (
    <li className={primera ? '' : 'border-t border-linea'}>
      <a
        href={recurso.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 py-2.5 text-tinta no-underline"
      >
        <span className={`flex size-10 flex-none items-center justify-center rounded-xl ${clase}`}>
          <Icono />
        </span>
        <span className="flex flex-1 flex-col gap-px">
          <span className="text-sm leading-[18px] font-semibold">{recurso.titulo}</span>
          <span className="text-xs text-suave">
            {recurso.detalle}
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </span>
        </span>
        <span className="text-suave">
          <IconoSeguir />
        </span>
      </a>
    </li>
  )
}

/** Casilla pequeña: check si está hecho; si no, el número del paso. */
function CasillaNumero({ paso }: { paso: Paso }) {
  if (paso.estado === 'hecho') return <CasillaEstado estado="hecho" pequena />
  const borde = paso.estado === 'en_curso' ? 'border-coral text-coral' : 'border-borde text-suave'
  return (
    <span
      className={`box-border flex size-[22px] flex-none items-center justify-center rounded-[7px] border-2 bg-white text-[11px] font-bold ${borde}`}
    >
      {paso.orden}
    </span>
  )
}

/** Aula: los vídeos y materiales de cada paso, empezando por el paso en el que está la profe. */
export function Aula() {
  const { pasoId } = useParams()
  const { tracker } = useTracker()
  const { principal, otros } = pasosAula(tracker.pasos, pasoId)

  return (
    <>
      <Cabecera className="px-5 pt-[22px] pb-[18px]">
        <p className="m-0 mb-1.5 text-[13px] font-semibold">{tracker.programa_texto}</p>
        <h1 className="m-0 font-titulo text-[25px] leading-[1.12] font-normal">Aula</h1>
        <p className="m-0 mt-1.5 text-sm leading-5">Vídeos y materiales, paso a paso</p>
      </Cabecera>

      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-2.5">
        {principal && (
          <Tarjeta className="pb-1">
            <div className="mb-1 flex flex-wrap items-center gap-2.5">
              <Titulo2>
                Paso {principal.orden} · {principal.nombre}
              </Titulo2>
              <span className={`rounded-xl px-2.5 py-1 text-xs font-bold ${CHIP_PASO[principal.estado].clase}`}>
                {CHIP_PASO[principal.estado].texto}
              </span>
            </div>
            {principal.recursos.length > 0 ? (
              <ul className="m-0 list-none p-0" aria-label={`Recursos del paso ${principal.orden}`}>
                {principal.recursos.map((r, i) => (
                  <FilaRecurso key={r.id} recurso={r} primera={i === 0} />
                ))}
              </ul>
            ) : (
              <p className="m-0 py-2.5 text-sm text-suave">Este paso todavía no tiene vídeos ni materiales.</p>
            )}
          </Tarjeta>
        )}

        {otros.length > 0 && (
          <>
            <Titulo2 className="mx-1 mt-1.5">Otros pasos</Titulo2>
            <Tarjeta className="py-1">
              <ul className="m-0 list-none p-0">
                {otros.map((paso, i) => (
                  <li key={paso.id} className={i === 0 ? '' : 'border-t border-linea'}>
                    <Link
                      to={`/app/aula/${paso.id}`}
                      className="flex items-center gap-3 py-[11px] text-tinta no-underline"
                    >
                      <CasillaNumero paso={paso} />
                      <span className="flex flex-1 flex-col gap-px">
                        <span className="text-sm leading-[18px]">
                          Paso {paso.orden} · {paso.nombre}
                          {paso.estado === 'en_curso' && <span className="text-suave"> · Estás aquí</span>}
                        </span>
                        <span className="text-xs text-suave">{textoRecursos(paso.recursos.length)}</span>
                      </span>
                      <span className="text-suave">
                        <IconoSeguir />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          </>
        )}
      </div>
    </>
  )
}
