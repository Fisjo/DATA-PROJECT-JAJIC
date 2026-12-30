import { useState, type FormEvent } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { CanalInteraccion, ConfigPanel, Documento, EstadoProfe, FichaProfe as Ficha } from '../../api/tiposAdmin'
import { CasillaEstado, Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { ChipSemaforo } from '../../componentes/ChipSemaforo'
import { IconoAyuda, IconoMapa } from '../../componentes/Iconos'
import { CamposPerfil, SelectorCiudades } from '../componentes/Perfil'
import { EstadoDocumento, RevisionDocumento } from '../componentes/RevisionDocumento'
import { Aviso, CajaError, Campo, Cargando, EtiquetaEstado, PaginaAdmin, Vacio } from '../comunes'
import { agruparAccesos } from '../historial'
import { TEXTO_ESTADO_PROFE, abrirDocumento, claseBoton, claseBoton2, claseCampo, dias, diasDesde, fecha, fechaHora, nombrePais, textoPrograma, usePeticion } from '../utilidades'

type Pestana = 'progreso' | 'documentos' | 'historial' | 'perfil'
const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: 'progreso', texto: 'Su viaje' },
  { id: 'documentos', texto: 'Documentos' },
  { id: 'historial', texto: 'Historial' },
  { id: 'perfil', texto: 'Perfil' },
]

const COMPLETADO_POR = { profe: 'la profe', admin: 'el equipo', documento: 'documento validado' }

