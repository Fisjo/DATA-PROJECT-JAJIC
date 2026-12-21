import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { EstadoSemaforo } from '../../api/tipos'
import type { Resumen as DatosResumen, DuracionesRuta } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { ChipSemaforo } from '../../componentes/ChipSemaforo'
import { Aviso, CajaError, Cargando, PaginaAdmin } from '../comunes'
import { claseBotonCabecera, textoPrograma, usePeticion } from '../utilidades'

function Kpi({ etiqueta, valor, detalle, to }: { etiqueta: string; valor: number; detalle?: string; to?: string }) {
  const cuerpo = (
    <>
      <span className="text-sm font-semibold text-suave">{etiqueta}</span>
      <span className="font-titulo text-[34px] leading-none text-tinta tabular-nums">{valor}</span>
      {detalle && <span className="text-xs text-suave">{detalle}</span>}
    </>
  )
  const clase = 'flex flex-col gap-2 rounded-[20px] border border-borde bg-white px-5 py-4 no-underline'
  return to ? (
    <Link to={to} className={`${clase} hover:border-coral focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none`}>
      {cuerpo}
    </Link>
  ) : (
    <div className={clase}>{cuerpo}</div>
  )
}

/** Barras horizontales de una sola serie: un solo color, el valor escrito al lado y en el tooltip. */
function Barras({
  filas,
  max,
  apilado = false,
}: {
  filas: { clave: string; texto: string; total: number }[]
  max: number
  apilado?: boolean
}) {
  return (
    <ul className={`m-0 flex list-none flex-col p-0 ${apilado ? 'gap-2.5' : 'gap-2'}`}>
      {filas.map((f) => (
        <li
          key={f.clave}
          className={`grid items-center gap-x-3 text-sm ${
            apilado ? 'grid-cols-[minmax(0,1fr)_2.5rem]' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_2.5rem]'
          }`}
        >
          <span className={`text-texto ${apilado ? 'col-span-2 leading-5' : 'truncate'}`} title={f.texto}>
            {f.texto}
          </span>
          <span className="h-2.5 rounded-[4px] bg-fondo-gris" title={`${f.texto}: ${f.total} profes`}>
            <span
              className="block h-full rounded-[4px] bg-salvia"
              style={{ width: `${max ? Math.max((f.total / max) * 100, f.total ? 2 : 0) : 0}%` }}
            />
          </span>
          <span className="text-right font-bold text-tinta tabular-nums">{f.total}</span>
        </li>
      ))}
    </ul>
  )
}

function PorPaso({ datos }: { datos: DatosResumen }) {
  const rutas = [...new Set(datos.por_paso.map((p) => p.ruta))]
  const max = Math.max(0, ...datos.por_paso.map((p) => p.total))
  return (
    <Tarjeta className="flex flex-col gap-4 px-5 py-5">
      <div>
        <Titulo2>Profes activas por paso</Titulo2>
        <p className="m-0 mt-1 text-xs text-suave">Paso en curso de cada profe activa, por ruta.</p>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {rutas.map((ruta) => (
          <div key={ruta} className="flex flex-col gap-2">
            <h3 className="m-0 text-sm font-bold text-tinta">{ruta}</h3>
            <Barras
              apilado
              max={max}
              filas={datos.por_paso
                .filter((p) => p.ruta === ruta)
                .map((p) => ({ clave: `${ruta}-${p.orden}`, texto: `${p.orden}. ${p.paso}`, total: p.total }))}
            />
          </div>
        ))}
      </div>
    </Tarjeta>
  )
}

