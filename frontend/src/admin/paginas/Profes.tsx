import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { EstadoSemaforo } from '../../api/tipos'
import type { EstadoProfe, FiltrosProfes, ProfeFila } from '../../api/tiposAdmin'
import { ChipSemaforo } from '../../componentes/ChipSemaforo'
import { IconoDocumento, IconoMapa, IconoSeguir } from '../../componentes/Iconos'
import { SEMAFORO } from '../../componentes/semaforo'
import { BandejaDocumentos } from '../componentes/BandejaDocumentos'
import { Aviso, Avatar, CajaError, Cargando, ChipMotivo, EtiquetaEstado, MiniTracker, PaginaAdmin, Vacio } from '../comunes'
import {
  TEXTO_ESTADO_PROFE,
  claseBoton2,
  claseBotonCabecera,
  claseCampo,
  dias,
  enlaceProfe,
  usePeticion,
} from '../utilidades'

const POR_PAGINA = 20

type Vista = 'atencion' | 'duda' | 'documentos' | 'retraso' | 'todas' | 'bandeja'
const VISTAS: { id: Vista; texto: string; atencion?: FiltrosProfes['atencion'] }[] = [
  { id: 'atencion', texto: 'Necesitan atención', atencion: 'todas' },
  { id: 'duda', texto: 'Con dudas', atencion: 'duda' },
  { id: 'documentos', texto: 'Con documentos', atencion: 'documentos' },
  { id: 'retraso', texto: 'Retrasadas o paradas', atencion: 'retraso' },
  { id: 'todas', texto: 'Todas' },
]
const FILTROS = ['ruta', 'paso', 'ciudad', 'semaforo', 'estado', 'q'] as const

/** Sin `ver` en la URL: lo pendiente primero, salvo que se llegue con un filtro (p. ej. desde el resumen). */
function vistaDe(params: URLSearchParams): Vista {
  const ver = params.get('ver')
  if (ver === 'bandeja') return 'bandeja'
  return VISTAS.find((v) => v.id === ver)?.id ?? (FILTROS.some((f) => params.get(f)) ? 'todas' : 'atencion')
}

function Fila({ p }: { p: ProfeFila }) {
  return (
    <li className="group relative grid grid-cols-[minmax(0,1.25fr)_minmax(0,1.2fr)_minmax(0,1.6fr)_136px] items-center gap-5 border-t border-linea px-5 py-4 transition-colors first:border-0 hover:bg-crema">
      <div className="flex min-w-0 items-center gap-3.5">
        <Avatar nombre={p.nombre} semaforo={p.semaforo} />
        <div className="flex min-w-0 flex-col gap-0.5">
          {/* El enlace ocupa toda la fila; los botones de la derecha quedan por encima. */}
          <Link
            to={enlaceProfe(p)}
            className="truncate text-sm font-bold text-tinta no-underline outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-coral focus-visible:after:ring-inset"
          >
            {p.nombre}
          </Link>
          <span className="flex items-center gap-1 truncate text-xs text-suave">
            {p.codigo}
            {p.ciudad && (
              <>
                <IconoMapa size={12} className="ml-1 flex-none" />
                {p.ciudad}
              </>
            )}
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="truncate text-sm text-texto">
          {p.ruta} · <strong className="text-tinta">{p.paso_nombre ?? 'Camino completado'}</strong>
        </span>
        <span className="flex items-center gap-2 text-xs text-suave tabular-nums">
          <MiniTracker pasos={p.tracker} semaforo={p.semaforo} />
          {p.paso_orden && `${p.paso_orden} de ${p.total_pasos}`}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {p.motivos.map((m) => (
          <ChipMotivo key={m} motivo={m} profe={p} />
        ))}
        {p.motivos.length === 0 && (
          <>
            {p.semaforo && <ChipSemaforo estado={p.semaforo} />}
            <span className="self-center text-xs text-suave">Última actividad hace {dias(p.dias_sin_interaccion)}</span>
          </>
        )}
        {p.estado !== 'activa' && <EtiquetaEstado estado={p.estado} />}
      </div>
      <div className="flex items-center justify-end gap-2">
        {p.docs_pendientes > 0 && p.estado !== 'baja' && (
          <Link to={`/admin/profes/${p.id}?ver=documentos`} className={`relative h-9! px-3.5! ${claseBoton2}`}>
            <IconoDocumento size={15} />
            Revisar
          </Link>
        )}
        <IconoSeguir className="flex-none text-suave transition-transform group-hover:translate-x-0.5" />
      </div>
    </li>
  )
}