function Progreso({ ficha, onHecho }: { ficha: Ficha; onHecho: (pasoId: number, nombre: string) => void }) {
  return (
    <Tarjeta className="px-0 py-0">
      <ol className="m-0 list-none p-0">
        {ficha.pasos.map((p) => {
          const lento = p.dias !== null && p.referencia !== null && p.dias > p.referencia.p75
          return (
            <li key={p.paso_id} className="flex gap-4 border-b border-linea px-5 py-4 last:border-0">
              <CasillaEstado estado={p.estado} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`font-bold ${p.estado === 'pendiente' ? 'text-suave' : 'text-tinta'}`}>
                    {p.orden}. {p.nombre}
                  </span>
                  {!p.activo && <span className="rounded-lg bg-fondo-gris px-2 py-0.5 text-xs font-bold text-suave">Archivado</span>}
                  {p.requiere_documento && <span className="text-xs text-suave">· pide documento</span>}
                </div>
                <p className="m-0 text-xs text-suave">
                  {p.inicio ? `Inicio ${fecha(p.inicio)}` : 'Sin empezar'}
                  {p.fin && ` · Fin ${fecha(p.fin)}`}
                  {p.completado_por && ` · Completado por ${COMPLETADO_POR[p.completado_por]}`}
                </p>
              </div>
              <div className="flex flex-none flex-col items-end gap-1 text-right text-xs">
                {p.dias !== null && (
                  <span className={`text-sm font-bold tabular-nums ${lento ? 'text-coral-oscuro' : 'text-tinta'}`}>
                    {p.estado === 'hecho' ? 'Tardó' : 'Lleva'} {dias(p.dias)}
                  </span>
                )}
                <span className="text-suave">
                  Esperado: {dias(p.dias_esperados)}
                  {p.referencia?.fuente === 'historico' && ` · mediana real ${Math.round(p.referencia.p50)} d`}
                </span>
                {p.estado !== 'hecho' && p.activo && ficha.estado === 'activa' && (
                  <button
                    type="button"
                    onClick={() => onHecho(p.paso_id, p.nombre)}
                    className="mt-1 rounded-lg px-2 py-1 text-sm font-bold text-coral hover:bg-coral-claro"
                  >
                    Marcar como hecho
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </Tarjeta>
  )
}

/** Los que esperan revisión, abiertos y listos para validar; el resto, en una lista corta. */
function Documentos({ documentos, onHecho }: { documentos: Documento[]; onHecho: (mensaje: string) => void }) {
  if (!documentos.length) return <Vacio>Esta profe todavía no ha subido documentos.</Vacio>
  const pendientes = documentos.filter((d) => d.estado === 'subido')
  const revisados = documentos.filter((d) => d.estado !== 'subido')
  return (
    <div className="flex flex-col gap-4">
      {pendientes.map((d) => (
        <RevisionDocumento key={d.id} doc={d} onHecho={onHecho} />
      ))}
      {revisados.length > 0 && (
        <Tarjeta className="px-5 py-4">
          <Titulo2>Ya revisados</Titulo2>
          <ul className="m-0 mt-2 list-none p-0">
            {revisados.map((d) => (
              <li key={d.id} className="flex items-center gap-4 border-t border-linea py-3 first:border-0">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-bold">{d.tipo_descripcion ?? d.tipo}</span>
                  <span className="truncate text-xs text-suave">
                    {d.paso_nombre && `${d.paso_nombre} · `}subido {fecha(d.subido_en)}
                    {d.motivo_rechazo && ` · ${d.motivo_rechazo}`}
                  </span>
                </span>
                <EstadoDocumento estado={d.estado} />
                <button type="button" onClick={() => abrirDocumento(d.id)} className="text-sm font-bold text-coral">
                  Abrir
                </button>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  )
}

function Historial({ ficha }: { ficha: Ficha }) {
  if (!ficha.historial.length) return <Vacio>Sin actividad registrada.</Vacio>
  const grupos = agruparAccesos(ficha.historial)
  return (
    <Tarjeta className="px-5 py-4">
      <ol className="m-0 list-none p-0">
        {grupos.map(({ h, veces }, i) => (
          <li key={i} className="relative flex gap-4 pb-4 pl-5 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute top-1.5 left-0 size-2.5 rounded-full ${h.clase === 'interaccion' ? 'bg-lila' : 'bg-salvia'}`}
            />
            {i < grupos.length - 1 && <span aria-hidden="true" className="absolute top-4 bottom-0 left-[4px] w-0.5 bg-linea" />}
            <div className="flex flex-col">
              <span className="text-sm text-tinta">{veces > 1 ? `Entró en la app ${veces} veces` : h.texto}</span>
              <span className="text-xs text-suave">
                {veces > 1 && 'La última, '}
                {fechaHora(h.ts)}
                {h.clase === 'interaccion' && h.autor && ` · ${h.autor}`}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </Tarjeta>
  )
}

/** Datos de contacto, ciudades y perfil: las mismas preguntas que en el alta. */
function Perfil({ ficha, config, onGuardado }: { ficha: Ficha; config: ConfigPanel; onGuardado: () => void }) {
  const d = ficha.datos_personales
  const ciudades = usePeticion(() => adminApi.ciudades(), [])
  const [datos, setDatos] = useState(d)
  const [estado, setEstado] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)
  const [guardando, setGuardando] = useState(false)
  const cambiar = (c: Partial<typeof d>) => setDatos((x) => ({ ...x, ...c }))

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    try {
      await adminApi.editarProfe(ficha.id, {
        ...datos,
        telefono: datos.telefono || null,
        notas_llamada: datos.notas_llamada || null,
      })
      setEstado({ texto: 'Perfil guardado.', tono: 'ok' })
      onGuardado()
    } catch (err) {
      setEstado({ texto: (err as Error).message, tono: 'error' })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <Tarjeta className="flex flex-col gap-4 px-6 py-5">
        <Titulo2>Contacto</Titulo2>
        <div className="grid grid-cols-3 gap-4">
          <Campo etiqueta="Nombre">
            <input className={claseCampo} value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} required />
          </Campo>
          <Campo etiqueta="Email">
            <input type="email" className={claseCampo} value={datos.email} onChange={(e) => cambiar({ email: e.target.value })} required />
          </Campo>
          <Campo etiqueta="Teléfono">
            <input type="tel" className={claseCampo} value={datos.telefono ?? ''} onChange={(e) => cambiar({ telefono: e.target.value })} />
          </Campo>
        </div>
        <SelectorCiudades
          ciudades={ciudades.datos ?? []}
          pais={ficha.pais}
          origen={datos.ciudad_origen_id}
          destino={datos.ciudad_destino_id}
          enDestino={datos.en_destino}
          onChange={cambiar}
        />
      </Tarjeta>
      <Tarjeta className="px-6 py-5">
        <CamposPerfil
          campos={config.campos_perfil}
          papeles={config.papeles}
          programa={ficha.programa}
          valores={datos.formulario_inicial}
          onChange={(formulario_inicial) => cambiar({ formulario_inicial })}
        />
      </Tarjeta>
      <Tarjeta className="flex flex-col gap-4 px-6 py-5">
        <Campo etiqueta="Notas de la llamada">
          <textarea
            className={`${claseCampo} h-28 py-2`}
            value={datos.notas_llamada ?? ''}
            onChange={(e) => cambiar({ notas_llamada: e.target.value })}
            maxLength={4000}
          />
        </Campo>
        <p className="m-0 text-xs text-suave">
          Todo esto son datos personales: solo se ven en este panel y nunca salen en informes, exportaciones ni registros.
        </p>
        {estado && <Aviso tono={estado.tono}>{estado.texto}</Aviso>}
        <button type="submit" disabled={guardando} className={`self-start ${claseBoton}`}>
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </Tarjeta>
    </form>
  )
}

function RegistrarInteraccion({ ficha, config, onHecho }: { ficha: Ficha; config: ConfigPanel | null; onHecho: () => void }) {
  const [canal, setCanal] = useState<CanalInteraccion>('whatsapp')
  const [categoria, setCategoria] = useState('')
  const [nota, setNota] = useState('')
  const [estado, setEstado] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!categoria) return
    setEnviando(true)
    try {
      await adminApi.registrarInteraccion(ficha.id, { canal, categoria, nota: nota.trim() || null })
      setEstado({ texto: 'Interacción registrada.', tono: 'ok' })
      setCategoria('')
      setNota('')
      onHecho()
    } catch (err) {
      setEstado({ texto: (err as Error).message, tono: 'error' })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Tarjeta className="flex flex-col gap-3 px-5 py-5">
      <Titulo2>Registrar interacción</Titulo2>
      <form onSubmit={enviar} className="flex flex-col gap-3">
        <Campo etiqueta="Canal">
          <select id="canal-interaccion" className={claseCampo} value={canal} onChange={(e) => setCanal(e.target.value as CanalInteraccion)}>
            <option value="whatsapp">WhatsApp</option>
            <option value="llamada">Llamada</option>
            <option value="email">Email</option>
          </select>
        </Campo>
        <Campo etiqueta="Motivo">
          <select className={claseCampo} value={categoria} onChange={(e) => setCategoria(e.target.value)} required>
            <option value="">Elige un motivo</option>
            {config?.categorias_interaccion.map((c) => (
              <option key={c.clave} value={c.clave}>
                {c.texto}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Nota corta (opcional)" ayuda="Sin datos de salud, economía ni nada que no haga falta.">
          <input className={claseCampo} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={280} />
        </Campo>
        {estado && <Aviso tono={estado.tono}>{estado.texto}</Aviso>}
        <button
          type="submit"
          disabled={enviando || !categoria}
          className="h-11 self-start rounded-full bg-coral px-5 font-sans text-sm font-bold text-white disabled:opacity-60"
        >
          {enviando ? 'Guardando…' : 'Registrar'}
        </button>
      </form>
    </Tarjeta>
  )
}

/** /admin/profes/:id — "ver el estado de cada alumna". */
export function FichaProfe() {
  const { id = '' } = useParams()
  const { datos: ficha, error, cargando, recargar } = usePeticion(() => adminApi.ficha(id), [id])
  const config = usePeticion(() => adminApi.config(), [])
  const [params, setParams] = useSearchParams()
  const pestana = PESTANAS.find((p) => p.id === params.get('ver'))?.id ?? 'progreso'
  const setPestana = (p: Pestana) => setParams(p === 'progreso' ? {} : { ver: p }, { replace: true })
  const [aviso, setAviso] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)

  const marcarHecho = async (pasoId: number, nombre: string) => {
    if (!window.confirm(`¿Marcar «${nombre}» como hecho? Se abrirá el siguiente paso.`)) return
    try {
      await adminApi.marcarPasoHecho(id, pasoId)
      setAviso({ texto: `«${nombre}» marcado como hecho.`, tono: 'ok' })
      recargar()
    } catch (e) {
      setAviso({ texto: (e as Error).message, tono: 'error' })
    }
  }

  const cambiarEstado = async (estado: EstadoProfe) => {
    try {
      await adminApi.editarProfe(id, { estado })
      setAviso({ texto: `Estado cambiado a «${TEXTO_ESTADO_PROFE[estado]}».`, tono: 'ok' })
      recargar()
    } catch (e) {
      setAviso({ texto: (e as Error).message, tono: 'error' })
    }
  }

  if (!ficha) {
    return (
      <PaginaAdmin titulo="Ficha de la profe">
        {cargando && <Cargando />}
        {error && <CajaError mensaje={error} reintentar={recargar} />}
      </PaginaAdmin>
    )
  }

  const actual = ficha.pasos.find((p) => p.estado === 'en_curso')
  const porRevisar = ficha.documentos.filter((d) => d.estado === 'subido').length

  return (
    <PaginaAdmin
      titulo={
        <span className="flex flex-wrap items-center gap-3">
          {ficha.datos_personales.nombre}
          <span className="font-sans text-base font-semibold text-texto">{ficha.codigo}</span>
        </span>
      }
      subtitulo={
        <span className="flex flex-wrap items-center gap-2">
          {ficha.ciudad && (
            <span className="inline-flex items-center gap-1 font-bold text-tinta">
              <IconoMapa size={16} />
              {ficha.ciudad}
            </span>
          )}
          {textoPrograma(ficha.programa)} en {nombrePais(ficha.pais)}, con nosotras desde el {fecha(ficha.fecha_alta)}
        </span>
      }
      volver={{ to: '/admin/profes', texto: 'Profes' }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <EtiquetaEstado estado={ficha.estado} />
        {ficha.semaforo && <ChipSemaforo estado={ficha.semaforo} />}
        <span className="text-sm text-texto">
          {actual ? (
            <>
              Paso {actual.orden} · <strong>{actual.nombre}</strong> · {dias(ficha.dias_en_paso)} en el paso
            </>
          ) : (
            'Sin paso en curso'
          )}
          {' · '}última interacción hace {dias(ficha.dias_sin_interaccion)}
        </span>
      </div>
      {ficha.duda_desde && (
        <div className="flex items-center gap-3 rounded-[20px] bg-rosa-claro px-5 py-4 text-sm text-tinta">
          <IconoAyuda className="flex-none text-lila" />
          <span className="flex-1">
            <strong>Pidió ayuda {diasDesde(ficha.duda_desde) === 0 ? 'hoy' : `hace ${dias(diasDesde(ficha.duda_desde))}`}</strong> y nadie le ha
            contestado todavía. Cuando hables con ella, regístralo y el aviso desaparece.
          </span>
          <button type="button" onClick={() => document.getElementById('canal-interaccion')?.focus()} className={claseBoton2}>
            Registrar respuesta
          </button>
        </div>
      )}
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-3">
          <div role="tablist" aria-label="Secciones de la ficha" className="flex gap-1 border-b border-borde">
            {PESTANAS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                id={`tab-${p.id}`}
                aria-selected={pestana === p.id}
                aria-controls={`panel-${p.id}`}
                onClick={() => setPestana(p.id)}
                className={`-mb-px border-b-[3px] px-4 py-2.5 text-sm font-bold focus-visible:rounded-t-lg focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none ${
                  pestana === p.id ? 'border-coral text-tinta' : 'border-transparent text-suave hover:text-tinta'
                }`}
              >
                {p.texto}
                {p.id === 'documentos' && porRevisar > 0 && (
                  <span className="ml-2 rounded-full bg-ambar-claro px-2 py-0.5 text-xs text-ambar-oscuro">{porRevisar} por revisar</span>
                )}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`tab-${pestana}`}>
            {pestana === 'progreso' && <Progreso ficha={ficha} onHecho={marcarHecho} />}
            {pestana === 'documentos' && (
              <Documentos
                documentos={ficha.documentos}
                onHecho={(texto) => {
                  setAviso({ texto, tono: 'ok' })
                  recargar()
                }}
              />
            )}
            {pestana === 'historial' && <Historial ficha={ficha} />}
            {pestana === 'perfil' && config.datos && (
              <Perfil key={ficha.id} ficha={ficha} config={config.datos} onGuardado={recargar} />
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <Tarjeta className="flex flex-col gap-3 px-5 py-5">
            <Titulo2>Estado de la profe</Titulo2>
            <select
              aria-label="Estado de la profe"
              className={claseCampo}
              value={ficha.estado}
              onChange={(e) => cambiarEstado(e.target.value as EstadoProfe)}
            >
              {(Object.keys(TEXTO_ESTADO_PROFE) as EstadoProfe[]).map((s) => (
                <option key={s} value={s}>
                  {TEXTO_ESTADO_PROFE[s]}
                </option>
              ))}
            </select>
            <p className="m-0 text-xs text-suave">El semáforo solo se calcula para las profes activas.</p>
          </Tarjeta>
          <RegistrarInteraccion ficha={ficha} config={config.datos} onHecho={recargar} />
        </aside>
      </div>
    </PaginaAdmin>
  )
}
