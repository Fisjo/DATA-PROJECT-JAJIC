import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { Documento, EstadoDocumento as Estado } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { Aviso, CajaError, Campo, Cargando, PaginaAdmin, Vacio } from '../comunes'
import { abrirDocumento, claseCampo, fecha, usePeticion } from '../utilidades'
import { EstadoDocumento } from './FichaProfe'

const FILTROS: { id: Estado; texto: string }[] = [
  { id: 'subido', texto: 'Por revisar' },
  { id: 'validado', texto: 'Validados' },
  { id: 'rechazado', texto: 'Rechazados' },
]

function Revision({ doc, onHecho }: { doc: Documento; onHecho: (mensaje: string) => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [rechazando, setRechazando] = useState(false)
  const [enviando, setEnviando] = useState(false)

  // El componente va con key={doc.id}: al cambiar de documento se monta de nuevo con el estado limpio.
  useEffect(() => {
    adminApi.urlDocumento(doc.id).then(
      (r) => setUrl(r.url),
      (e: Error) => setError(e.message),
    )
  }, [doc.id])

  const revisar = async (estado: 'validado' | 'rechazado') => {
    setEnviando(true)
    try {
      const r = await adminApi.revisarDocumento(doc.id, estado, motivo.trim())
      onHecho(r.mensaje)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  const esImagen = /\.(png|jpe?g|webp)$/i.test(doc.nombre_fichero)

  return (
    <Tarjeta className="sticky top-4 flex flex-col gap-3 px-5 py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Titulo2>{doc.tipo_descripcion ?? doc.tipo}</Titulo2>
          <p className="m-0 mt-1 text-xs text-suave">
            <Link to={`/admin/profes/${doc.profe_id}`} className="font-bold text-lila">
              {doc.codigo}
            </Link>
            {doc.paso_nombre && ` · completa el paso «${doc.paso_nombre}»`} · subido {fecha(doc.subido_en)}
          </p>
        </div>
        <EstadoDocumento estado={doc.estado} />
      </div>
      {error && <CajaError mensaje={error} />}
      {!url && !error && <Cargando texto="Cargando vista previa…" />}
      {url &&
        (esImagen ? (
          <img src={url} alt={`Vista previa de ${doc.nombre_fichero}`} className="max-h-[60vh] w-full rounded-xl border border-borde object-contain" />
        ) : (
          <iframe src={url} title={`Vista previa de ${doc.nombre_fichero}`} className="h-[60vh] w-full rounded-xl border border-borde bg-fondo-gris" />
        ))}
      <div className="flex items-center justify-between text-xs text-suave">
        <span>{doc.nombre_fichero}</span>
        <button type="button" onClick={() => abrirDocumento(doc.id)} className="font-bold text-lila">
          Abrir en otra pestaña
        </button>
      </div>
      {doc.motivo_rechazo && <p className="m-0 text-sm text-texto">Motivo del rechazo: {doc.motivo_rechazo}</p>}
      {doc.estado === 'subido' &&
        (rechazando ? (
          <div className="flex flex-col gap-3 border-t border-linea pt-3">
            <Campo etiqueta="Motivo del rechazo" ayuda="Lo verá la profe: di qué tiene que cambiar.">
              <input className={claseCampo} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={280} autoFocus />
            </Campo>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!motivo.trim() || enviando}
                onClick={() => revisar('rechazado')}
                className="h-11 rounded-full bg-coral-oscuro px-5 font-sans text-sm font-bold text-white disabled:opacity-50"
              >
                Rechazar documento
              </button>
              <button type="button" onClick={() => setRechazando(false)} className="h-11 rounded-full px-4 font-sans text-sm font-bold text-lila">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 border-t border-linea pt-3">
            <button
              type="button"
              disabled={enviando}
              onClick={() => revisar('validado')}
              className="h-11 rounded-full bg-salvia-oscuro px-5 font-sans text-sm font-bold text-white disabled:opacity-50"
            >
              Validar{doc.paso_id ? ' y completar el paso' : ''}
            </button>
            <button
              type="button"
              onClick={() => setRechazando(true)}
              className="h-11 rounded-full border-2 border-lila bg-white px-4 font-sans text-sm font-bold text-lila"
            >
              Rechazar…
            </button>
          </div>
        ))}
    </Tarjeta>
  )
}

/** /admin/documentos: bandeja de documentos por revisar. */
export function Documentos() {
  const [estado, setEstado] = useState<Estado>('subido')
  const lista = usePeticion(() => adminApi.documentos(estado), [estado])
  const [elegido, setElegido] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const docs = lista.datos ?? []
  const actual = docs.find((d) => d.id === elegido) ?? docs[0] ?? null

  const hecho = (mensaje: string) => {
    setAviso(mensaje)
    const i = docs.findIndex((d) => d.id === actual?.id)
    setElegido(docs[i + 1]?.id ?? null)
    lista.recargar()
  }

  return (
    <PaginaAdmin
      titulo="Documentos"
      subtitulo={estado === 'subido' && lista.datos ? `${docs.length} por revisar, los más antiguos primero.` : 'Documentos de las profes.'}
    >
      <div role="tablist" aria-label="Estado de los documentos" className="flex gap-1 border-b border-borde">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={estado === f.id}
            onClick={() => {
              setEstado(f.id)
              setElegido(null)
              setAviso(null)
            }}
            className={`-mb-px border-b-[3px] px-4 py-2.5 text-sm font-bold focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none ${
              estado === f.id ? 'border-coral text-tinta' : 'border-transparent text-suave hover:text-tinta'
            }`}
          >
            {f.texto}
          </button>
        ))}
      </div>
      {aviso && <Aviso>{aviso}</Aviso>}
      {lista.error && <CajaError mensaje={lista.error} reintentar={lista.recargar} />}
      {lista.cargando && !lista.datos && <Cargando />}
      {lista.datos && docs.length === 0 && (
        <Vacio>{estado === 'subido' ? 'No hay documentos pendientes de revisar. ¡Todo al día!' : 'No hay documentos en este estado.'}</Vacio>
      )}
      {docs.length > 0 && (
        <div className="grid grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start gap-4">
          <ul className="m-0 flex max-h-[75vh] list-none flex-col gap-1.5 overflow-y-auto p-0" aria-label="Documentos">
            {docs.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  aria-current={actual?.id === d.id}
                  onClick={() => setElegido(d.id)}
                  className={`flex w-full flex-col rounded-2xl border px-4 py-3 text-left font-sans focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none ${
                    actual?.id === d.id ? 'border-coral bg-white' : 'border-borde bg-white hover:border-suave'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-tinta">
                      {d.codigo} · {d.tipo_descripcion ?? d.tipo}
                    </span>
                    <span className="text-xs text-suave">{fecha(d.subido_en)}</span>
                  </span>
                  <span className="truncate text-xs text-suave">{d.paso_nombre ? `Paso «${d.paso_nombre}»` : 'Sin paso asociado'}</span>
                </button>
              </li>
            ))}
          </ul>
          {actual && <Revision key={actual.id} doc={actual} onHecho={hecho} />}
        </div>
      )}
    </PaginaAdmin>
  )
}
