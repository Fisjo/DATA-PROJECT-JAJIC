import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import type { Paso, Recurso } from '../../api/tipos'
import { BotonSecundario, Cabecera, Tarjeta } from '../../componentes/Basicos'
import { IconoPlay, IconoVolver } from '../../componentes/Iconos'
import { aFechaLocal, fechaCorta, hoyISO } from '../../fechas'
import { useTracker } from '../contexto'

/** Id de Vimeo a partir de su URL (vimeo.com/123 o player.vimeo.com/video/123). */
function idVimeo(url: string): string | null {
  return url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1] ?? null
}

function VideoPrincipal({ recurso }: { recurso: Recurso }) {
  const [reproduciendo, setReproduciendo] = useState(false)
  const id = idVimeo(recurso.url)

  return (
    <div className="flex flex-col gap-2">
      {reproduciendo && id ? (
        <iframe
          src={`https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`}
          title={recurso.titulo}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          className="aspect-video w-full rounded-2xl border-0 bg-[#3B3B3B]"
        />
      ) : (
        <button
          type="button"
          onClick={() => (id ? setReproduciendo(true) : window.open(recurso.url, '_blank', 'noopener'))}
          aria-label={`Ver vídeo: ${recurso.titulo}`}
          className="flex aspect-video w-full items-center justify-center rounded-2xl border-0 bg-[#3B3B3B]"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-white/92 text-tinta">
            <IconoPlay />
          </span>
        </button>
      )}
      <div>
        <p className="m-0 font-titulo text-[15px] leading-[1.2]">{recurso.titulo}</p>
        <p className="m-0 mt-[3px] text-xs text-suave">{recurso.detalle}</p>
      </div>
    </div>
  )
}

