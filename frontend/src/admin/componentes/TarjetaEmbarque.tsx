import type { ReactNode } from 'react'
import type { PasoCurso } from '../../api/tiposAdmin'
import { IconoCheck } from '../../componentes/Iconos'

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-xs text-suave">{etiqueta}</dt>
      <dd className="m-0 truncate text-sm font-bold">{children || '—'}</dd>
    </div>
  )
}

/** Vista previa del alta: se va rellenando sola mientras el equipo responde. */
export function TarjetaEmbarque({
  nombre,
  origen,
  destino,
  curso,
  ingles,
  papeles,
  pasos,
  hechos,
}: {
  nombre: string
  origen: string | null
  destino: string | null
  curso: string | null
  ingles: string | null
  papeles: string | null
  pasos: PasoCurso[]
  hechos: number[]
}) {
  const actual = pasos.find((p) => !hechos.includes(p.id))
  return (
    <section aria-label="Vista previa" className="overflow-hidden rounded-[24px] bg-white shadow-alta">
      <div className="cabecera-atardecer relative px-6 pt-5 pb-6">
        <img src="/marca/avion.webp" alt="" className="absolute top-2 right-3 w-20 animate-flotar" />
        <p className="m-0 text-xs font-bold text-texto">Tarjeta de embarque</p>
        <p className="m-0 mt-1 max-w-[210px] truncate font-titulo text-xl leading-tight font-bold">{nombre.trim() || 'Tu nueva profe'}</p>
      </div>
      {/* Muescas del billete */}
      <div className="relative border-t-2 border-dashed border-borde" aria-hidden="true">
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-crema" />
        <span className="absolute -top-3 -right-3 size-6 rounded-full bg-crema" />
      </div>
      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 px-6 pt-5 pb-4">
        <Dato etiqueta="Sale de">{origen}</Dato>
        <Dato etiqueta="Llega a">{destino}</Dato>
        <Dato etiqueta="Curso">{curso}</Dato>
        <Dato etiqueta="Inglés">{ingles}</Dato>
        <div className="col-span-2">
          <Dato etiqueta="Papeles que faltan">{papeles}</Dato>
        </div>
      </dl>
      {pasos.length > 0 && (
        <ol className="m-0 list-none border-t border-linea px-6 py-4" aria-label="Así empezará su camino">
          {pasos.map((p, i) => {
            const hecho = hechos.includes(p.id)
            const aqui = p.id === actual?.id
            return (
              <li key={p.id} className="relative flex items-center gap-3 pb-3 text-sm last:pb-0">
                {i < pasos.length - 1 && <span aria-hidden="true" className="absolute top-5 bottom-0 left-[9px] w-0.5 bg-linea" />}
                <span
                  className={`relative flex size-5 flex-none items-center justify-center rounded-full ${
                    hecho ? 'bg-bien text-white' : aqui ? 'border-[5px] border-coral bg-white' : 'border-2 border-borde bg-white'
                  }`}
                >
                  {hecho && <IconoCheck size={11} />}
                </span>
                <span className={aqui ? 'font-bold' : hecho ? 'text-suave' : 'text-texto'}>{p.nombre}</span>
                {aqui && <span className="ml-auto rounded-full bg-coral-claro px-2 py-0.5 text-xs font-bold text-coral-oscuro">Empieza aquí</span>}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
