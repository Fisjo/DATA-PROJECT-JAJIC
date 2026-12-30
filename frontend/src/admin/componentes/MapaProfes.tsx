import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { CiudadResumen } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { Vacio } from '../comunes'
import { CONTORNOS, situar } from '../mapa'
import { nombrePais } from '../utilidades'

const EN_LISTA = 8

/** Dónde está cada profe hoy: mapa por país y ranking de ciudades. Todo lleva a la lista filtrada. */
export function MapaProfes({ ciudades, sinCiudad }: { ciudades: CiudadResumen[]; sinCiudad: number }) {
  const navigate = useNavigate()
  const porPais = new Map<string, number>()
  for (const c of ciudades) porPais.set(c.pais, (porPais.get(c.pais) ?? 0) + c.total)
  // Primero los destinos y al final España, de donde salen.
  const paises = [...porPais.keys()].sort((a, b) => Number(a === 'ES') - Number(b === 'ES') || a.localeCompare(b))
  const [pais, setPais] = useState(paises[0])
  const [resaltada, setResaltada] = useState<number | null>(null)
  const [todas, setTodas] = useState(false)

  const suyas = ciudades.filter((c) => c.pais === pais)
  const max = Math.max(...suyas.map((c) => c.total), 1)
  const contorno = CONTORNOS[pais]
  const ir = (id: number) => `/admin/profes?ciudad=${id}`

  return (
    <Tarjeta className="flex flex-col gap-5 px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Titulo2 className="text-xl">Dónde están</Titulo2>
          <p className="m-0 mt-1 text-sm text-suave">
            La ciudad en la que está hoy cada profe.
            {sinCiudad > 0 && ` Faltan ${sinCiudad} por situar: se pone en su ficha.`}
          </p>
        </div>
        <div role="group" aria-label="País" className="flex gap-1 rounded-full bg-fondo-gris p-1">
          {paises.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === pais}
              onClick={() => {
                setPais(p)
                setTodas(false)
              }}
              className={`h-9 rounded-full px-4 font-sans text-sm font-bold transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                p === pais ? 'bg-white text-coral shadow-tarjeta' : 'text-texto hover:text-tinta'
              }`}
            >
              {nombrePais(p)} <span className="font-semibold text-suave tabular-nums">{porPais.get(p)}</span>
            </button>
          ))}
        </div>
      </div>
      {suyas.length === 0 ? (
        <Vacio>Todavía no hay ninguna profe con ciudad.</Vacio>
      ) : (
        <div className={`grid items-center gap-8 ${contorno ? 'grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]' : ''}`}>
          {contorno && (
            <div className="flex justify-center rounded-2xl bg-cielo-claro p-4">
              {/* Las mismas ciudades están en la lista de al lado, que es la versión accesible con teclado. */}
              <svg viewBox={`0 0 ${contorno.ancho} ${contorno.alto}`} className="h-[400px] w-full" aria-hidden="true">
                <path d={contorno.vecino} className="fill-white/60" />
                <path d={contorno.tierra} className="fill-white stroke-cielo" strokeWidth="1.2" strokeLinejoin="round" />
                {suyas.map((c) => {
                  const p = situar(contorno, c.lat, c.lon)
                  if (!p) return null
                  const r = 5 + 15 * Math.sqrt(c.total / max)
                  const activa = resaltada === c.id
                  return (
                    <g
                      key={c.id}
                      onClick={() => navigate(ir(c.id))}
                      onMouseEnter={() => setResaltada(c.id)}
                      onMouseLeave={() => setResaltada(null)}
                      className="cursor-pointer"
                    >
                      <title>{`${c.nombre}: ${c.total} profes, ${c.parado} retrasadas o paradas`}</title>
                      <circle cx={p.x} cy={p.y} r={Math.max(r, 12)} fill="transparent" />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={r}
                        className={`stroke-white transition ${activa ? 'fill-coral-oscuro' : 'fill-coral-vivo/80'}`}
                        strokeWidth="2"
                      />
                    </g>
                  )
                })}
                {/* Nombre solo de la ciudad resaltada o de la que más profes tiene. */}
                {suyas
                  .filter((c, i) => (resaltada ? c.id === resaltada : i === 0))
                  .map((c) => {
                    const p = situar(contorno, c.lat, c.lon)
                    if (!p) return null
                    // Encima del punto, para no tapar las ciudades de al lado.
                    const r = 5 + 15 * Math.sqrt(c.total / max)
                    return (
                      <text
                        key={c.id}
                        x={p.x}
                        y={p.y - r - 7}
                        textAnchor="middle"
                        className="pointer-events-none fill-tinta stroke-white text-[15px] font-bold"
                        strokeWidth="4"
                        paintOrder="stroke"
                      >
                        {c.nombre} · {c.total}
                      </text>
                    )
                  })}
              </svg>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <ol className="m-0 flex list-none flex-col p-0">
              {suyas.slice(0, todas ? undefined : EN_LISTA).map((c) => (
                <li key={c.id}>
                  <Link
                    to={ir(c.id)}
                    onMouseEnter={() => setResaltada(c.id)}
                    onMouseLeave={() => setResaltada(null)}
                    onFocus={() => setResaltada(c.id)}
                    onBlur={() => setResaltada(null)}
                    className={`grid grid-cols-[120px_minmax(0,1fr)_28px_130px] items-center gap-3 rounded-xl px-3 py-2 text-sm text-tinta no-underline outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                      resaltada === c.id ? 'bg-crema' : ''
                    }`}
                  >
                    <span className="truncate font-semibold" title={c.nombre}>
                      {c.nombre}
                    </span>
                    <span className="h-2 rounded-r bg-coral-vivo" style={{ width: `${Math.max((c.total / max) * 100, 3)}%` }} />
                    <strong className="text-right tabular-nums">{c.total}</strong>
                    <span className="text-xs text-suave">{c.parado > 0 && `${c.parado} con retraso`}</span>
                  </Link>
                </li>
              ))}
            </ol>
            {suyas.length > EN_LISTA && (
              <button type="button" onClick={() => setTodas((t) => !t)} className="self-start px-3 text-sm font-bold text-coral">
                {todas ? 'Ver menos' : `Ver las ${suyas.length} ciudades`}
              </button>
            )}
          </div>
        </div>
      )}
    </Tarjeta>
  )
}
