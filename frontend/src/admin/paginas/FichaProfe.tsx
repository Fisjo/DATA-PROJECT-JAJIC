import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { CanalInteraccion, ConfigPanel, Documento, EstadoProfe, FichaProfe as Ficha } from '../../api/tiposAdmin'
import { BotonSecundario, CasillaEstado, Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { ChipSemaforo } from '../../componentes/ChipSemaforo'
import { Aviso, CajaError, Campo, Cargando, EtiquetaEstado, PaginaAdmin, Vacio } from '../comunes'
import { TEXTO_ESTADO_PROFE, abrirDocumento, claseCampo, dias, fecha, fechaHora, textoPrograma, usePeticion } from '../utilidades'

type Pestana = 'progreso' | 'documentos' | 'historial' | 'datos'
const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: 'progreso', texto: 'Progreso' },
  { id: 'documentos', texto: 'Documentos' },
  { id: 'historial', texto: 'Historial' },
  { id: 'datos', texto: 'Datos personales' },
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
                    className="mt-1 rounded-lg px-2 py-1 text-sm font-bold text-lila hover:bg-fondo-gris"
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

const ESTADO_DOC = {
  subido: { texto: 'En revisión', clase: 'bg-ambar-claro text-ambar-oscuro' },
  validado: { texto: 'Validado', clase: 'bg-salvia-claro text-salvia-oscuro' },
  rechazado: { texto: 'Rechazado', clase: 'bg-coral-claro text-coral-oscuro' },
}

export function EstadoDocumento({ estado }: { estado: Documento['estado'] }) {
  return <span className={`rounded-xl px-2.5 py-1 text-xs font-bold ${ESTADO_DOC[estado].clase}`}>{ESTADO_DOC[estado].texto}</span>
}

