import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { EstadoSemaforo } from '../../api/tipos'
import type { EtapaViaje, ViajeRuta } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { IconoFlecha } from '../../componentes/Iconos'
import { CajaError, Cargando, TarjetaProfe, Vacio } from '../comunes'
import { claseBoton2, dias, nombrePais, usePeticion } from '../utilidades'
import { ALTO_VIAJE, ANCHO_ETAPA, arcos, etapaAtascada, puntosViaje, radio, trazado } from '../viaje'

const ESTADOS: { clave: EstadoSemaforo; texto: string; punto: string; trazo: string }[] = [
  { clave: 'normal', texto: 'Van bien', punto: 'bg-bien', trazo: 'stroke-bien' },
  { clave: 'mas_lento', texto: 'Algo más lentas', punto: 'bg-lento', trazo: 'stroke-lento' },
  { clave: 'parado', texto: 'Retrasadas o paradas', punto: 'bg-parado', trazo: 'stroke-parado' },
]

/** Aro partido por semáforo con el número de profes en el centro. */
function Aro({ etapa, max, foco }: { etapa: EtapaViaje; max: number; foco: EstadoSemaforo | null }) {
  const r = radio(etapa.total, max)
  const lado = (r + 5) * 2
  const vuelta = 2 * Math.PI * r
  const partes = arcos(etapa)
  const hueco = partes.length > 1 ? 2 : 0
  return (
    <span className="relative flex items-center justify-center" style={{ width: lado, height: lado }}>
      <svg width={lado} height={lado} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={lado / 2} cy={lado / 2} r={r} className="fill-white stroke-fondo-gris" strokeWidth="7" />
        {partes.map((a) => (
          <circle
            key={a.estado}
            cx={lado / 2}
            cy={lado / 2}
            r={r}
            fill="none"
            strokeWidth="7"
            strokeDasharray={`${Math.max(a.tam * vuelta - hueco, 1)} ${vuelta}`}
            strokeDashoffset={-a.inicio * vuelta}
            className={`transition-opacity ${ESTADOS.find((e) => e.clave === a.estado)!.trazo} ${foco && foco !== a.estado ? 'opacity-15' : ''}`}
          />
        ))}
      </svg>
      <span className={`relative font-titulo font-bold tabular-nums ${etapa.total ? 'text-lg text-tinta' : 'text-sm text-suave'}`}>
        {foco ? etapa[foco] : etapa.total}
      </span>
    </span>
  )
}

