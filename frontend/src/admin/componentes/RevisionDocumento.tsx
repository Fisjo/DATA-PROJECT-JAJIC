import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { Documento } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { CajaError, Campo, Cargando } from '../comunes'
import { abrirDocumento, claseBoton2, claseCampo, fecha } from '../utilidades'

const ESTADO_DOC = {
  subido: { texto: 'Por revisar', clase: 'bg-ambar-claro text-ambar-oscuro' },
  validado: { texto: 'Validado', clase: 'bg-salvia-claro text-salvia-oscuro' },
  rechazado: { texto: 'Rechazado', clase: 'bg-coral-claro text-coral-oscuro' },
}

export function EstadoDocumento({ estado }: { estado: Documento['estado'] }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${ESTADO_DOC[estado].clase}`}>
      {ESTADO_DOC[estado].texto}
    </span>
  )
}

/** Vista previa de un documento con validar / rechazar. Se usa en la bandeja y en la ficha. */
export function RevisionDocumento({ doc, onHecho }: { doc: Documento; onHecho: (mensaje: string) => void }) {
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
    <Tarjeta className="flex flex-col gap-3 px-5 py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Titulo2>{doc.tipo_descripcion ?? doc.tipo}</Titulo2>
          <p className="m-0 mt-1 text-xs text-suave">
            <Link to={`/admin/profes/${doc.profe_id}?ver=documentos`} className="font-bold text-lila">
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
              className={claseBoton2}
            >
              Rechazar…
            </button>
          </div>
        ))}
    </Tarjeta>
  )
}