function Semaforo({ datos }: { datos: DatosResumen }) {
  const total = datos.semaforo.reduce((s, c) => s + c.total, 0)
  return (
    <Tarjeta className="flex flex-col gap-4 px-5 py-5">
      <div>
        <Titulo2>Semáforo</Titulo2>
        <p className="m-0 mt-1 text-xs text-suave">Profes activas con un paso en curso.</p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {datos.semaforo.map((c) => (
          <li key={c.clave} className="flex items-center justify-between gap-3">
            <Link
              to={`/admin/profes?semaforo=${c.clave}&estado=activa`}
              className="rounded-xl no-underline focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none"
            >
              <ChipSemaforo estado={c.clave as EstadoSemaforo} className="whitespace-nowrap" />
            </Link>
            <span className="text-sm text-suave tabular-nums">
              <strong className="text-base text-tinta">{c.total}</strong>
              {total > 0 && ` · ${Math.round((c.total / total) * 100)} %`}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-2 border-t border-linea pt-4">
        <h3 className="m-0 mb-2 text-sm font-bold text-tinta">Por programa</h3>
        <Barras
          max={Math.max(0, ...datos.por_programa.map((p) => p.total))}
          filas={datos.por_programa.map((p) => ({ ...p, texto: textoPrograma(p.texto) }))}
        />
      </div>
    </Tarjeta>
  )
}

function Duraciones({ rutas }: { rutas: DuracionesRuta[] }) {
  return (
    <Tarjeta className="flex flex-col gap-4 px-5 py-5">
      <div>
        <Titulo2>Duración por paso</Titulo2>
        <p className="m-0 mt-1 text-xs text-suave">
          Días reales (pasos cerrados en la app) frente a los días esperados de cada paso. Con menos de 10 casos, el
          semáforo usa los días esperados.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {rutas.map((r) => (
          <table key={r.ruta_id} className="w-full border-collapse text-sm">
            <caption className="mb-2 text-left text-sm font-bold text-tinta">{r.ruta}</caption>
            <thead>
              <tr className="text-left text-xs text-suave">
                <th scope="col" className="py-1.5 font-semibold">Paso</th>
                <th scope="col" className="w-16 py-1.5 text-right font-semibold">Esperado</th>
                <th scope="col" className="w-16 py-1.5 text-right font-semibold">Mediana</th>
                <th scope="col" className="w-14 py-1.5 text-right font-semibold">Casos</th>
              </tr>
            </thead>
            <tbody>
              {r.pasos.map((p) => {
                const desviado = p.mediana !== null && p.dias_esperados !== null && p.mediana > p.dias_esperados * 1.2
                return (
                  <tr key={p.paso_id} className="border-t border-linea">
                    <td className="py-1.5 pr-2 text-texto">
                      {p.orden}. {p.paso}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{p.dias_esperados ?? '—'}</td>
                    <td className={`py-1.5 text-right tabular-nums ${desviado ? 'font-bold text-coral-oscuro' : ''}`}>
                      {p.mediana ?? '—'}
                      {desviado && <span className="sr-only"> (por encima de lo esperado)</span>}
                    </td>
                    <td className="py-1.5 text-right text-suave tabular-nums">{p.muestra}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ))}
      </div>
    </Tarjeta>
  )
}

/** /admin: cuadro de mando. */
export function Resumen() {
  const resumen = usePeticion(() => adminApi.resumen(), [])
  const duraciones = usePeticion(() => adminApi.duraciones(), [])
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)

  const recordar = async () => {
    if (!resumen.datos) return
    if (!window.confirm(`Se enviará un recordatorio a las ${resumen.datos.inactivas} profes activas sin actividad en 14 días o más. ¿Continuar?`))
      return
    setEnviando(true)
    try {
      const r = await adminApi.enviarRecordatorios({ dias_minimos: 14 })
      setAviso({ texto: `Recordatorio enviado a ${r.enviados} profes.`, tono: 'ok' })
      resumen.recargar()
    } catch (e) {
      setAviso({ texto: (e as Error).message, tono: 'error' })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PaginaAdmin
      titulo="Resumen"
      subtitulo="Cómo va cada programa hoy."
      acciones={
        <button
          type="button"
          onClick={recordar}
          disabled={enviando || !resumen.datos?.inactivas}
          className={claseBotonCabecera}
        >
          {enviando ? 'Enviando…' : 'Recordar a las inactivas'}
        </button>
      }
    >
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      {resumen.cargando && !resumen.datos && <Cargando />}
      {resumen.error && <CajaError mensaje={resumen.error} reintentar={resumen.recargar} />}
      {resumen.datos && (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi etiqueta="Profes activas" valor={resumen.datos.profes_activas} to="/admin/profes?estado=activa" />
            <Kpi
              etiqueta="Inactivas"
              valor={resumen.datos.inactivas}
              detalle="Activas sin actividad en 14 días o más"
              to="/admin/profes?estado=activa"
            />
            <Kpi
              etiqueta="Documentos por revisar"
              valor={resumen.datos.documentos_pendientes}
              to="/admin/documentos"
            />
            <Kpi etiqueta="Altas este mes" valor={resumen.datos.altas_mes} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
            <PorPaso datos={resumen.datos} />
            <Semaforo datos={resumen.datos} />
          </div>
        </>
      )}
      {duraciones.error && <CajaError mensaje={duraciones.error} reintentar={duraciones.recargar} />}
      {duraciones.datos && <Duraciones rutas={duraciones.datos} />}
    </PaginaAdmin>
  )
}