function Documentos({ documentos }: { documentos: Documento[] }) {
  if (!documentos.length) return <Vacio>Esta profe todavía no ha subido documentos.</Vacio>
  return (
    <Tarjeta className="px-0 py-0">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-borde text-left text-xs text-suave">
            <th scope="col" className="px-5 py-3 font-semibold">Documento</th>
            <th scope="col" className="px-3 py-3 font-semibold">Paso</th>
            <th scope="col" className="px-3 py-3 font-semibold">Subido</th>
            <th scope="col" className="px-3 py-3 font-semibold">Estado</th>
            <th scope="col" className="px-5 py-3"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          {documentos.map((d) => (
            <tr key={d.id} className="border-b border-linea last:border-0">
              <td className="px-5 py-3">
                <span className="block font-bold text-tinta">{d.tipo_descripcion ?? d.tipo}</span>
                <span className="text-xs text-suave">{d.nombre_fichero}</span>
              </td>
              <td className="px-3 py-3 text-texto">{d.paso_nombre ?? '—'}</td>
              <td className="px-3 py-3 text-texto">{fecha(d.subido_en)}</td>
              <td className="px-3 py-3">
                <EstadoDocumento estado={d.estado} />
                {d.motivo_rechazo && <span className="mt-1 block text-xs text-suave">{d.motivo_rechazo}</span>}
              </td>
              <td className="px-5 py-3 text-right">
                <button type="button" onClick={() => abrirDocumento(d.id)} className="font-bold text-lila">
                  Descargar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Tarjeta>
  )
}

function Historial({ ficha }: { ficha: Ficha }) {
  if (!ficha.historial.length) return <Vacio>Sin actividad registrada.</Vacio>
  return (
    <Tarjeta className="px-5 py-4">
      <ol className="m-0 list-none p-0">
        {ficha.historial.map((h, i) => (
          <li key={i} className="relative flex gap-4 pb-4 pl-5 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute top-1.5 left-0 size-2.5 rounded-full ${h.clase === 'interaccion' ? 'bg-lila' : 'bg-salvia'}`}
            />
            {i < ficha.historial.length - 1 && <span aria-hidden="true" className="absolute top-4 bottom-0 left-[4px] w-0.5 bg-linea" />}
            <div className="flex flex-col">
              <span className="text-sm text-tinta">{h.texto}</span>
              <span className="text-xs text-suave">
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

function DatosPersonales({ ficha, onGuardado }: { ficha: Ficha; onGuardado: () => void }) {
  const d = ficha.datos_personales
  const [nombre, setNombre] = useState(d.nombre)
  const [email, setEmail] = useState(d.email)
  const [telefono, setTelefono] = useState(d.telefono ?? '')
  const [notas, setNotas] = useState(d.notas_llamada ?? '')
  const [formulario, setFormulario] = useState<[string, string][]>(
    Object.entries(d.formulario_inicial).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]),
  )
  const [estado, setEstado] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)
  const [guardando, setGuardando] = useState(false)

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    try {
      await adminApi.editarProfe(ficha.id, {
        nombre,
        email,
        telefono: telefono || null,
        notas_llamada: notas || null,
        formulario_inicial: Object.fromEntries(formulario.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v])),
      })
      setEstado({ texto: 'Datos guardados.', tono: 'ok' })
      onGuardado()
    } catch (err) {
      setEstado({ texto: (err as Error).message, tono: 'error' })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Tarjeta className="px-6 py-5">
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <p className="m-0 text-xs text-suave">
          Datos personales: solo se ven en este panel y nunca salen en informes, exportaciones ni registros.
        </p>
        <div className="grid grid-cols-3 gap-4">
          <Campo etiqueta="Nombre">
            <input className={claseCampo} value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          </Campo>
          <Campo etiqueta="Email">
            <input type="email" className={claseCampo} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Campo>
          <Campo etiqueta="Teléfono">
            <input type="tel" className={claseCampo} value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          </Campo>
        </div>
        <EditorClaveValor filas={formulario} onChange={setFormulario} />
        <Campo etiqueta="Notas de la llamada">
          <textarea
            className={`${claseCampo} h-28 py-2`}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            maxLength={4000}
          />
        </Campo>
        {estado && <Aviso tono={estado.tono}>{estado.texto}</Aviso>}
        <div>
          <button
            type="submit"
            disabled={guardando}
            className="h-11 rounded-full bg-coral px-5 font-sans text-sm font-bold text-white disabled:opacity-60"
          >
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </Tarjeta>
  )
}

/** Formulario inicial: pares clave/valor libres (jsonb). */
export function EditorClaveValor({
  filas,
  onChange,
}: {
  filas: [string, string][]
  onChange: (filas: [string, string][]) => void
}) {
  const cambiar = (i: number, pos: 0 | 1, valor: string) =>
    onChange(filas.map((f, j) => (j === i ? ((pos === 0 ? [valor, f[1]] : [f[0], valor]) as [string, string]) : f)))
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 p-0 text-sm font-semibold text-tinta">Formulario inicial</legend>
      {filas.length === 0 && <p className="m-0 text-xs text-suave">Sin respuestas. Añade las que haya dado en el formulario.</p>}
      {filas.map(([k, v], i) => (
        <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
          <input aria-label={`Campo ${i + 1}`} placeholder="Campo (p. ej. nivel_ingles)" className={claseCampo} value={k} onChange={(e) => cambiar(i, 0, e.target.value)} />
          <input aria-label={`Valor ${i + 1}`} placeholder="Respuesta" className={claseCampo} value={v} onChange={(e) => cambiar(i, 1, e.target.value)} />
          <button
            type="button"
            onClick={() => onChange(filas.filter((_, j) => j !== i))}
            aria-label={`Quitar el campo ${k || i + 1}`}
            className="rounded-lg px-2 text-sm font-bold text-coral-oscuro hover:bg-fondo-gris"
          >
            Quitar
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...filas, ['', '']])} className="self-start text-sm font-bold text-lila">
        + Añadir campo
      </button>
    </fieldset>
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
          <select className={claseCampo} value={canal} onChange={(e) => setCanal(e.target.value as CanalInteraccion)}>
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
  const [pestana, setPestana] = useState<Pestana>('progreso')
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

  return (
    <PaginaAdmin
      titulo={
        <span className="flex flex-wrap items-center gap-3">
          {ficha.codigo}
          <span className="font-sans text-base font-semibold">{ficha.datos_personales.nombre}</span>
        </span>
      }
      subtitulo={
        <span className="flex flex-wrap items-center gap-2">
          {textoPrograma(ficha.programa)} · ruta {ficha.ruta} ({ficha.pais}) · alta {fecha(ficha.fecha_alta)}
        </span>
      }
      acciones={
        <Link to="/admin/profes" className="text-sm font-bold text-white">
          ← Volver a la lista
        </Link>
      }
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
                {p.id === 'documentos' && ` (${ficha.documentos.length})`}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`tab-${pestana}`}>
            {pestana === 'progreso' && <Progreso ficha={ficha} onHecho={marcarHecho} />}
            {pestana === 'documentos' && <Documentos documentos={ficha.documentos} />}
            {pestana === 'historial' && <Historial ficha={ficha} />}
            {pestana === 'datos' && <DatosPersonales key={ficha.id} ficha={ficha} onGuardado={recargar} />}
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
          <BotonSecundario to="/admin/documentos">Ir a documentos por revisar</BotonSecundario>
        </aside>
      </div>
    </PaginaAdmin>
  )
}