/** Panel de la etapa elegida: cuánto dura, cómo van y quién está en ella. */
function DetalleEtapa({ viaje, etapa, foco }: { viaje: ViajeRuta; etapa: EtapaViaje; foco: EstadoSemaforo | null }) {
  const filtros = { ruta: viaje.ruta_id, paso: etapa.paso_id, estado: 'activa' as const, semaforo: foco ?? undefined }
  const quien = usePeticion(
    () => adminApi.listarProfes({ ...filtros, orden: 'atencion', por_pagina: 4 }),
    [viaje.ruta_id, etapa.paso_id, foco],
  )
  const enlace = (semaforo?: EstadoSemaforo) =>
    `/admin/profes?ruta=${viaje.ruta_id}&paso=${etapa.paso_id}&estado=activa${semaforo ? `&semaforo=${semaforo}` : ''}`
  const total = quien.datos?.total ?? 0

  return (
    <div className="grid grid-cols-[250px_minmax(0,1fr)] gap-6 rounded-2xl bg-crema p-5">
      <div className="flex flex-col gap-3">
        <div>
          <p className="m-0 text-xs font-bold text-coral">Etapa {etapa.orden}</p>
          <h3 className="m-0 font-titulo text-lg leading-tight font-bold">{etapa.paso}</h3>
          <p className="m-0 mt-1 text-sm text-texto">
            {etapa.dias_esperados !== null && `Se espera que dure ${dias(etapa.dias_esperados)}. `}
            {etapa.mediana !== null && `En la práctica, la mitad la termina en ${dias(Math.round(etapa.mediana))}.`}
          </p>
        </div>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {ESTADOS.map((e) => (
            <li key={e.clave}>
              <Link
                to={enlace(e.clave)}
                className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-1 text-sm text-texto no-underline hover:bg-white focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none"
              >
                <span className={`size-2.5 rounded-full ${e.punto}`} aria-hidden="true" />
                {e.texto}
                <strong className="ml-auto text-tinta tabular-nums">{etapa[e.clave]}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {quien.error && <CajaError mensaje={quien.error} reintentar={quien.recargar} />}
        {!quien.datos && quien.cargando && <Cargando />}
        {quien.datos && total === 0 && <Vacio>No hay ninguna profe aquí ahora mismo.</Vacio>}
        {quien.datos && total > 0 && (
          <>
            <div className={`grid grid-cols-2 gap-3 transition-opacity ${quien.cargando ? 'opacity-50' : ''}`}>
              {quien.datos.profes.map((p) => (
                <TarjetaProfe key={p.id} profe={p} compacta />
              ))}
            </div>
            <Link to={enlace(foco ?? undefined)} className={`self-start ${claseBoton2}`}>
              {total === 1 ? 'Verla en Profes' : `Ver las ${total} en Profes`}
              <IconoFlecha />
            </Link>
          </>
        )}
      </div>
    </div>
  )
}

/** Las profes de cada curso como un viaje: una parada por etapa y la llegada al final. */
export function Viaje({ viajes }: { viajes: ViajeRuta[] }) {
  // Se empieza por el curso con más profes en camino.
  const [rutaId, setRutaId] = useState(() => [...viajes].sort((a, b) => b.en_viaje - a.en_viaje)[0]?.ruta_id)
  const [elegida, setElegida] = useState<number | null>(null)
  const [foco, setFoco] = useState<EstadoSemaforo | null>(null)
  const viaje = viajes.find((v) => v.ruta_id === rutaId) ?? viajes[0]
  if (!viaje) return null

  const etapa = viaje.etapas.find((e) => e.paso_id === elegida) ?? etapaAtascada(viaje.etapas)
  const max = Math.max(...viaje.etapas.map((e) => e.total), 0)
  const puntos = puntosViaje(viaje.etapas.length + 1)
  const ancho = puntos.length * ANCHO_ETAPA
  const llegada = puntos[puntos.length - 1]
  const destino = nombrePais(viaje.pais)

  return (
    <Tarjeta className="flex flex-col gap-4 px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Titulo2 className="text-xl">El viaje de tus profes</Titulo2>
          <p className="m-0 mt-1 text-sm text-suave">Cuántas hay en cada etapa y cómo van. Pincha una parada para ver quién está.</p>
        </div>
        <div role="group" aria-label="Curso" className="flex flex-wrap gap-1 rounded-full bg-fondo-gris p-1">
          {viajes.map((v) => (
            <button
              key={v.ruta_id}
              type="button"
              aria-pressed={v.ruta_id === viaje.ruta_id}
              onClick={() => {
                setRutaId(v.ruta_id)
                setElegida(null)
              }}
              className={`h-9 rounded-full px-4 font-sans text-sm font-bold transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                v.ruta_id === viaje.ruta_id ? 'bg-white text-coral shadow-tarjeta' : 'text-texto hover:text-tinta'
              }`}
            >
              {v.ruta} <span className="font-semibold text-suave tabular-nums">{v.en_viaje}</span>
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Resaltar por cómo van" className="flex flex-wrap gap-2">
        {ESTADOS.map((e) => (
          <button
            key={e.clave}
            type="button"
            aria-pressed={foco === e.clave}
            onClick={() => setFoco(foco === e.clave ? null : e.clave)}
            className={`flex h-8 items-center gap-2 rounded-full border px-3 font-sans text-[13px] font-semibold text-texto transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
              foco === e.clave ? 'border-tinta bg-white' : 'border-transparent hover:border-borde'
            }`}
          >
            <span className={`size-2.5 rounded-full ${e.punto}`} aria-hidden="true" />
            {e.texto}
            <strong className="text-tinta tabular-nums">{viaje.etapas.reduce((s, x) => s + x[e.clave], 0)}</strong>
          </button>
        ))}
      </div>

      {viaje.etapas.length === 0 ? (
        <Vacio>Este curso todavía no tiene etapas.</Vacio>
      ) : (
        <div className="-mx-6 overflow-x-auto px-6">
          <div className="relative mx-auto" style={{ width: ancho, height: ALTO_VIAJE }}>
            <svg width={ancho} height={ALTO_VIAJE} className="absolute inset-0" aria-hidden="true">
              <path d={trazado(puntos)} fill="none" className="stroke-rosa" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
            </svg>
            <ol className="m-0 list-none p-0">
              {viaje.etapas.map((e, i) => {
                const activa = etapa?.paso_id === e.paso_id
                const mitad = radio(e.total, max) + 5
                return (
                  <li key={e.paso_id}>
                    <button
                      type="button"
                      aria-pressed={activa}
                      aria-label={`Etapa ${e.orden}, ${e.paso}: ${e.total} profes. ${e.normal} van bien, ${e.mas_lento} algo más lentas, ${e.parado} retrasadas o paradas.`}
                      title={`${e.paso}: ${e.normal} van bien · ${e.mas_lento} algo más lentas · ${e.parado} retrasadas o paradas`}
                      onClick={() => setElegida(e.paso_id)}
                      className="group absolute flex -translate-x-1/2 flex-col items-center gap-1.5 border-0 bg-transparent p-0 font-sans outline-none"
                      style={{ left: puntos[i].x, top: puntos[i].y - mitad, width: ANCHO_ETAPA - 10 }}
                    >
                      <span
                        className={`rounded-full transition group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-coral ${
                          activa ? 'shadow-alta ring-2 ring-tinta ring-offset-2' : ''
                        }`}
                      >
                        <Aro etapa={e} max={max} foco={foco} />
                      </span>
                      <span className={`rounded-lg bg-white px-1.5 text-[13px] leading-tight ${activa ? 'font-bold text-tinta' : 'font-semibold text-texto'}`}>
                        {e.paso}
                      </span>
                    </button>
                  </li>
                )
              })}
              <li>
                <Link
                  to={`/admin/profes?ruta=${viaje.ruta_id}&estado=llegada`}
                  className="group absolute flex -translate-x-1/2 flex-col items-center gap-1.5 text-tinta no-underline outline-none"
                  style={{ left: llegada.x, top: llegada.y - 44, width: ANCHO_ETAPA - 10 }}
                >
                  <span className="relative flex size-[88px] items-center justify-center rounded-full bg-mostaza-claro transition group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-coral">
                    <img src="/marca/avion.webp" alt="" className="absolute -top-5 -right-4 w-14 animate-flotar" />
                    <span className="font-titulo text-2xl font-bold tabular-nums">{viaje.llegadas}</span>
                  </span>
                  <span className="rounded-lg bg-white px-1.5 text-center text-[13px] font-bold">Ya en {destino}</span>
                </Link>
              </li>
            </ol>
          </div>
        </div>
      )}
      {etapa && <DetalleEtapa viaje={viaje} etapa={etapa} foco={foco} />}
    </Tarjeta>
  )
}
