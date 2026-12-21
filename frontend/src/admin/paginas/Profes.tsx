import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { EstadoSemaforo } from '../../api/tipos'
import type { EstadoProfe, FiltrosProfes, PasoCurso } from '../../api/tiposAdmin'
import { ChipSemaforo } from '../../componentes/ChipSemaforo'
import { SEMAFORO } from '../../componentes/semaforo'
import { Aviso, CajaError, Cargando, EtiquetaEstado, MiniTracker, PaginaAdmin, Vacio } from '../comunes'
import { TEXTO_ESTADO_PROFE, claseBotonCabecera, claseCampo, dias, fecha, textoPrograma, usePeticion } from '../utilidades'

const POR_PAGINA = 25

/** /admin/profes: lista ordenada de más a menos tiempo sin interacción. */
export function Profes() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const filtros: FiltrosProfes = {
    orden: (params.get('orden') as FiltrosProfes['orden']) || 'inactividad',
    programa: params.get('programa') ? Number(params.get('programa')) : undefined,
    paso: params.get('paso') ? Number(params.get('paso')) : undefined,
    semaforo: (params.get('semaforo') as EstadoSemaforo) || undefined,
    estado: (params.get('estado') as EstadoProfe) || undefined,
    q: params.get('q') || undefined,
    pagina: Number(params.get('pagina') || 1),
    por_pagina: POR_PAGINA,
  }
  const clave = params.toString()
  const lista = usePeticion(() => adminApi.listarProfes(filtros), [clave])
  const programas = usePeticion(() => adminApi.programas(), [])
  const rutas = usePeticion(() => adminApi.rutas(), [])
  const [pasos, setPasos] = useState<(PasoCurso & { ruta: string })[]>([])
  const [busqueda, setBusqueda] = useState(filtros.q ?? '')
  const [aviso, setAviso] = useState<string | null>(null)

  const cambiar = (cambios: Record<string, string | undefined>) => {
    const nuevos = new URLSearchParams(params)
    for (const [k, v] of Object.entries(cambios)) {
      if (v) nuevos.set(k, v)
      else nuevos.delete(k)
    }
    if (!('pagina' in cambios)) nuevos.delete('pagina')
    setParams(nuevos)
  }

  // Búsqueda con una pequeña espera para no lanzar una petición por tecla.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((filtros.q ?? '') !== busqueda.trim()) cambiar({ q: busqueda.trim() || undefined })
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda])

  // Pasos de las rutas del programa elegido (para el filtro por paso).
  const rutasPrograma = useMemo(
    () => (rutas.datos ?? []).filter((r) => r.programa_id === filtros.programa),
    [rutas.datos, filtros.programa],
  )
  useEffect(() => {
    if (!rutasPrograma.length) {
      setPasos([])
      return
    }
    Promise.all(rutasPrograma.map((r) => adminApi.pasos(r.id).then((ps) => ps.map((p) => ({ ...p, ruta: r.nombre }))))).then(
      (todos) => setPasos(todos.flat().filter((p) => p.activo)),
      () => setPasos([]),
    )
  }, [rutasPrograma])

  const exportar = async () => {
    try {
      const blob = await adminApi.exportarCsv({
        programa: filtros.programa,
        paso: filtros.paso,
        semaforo: filtros.semaforo,
        estado: filtros.estado,
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `profes-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      setAviso(null)
    } catch (e) {
      setAviso((e as Error).message)
    }
  }

  const datos = lista.datos
  const paginas = datos ? Math.max(1, Math.ceil(datos.total / POR_PAGINA)) : 1

  return (
    <PaginaAdmin
      titulo="Profes"
      subtitulo="Ordenadas de más a menos tiempo desde la última interacción."
      acciones={
        <>
          <button type="button" onClick={exportar} className={claseBotonCabecera}>
            Exportar CSV
          </button>
          <Link to="/admin/alta" className={claseBotonCabecera}>
            Nueva profe
          </Link>
        </>
      }
    >
      <p className="m-0 text-xs text-suave">
        El CSV es seudonimizado: solo lleva el código de cada profe, nunca su nombre ni sus datos de contacto.
      </p>
      {aviso && <Aviso tono="error">{aviso}</Aviso>}

      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="grid grid-cols-2 gap-3 rounded-[20px] border border-borde bg-white p-4 xl:grid-cols-[1.4fr_1fr_1.4fr_1fr_1fr_1fr]"
      >
        <label className="flex flex-col gap-1 text-xs font-semibold text-suave">
          Buscar
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Código o nombre"
            className={claseCampo}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-suave">
          Programa
          <select
            className={claseCampo}
            value={filtros.programa ?? ''}
            onChange={(e) => cambiar({ programa: e.target.value || undefined, paso: undefined })}
          >
            <option value="">Todos</option>
            {programas.datos?.map((p) => (
              <option key={p.id} value={p.id}>
                {textoPrograma(p.nombre)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-suave">
          Paso actual
          <select
            className={claseCampo}
            value={filtros.paso ?? ''}
            disabled={!filtros.programa}
            onChange={(e) => cambiar({ paso: e.target.value || undefined })}
          >
            <option value="">{filtros.programa ? 'Todos' : 'Elige antes un programa'}</option>
            {pasos.map((p) => (
              <option key={p.id} value={p.id}>
                {rutasPrograma.length > 1 ? `${p.ruta} · ` : ''}
                {p.orden}. {p.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-suave">
          Semáforo
          <select className={claseCampo} value={filtros.semaforo ?? ''} onChange={(e) => cambiar({ semaforo: e.target.value || undefined })}>
            <option value="">Todos</option>
            {(Object.keys(SEMAFORO) as EstadoSemaforo[]).map((s) => (
              <option key={s} value={s}>
                {SEMAFORO[s].texto}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-suave">
          Estado
          <select className={claseCampo} value={filtros.estado ?? ''} onChange={(e) => cambiar({ estado: e.target.value || undefined })}>
            <option value="">Todos</option>
            {(Object.keys(TEXTO_ESTADO_PROFE) as EstadoProfe[]).map((s) => (
              <option key={s} value={s}>
                {TEXTO_ESTADO_PROFE[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-suave">
          Ordenar por
          <select className={claseCampo} value={filtros.orden} onChange={(e) => cambiar({ orden: e.target.value })}>
            <option value="inactividad">Sin interacción</option>
            <option value="dias_en_paso">Días en el paso</option>
            <option value="codigo">Código</option>
          </select>
        </label>
      </form>

      {lista.error && <CajaError mensaje={lista.error} reintentar={lista.recargar} />}
      {lista.cargando && !datos && <Cargando texto="Cargando profes…" />}

      {datos && (
        <div className={`overflow-x-auto rounded-[20px] border border-borde bg-white ${lista.cargando ? 'opacity-60' : ''}`}>
          {datos.profes.length === 0 ? (
            <div className="p-4">
              <Vacio>No hay profes con estos filtros.</Vacio>
            </div>
          ) : (
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Profes, {datos.total} en total</caption>
              <thead>
                <tr className="border-b border-borde text-left text-xs text-suave">
                  <th scope="col" className="px-4 py-3 font-semibold">Profe</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Programa</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Paso actual</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Días en el paso</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Última interacción</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Semáforo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody>
                {datos.profes.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => navigate(`/admin/profes/${p.id}`)}
                    className="cursor-pointer border-b border-linea last:border-0 hover:bg-crema"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/profes/${p.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-bold text-tinta no-underline hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none"
                      >
                        {p.codigo}
                      </Link>
                      <span className="block max-w-[200px] truncate text-xs text-suave">{p.nombre}</span>
                    </td>
                    <td className="px-3 py-3 text-texto">{textoPrograma(p.programa)}</td>
                    <td className="px-3 py-3">
                      <span className="block text-texto">
                        {p.paso_orden ? `${p.paso_orden}/${p.total_pasos} · ${p.paso_nombre}` : 'Camino completado'}
                      </span>
                      <span className="mt-1.5 block">
                        <MiniTracker pasos={p.tracker} />
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-texto tabular-nums">{dias(p.dias_en_paso)}</td>
                    <td className="px-3 py-3">
                      <span className={`block font-bold tabular-nums ${p.dias_sin_interaccion >= 14 ? 'text-coral-oscuro' : 'text-tinta'}`}>
                        hace {dias(p.dias_sin_interaccion)}
                      </span>
                      <span className="text-xs text-suave">{fecha(p.ultima_interaccion)}</span>
                    </td>
                    <td className="px-3 py-3">
                      {p.semaforo ? <ChipSemaforo estado={p.semaforo} className="whitespace-nowrap" /> : <span className="text-suave">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <EtiquetaEstado estado={p.estado} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {datos && datos.total > 0 && (
        <nav aria-label="Paginación" className="flex items-center justify-between text-sm text-suave">
          <span>
            {(datos.pagina - 1) * POR_PAGINA + 1}–{Math.min(datos.pagina * POR_PAGINA, datos.total)} de {datos.total} profes
          </span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              disabled={datos.pagina <= 1}
              onClick={() => cambiar({ pagina: String(datos.pagina - 1) })}
              className="h-9 rounded-full border-2 border-lila bg-white px-4 font-bold text-lila disabled:opacity-40"
            >
              Anterior
            </button>
            <span className="tabular-nums">
              Página {datos.pagina} de {paginas}
            </span>
            <button
              type="button"
              disabled={datos.pagina >= paginas}
              onClick={() => cambiar({ pagina: String(datos.pagina + 1) })}
              className="h-9 rounded-full border-2 border-lila bg-white px-4 font-bold text-lila disabled:opacity-40"
            >
              Siguiente
            </button>
          </span>
        </nav>
      )}
    </PaginaAdmin>
  )
}