function Filtro({
  etiqueta,
  valor,
  vacio,
  opciones,
  onChange,
  disabled,
  ayuda,
}: {
  etiqueta: string
  valor: string
  vacio: string
  opciones: [string | number, string][]
  onChange: (v: string | undefined) => void
  disabled?: boolean
  ayuda?: string
}) {
  return (
    <select
      aria-label={etiqueta}
      title={ayuda}
      className={`${claseCampo} ${valor ? 'border-coral! font-bold' : ''}`}
      value={valor}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value || undefined)}
    >
      <option value="">{vacio}</option>
      {opciones.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  )
}

/** /admin/profes: las profes y sus documentos en un solo sitio, primero quien necesita algo del equipo. */
export function Profes() {
  const [params, setParams] = useSearchParams()
  const clave = params.toString()
  const vista = vistaDe(params)
  const numero = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined)
  const rutaId = numero('ruta')
  const pagina = numero('pagina') ?? 1
  const filtros: FiltrosProfes = {
    atencion: VISTAS.find((v) => v.id === vista)?.atencion,
    orden: (params.get('orden') as FiltrosProfes['orden']) || 'atencion',
    ruta: rutaId,
    paso: numero('paso'),
    ciudad: numero('ciudad'),
    semaforo: (params.get('semaforo') as EstadoSemaforo) || undefined,
    estado: (params.get('estado') as EstadoProfe) || undefined,
    q: params.get('q') || undefined,
  }
  const lista = usePeticion(
    () => (vista === 'bandeja' ? Promise.resolve(null) : adminApi.listarProfes({ ...filtros, pagina, por_pagina: POR_PAGINA })),
    [clave],
  )
  const resumen = usePeticion(() => adminApi.resumen(), [vista === 'bandeja'])
  const rutas = usePeticion(() => adminApi.rutas(), [])
  const ciudades = usePeticion(() => adminApi.ciudades(), [])
  const pasos = usePeticion(() => (rutaId ? adminApi.pasos(rutaId) : Promise.resolve([])), [rutaId])
  const [busqueda, setBusqueda] = useState(filtros.q ?? '')
  const [aviso, setAviso] = useState<string | null>(null)

  const cambiar = (cambios: Record<string, string | undefined>) => {
    // Se fija la vista actual: si no, al poner un filtro saltaría de "Necesitan atención" a "Todas".
    const nuevos = new URLSearchParams(params)
    nuevos.set('ver', vista)
    nuevos.delete('pagina')
    for (const [k, v] of Object.entries(cambios)) {
      if (v) nuevos.set(k, v)
      else nuevos.delete(k)
    }
    setParams(nuevos)
  }

  // Búsqueda con una pequeña espera para no lanzar una petición por tecla.
  useEffect(() => {
    if ((filtros.q ?? '') === busqueda.trim()) return
    const t = setTimeout(() => cambiar({ q: busqueda.trim() || undefined }), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda])

  const exportar = async () => {
    try {
      const { q: _q, orden: _orden, ...resto } = filtros
      const url = URL.createObjectURL(await adminApi.exportarCsv(resto))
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

  const at = resumen.datos?.atencion
  const cuantas: Partial<Record<Vista, number>> = at
    ? { atencion: at.total, duda: at.dudas, documentos: at.documentos, retraso: at.retrasadas }
    : {}
  const datos = lista.datos
  const paginas = datos ? Math.max(1, Math.ceil(datos.total / POR_PAGINA)) : 1
  const conFiltros = FILTROS.some((f) => params.get(f))
  const porRevisar = resumen.datos?.documentos_pendientes

  return (
    <PaginaAdmin
      titulo="Profes"
      subtitulo="Primero, las que esperan algo de vosotras: dudas, documentos y retrasos."
      dibujo="nube-gato"
      acciones={
        <Link to="/admin/alta" className={claseBotonCabecera}>
          Nueva alta
        </Link>
      }
    >
      {aviso && <Aviso tono="error">{aviso}</Aviso>}

      <div className="relative flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Qué profes ver" className="flex flex-wrap gap-2">
          {VISTAS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={vista === v.id}
              onClick={() => cambiar({ ver: v.id })}
              className={`flex h-11 items-center gap-2 rounded-full border px-4 font-sans text-sm font-bold transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                vista === v.id ? 'border-tinta bg-tinta text-white' : 'border-borde bg-white text-texto hover:border-tinta'
              }`}
            >
              {v.texto}
              {cuantas[v.id] !== undefined && <span className="font-semibold tabular-nums opacity-70">{cuantas[v.id]}</span>}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={vista === 'bandeja'}
          onClick={() => setParams(vista === 'bandeja' ? {} : { ver: 'bandeja' })}
          className={`ml-auto flex h-11 items-center gap-2 rounded-full border-0 px-4 font-sans text-sm font-bold text-ambar-oscuro transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
            vista === 'bandeja' ? 'bg-mostaza' : 'bg-ambar-claro hover:bg-mostaza'
          }`}
        >
          <IconoDocumento size={17} />
          {vista === 'bandeja' ? 'Volver a las profes' : `Revisar documentos seguidos${porRevisar ? ` (${porRevisar})` : ''}`}
        </button>
      </div>

      {vista === 'bandeja' ? (
        <BandejaDocumentos />
      ) : (
        <>
          <form role="search" onSubmit={(e) => e.preventDefault()} className="grid grid-cols-4 gap-2 xl:grid-cols-[1.5fr_repeat(6,1fr)]">
            <input
              type="search"
              aria-label="Buscar por código o nombre"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o código"
              className={claseCampo}
            />
            <Filtro
              etiqueta="Curso"
              vacio="Curso"
              valor={params.get('ruta') ?? ''}
              opciones={(rutas.datos ?? []).map((r) => [r.id, r.nombre])}
              onChange={(ruta) => cambiar({ ruta, paso: undefined })}
            />
            <Filtro
              etiqueta="Etapa"
              vacio="Etapa"
              ayuda={rutaId ? undefined : 'Elige antes un curso'}
              valor={params.get('paso') ?? ''}
              disabled={!rutaId}
              opciones={(pasos.datos ?? []).filter((p) => p.activo).map((p) => [p.id, `${p.orden}. ${p.nombre}`])}
              onChange={(paso) => cambiar({ paso })}
            />
            <Filtro
              etiqueta="Ciudad"
              vacio="Ciudad"
              valor={params.get('ciudad') ?? ''}
              opciones={(ciudades.datos ?? []).map((c) => [c.id, `${c.nombre} (${c.pais})`])}
              onChange={(ciudad) => cambiar({ ciudad })}
            />
            <Filtro
              etiqueta="Cómo va"
              vacio="Cómo va"
              valor={params.get('semaforo') ?? ''}
              opciones={Object.entries(SEMAFORO).map(([k, v]) => [k, v.texto])}
              onChange={(semaforo) => cambiar({ semaforo })}
            />
            <Filtro
              etiqueta="Estado"
              vacio="Estado"
              valor={params.get('estado') ?? ''}
              opciones={Object.entries(TEXTO_ESTADO_PROFE)}
              onChange={(estado) => cambiar({ estado })}
            />
            <Filtro
              etiqueta="Ordenar por"
              vacio="Más urgente"
              valor={params.get('orden') ?? ''}
              opciones={[
                ['inactividad', 'Más tiempo sin actividad'],
                ['dias_en_paso', 'Más días en la etapa'],
                ['codigo', 'Código'],
              ]}
              onChange={(orden) => cambiar({ orden })}
            />
          </form>

          {lista.error && <CajaError mensaje={lista.error} reintentar={lista.recargar} />}
          {lista.cargando && !datos && <Cargando texto="Cargando profes…" />}
          {datos && (
            <>
              <div className="flex items-center justify-between text-sm text-suave">
                <span role="status">
                  <strong className="text-tinta">{datos.total}</strong> {datos.total === 1 ? 'profe' : 'profes'}
                  {conFiltros && (
                    <button
                      type="button"
                      onClick={() => {
                        setBusqueda('')
                        setParams({ ver: vista })
                      }}
                      className="ml-3 font-bold text-coral"
                    >
                      Quitar filtros
                    </button>
                  )}
                </span>
                <button
                  type="button"
                  onClick={exportar}
                  title="Solo lleva el código de cada profe, nunca su nombre, su ciudad ni sus datos de contacto"
                  className="font-bold text-coral"
                >
                  Exportar sin nombres (CSV)
                </button>
              </div>
              {datos.profes.length === 0 ? (
                <Vacio>{conFiltros ? 'No hay profes con estos filtros.' : 'Nadie en esta lista ahora mismo. ¡Todo al día!'}</Vacio>
              ) : (
                <ul
                  aria-label="Profes"
                  className={`m-0 list-none overflow-hidden rounded-[20px] border border-borde bg-white p-0 shadow-tarjeta transition-opacity ${lista.cargando ? 'opacity-60' : ''}`}
                >
                  {datos.profes.map((p) => (
                    <Fila key={p.id} p={p} />
                  ))}
                </ul>
              )}
              {paginas > 1 && (
                <nav aria-label="Paginación" className="flex items-center justify-center gap-3 text-sm text-suave">
                  <button
                    type="button"
                    disabled={pagina <= 1}
                    onClick={() => cambiar({ pagina: String(pagina - 1) })}
                    className={claseBoton2}
                  >
                    Anterior
                  </button>
                  <span className="tabular-nums">
                    Página {pagina} de {paginas}
                  </span>
                  <button
                    type="button"
                    disabled={pagina >= paginas}
                    onClick={() => cambiar({ pagina: String(pagina + 1) })}
                    className={claseBoton2}
                  >
                    Siguiente
                  </button>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </PaginaAdmin>
  )
}