function SubirDocumento({ paso }: { paso: Paso }) {
  const { subirDocumento } = useTracker()
  const entrada = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const doc = paso.documento

  const alElegir = async (fichero: File | undefined) => {
    if (!fichero) return
    setSubiendo(true)
    setError(null)
    try {
      await subirDocumento(paso.id, fichero)
    } catch {
      setError('No hemos podido subir el documento. Inténtalo de nuevo en un momento.')
    } finally {
      setSubiendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  const estadoDoc = doc
    ? { subido: 'En revisión', validado: 'Validado', rechazado: 'Hay que repetirlo' }[doc.estado]
    : null

  return (
    <div className="flex flex-col gap-1.5">
    <Tarjeta className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[15px] font-bold">{paso.documento_titulo}</span>
        <span className="truncate text-xs text-suave">
          {doc
            ? `${estadoDoc} · ${doc.nombre_fichero}`
            : `${paso.requiere_documento ? 'Necesario' : 'Opcional'} · PDF o foto · aún nada subido`}
        </span>
      </div>
      <input
        ref={entrada}
        type="file"
        accept="application/pdf,image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => alElegir(e.target.files?.[0])}
      />
      <BotonSecundario onClick={() => entrada.current?.click()} disabled={subiendo}>
        {subiendo ? 'Subiendo…' : doc ? 'Cambiar' : 'Subir'}
      </BotonSecundario>
    </Tarjeta>
    {error && (
      <p role="alert" className="m-0 text-[13px] font-semibold text-coral-oscuro">
        {error}
      </p>
    )}
    </div>
  )
}

function MarcarHecho({ paso }: { paso: Paso }) {
  const { marcarHecho } = useTracker()
  const navigate = useNavigate()
  const hoy = hoyISO()
  const [fecha, setFecha] = useState(hoy)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      await marcarHecho(paso.id, fecha)
      navigate('/app', { state: { pasoHecho: paso.nombre } })
    } catch (err) {
      setError((err as Error).message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-1.5">
      <label htmlFor="fecha" className="text-[13px] font-bold text-texto">
        ¿Qué día lo completaste?
      </label>
      <div className="flex gap-2.5">
        <input
          id="fecha"
          type="date"
          required
          value={fecha}
          min={paso.inicio ?? undefined}
          max={hoy}
          onChange={(e) => setFecha(e.target.value)}
          className="h-[52px] w-[140px] flex-none rounded-full border border-borde bg-white px-4 font-sans text-sm font-semibold text-tinta"
        />
        <button
          type="submit"
          disabled={guardando}
          className="h-[52px] flex-1 rounded-full border-0 bg-coral font-sans text-[15px] font-bold text-white disabled:opacity-60"
        >
          {guardando ? 'Guardando…' : 'Marcar como hecho'}
        </button>
      </div>
      {error && (
        <p role="alert" className="m-0 text-[13px] font-semibold text-coral-oscuro">
          {error}
        </p>
      )}
    </form>
  )
}

/** Detalle de un paso: recursos, documento y marcar como hecho. */
export function DetallePaso() {
  const { pasoId } = useParams()
  const { tracker } = useTracker()
  const navigate = useNavigate()
  const paso = tracker.pasos.find((p) => String(p.id) === pasoId)

  if (!paso) return <Navigate to="/app/camino" replace />

  const video = paso.recursos.find((r) => r.tipo === 'video')
  const otros = paso.recursos.filter((r) => r !== video)
  const anterior = tracker.pasos.find((p) => p.orden === paso.orden - 1)

  const chipEstado =
    paso.estado === 'en_curso'
      ? 'Estás aquí'
      : paso.estado === 'hecho' && paso.fecha_real
        ? `Hecho el ${fechaCorta(paso.fecha_real)}`
        : 'Pendiente'

  return (
    <>
      <Cabecera className="pt-2.5 pr-5 pb-[18px] pl-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Volver a mi camino"
            onClick={() => navigate('/app/camino')}
            className="flex size-11 items-center justify-center border-0 bg-transparent text-white"
          >
            <IconoVolver />
          </button>
          <p className="m-0 text-[13px] font-semibold">
            Paso {paso.orden} de {tracker.pasos.length}
          </p>
        </div>
        <div className="pl-2">
          <h1 className="m-0 mt-0.5 mb-2.5 font-titulo text-[25px] leading-[1.12] font-normal">{paso.nombre}</h1>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-xl bg-white px-2.5 py-1 text-xs font-bold text-coral-oscuro">{chipEstado}</span>
            <span className="rounded-xl bg-black/25 px-2.5 py-1 text-xs font-bold text-white">
              Depende de: {paso.depende_de_texto}
            </span>
          </div>
        </div>
      </Cabecera>

      <div className="flex flex-1 flex-col gap-2.5 px-4 pt-3.5 pb-2.5">
        <p className="m-0 text-sm leading-5 text-texto">{paso.descripcion}</p>

        {paso.estado === 'pendiente' && anterior && (
          <p className="m-0 rounded-2xl bg-fondo-gris px-4 py-3 text-[13px] leading-[19px] text-texto">
            Este paso llega después de «{anterior.nombre}». Ya puedes ir viendo los recursos.
          </p>
        )}

        {video && <VideoPrincipal recurso={video} />}

        {otros.length > 0 && (
          <Tarjeta className="pt-3 pb-1">
            <h2 className="m-0 font-titulo text-[15px] leading-tight font-normal">Para este paso</h2>
            <ul className="m-0 mt-1 list-none p-0">
              {otros.map((r, i) => (
                <li key={r.id} className={i < otros.length - 1 ? 'border-b border-linea' : ''}>
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[42px] items-center justify-between gap-3 text-sm font-semibold text-tinta no-underline"
                  >
                    <span>{r.titulo}</span>
                    <span className="flex-none text-xs font-medium text-suave">{r.detalle}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}

        {paso.documento_titulo && paso.estado === 'en_curso' && <SubirDocumento paso={paso} />}

        <div className="min-h-2 flex-1" />

        {paso.estado === 'en_curso' && <MarcarHecho paso={paso} />}

        {paso.estado === 'hecho' && paso.fecha_registro && aFechaLocal(paso.fecha_registro) !== paso.fecha_real && (
          <p className="m-0 text-center text-xs text-suave">
            Lo apuntaste el {fechaCorta(aFechaLocal(paso.fecha_registro))}
          </p>
        )}
      </div>
    </>
  )
}
