import { useState, type ReactNode } from 'react'
import { IconoAgarrar } from '../../componentes/Iconos'
import { mover } from '../curso'

/** Etapas en vertical: se ordenan arrastrando o con las flechas (teclado). */
export function ListaOrdenable<T extends { clave: string | number; nombre: string }>({
  elementos,
  onOrdenar,
  children,
}: {
  elementos: T[]
  onOrdenar: (nuevos: T[]) => void
  children: (elemento: T, indice: number) => ReactNode
}) {
  const [arrastrado, setArrastrado] = useState<number | null>(null)
  const [encima, setEncima] = useState<number | null>(null)
  const flecha = 'rounded px-1 text-sm leading-none text-suave outline-none hover:text-coral focus-visible:ring-2 focus-visible:ring-coral disabled:invisible'

  return (
    <ol className="m-0 flex list-none flex-col p-0" aria-label="Etapas del curso">
      {elementos.map((e, i) => (
        <li
          key={e.clave}
          onDragOver={(ev) => {
            if (arrastrado === null) return
            ev.preventDefault()
            setEncima(i)
          }}
          onDrop={(ev) => {
            ev.preventDefault()
            if (arrastrado !== null && arrastrado !== i) onOrdenar(mover(elementos, arrastrado, i))
            setArrastrado(null)
            setEncima(null)
          }}
          className={`relative flex items-center gap-1 pb-2.5 transition-opacity ${arrastrado === i ? 'opacity-40' : ''}`}
        >
          {/* Línea de puntos del viaje, de una etapa a la siguiente. */}
          {i < elementos.length - 1 && (
            <span aria-hidden="true" className="absolute top-1/2 left-[62px] h-full border-l-[3px] border-dotted border-rosa" />
          )}
          {encima === i && arrastrado !== null && arrastrado !== i && (
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 z-10 h-1 rounded-full bg-coral ${arrastrado > i ? '-top-1.5' : 'bottom-0.5'}`}
            />
          )}
          <span
            draggable
            onDragStart={(ev) => {
              ev.dataTransfer.effectAllowed = 'move'
              ev.dataTransfer.setData('text/plain', String(i))
              setArrastrado(i)
            }}
            onDragEnd={() => {
              setArrastrado(null)
              setEncima(null)
            }}
            title="Arrastra para cambiar el orden"
            className="cursor-grab px-0.5 text-borde hover:text-suave active:cursor-grabbing"
          >
            <IconoAgarrar />
          </span>
          <span className="flex w-5 flex-col gap-1">
            <button type="button" className={flecha} disabled={i === 0} aria-label={`Subir ${e.nombre || `etapa ${i + 1}`}`} onClick={() => onOrdenar(mover(elementos, i, i - 1))}>
              ↑
            </button>
            <button
              type="button"
              className={flecha}
              disabled={i === elementos.length - 1}
              aria-label={`Bajar ${e.nombre || `etapa ${i + 1}`}`}
              onClick={() => onOrdenar(mover(elementos, i, i + 1))}
            >
              ↓
            </button>
          </span>
          <div className="relative min-w-0 flex-1">{children(e, i)}</div>
        </li>
      ))}
    </ol>
  )
}
