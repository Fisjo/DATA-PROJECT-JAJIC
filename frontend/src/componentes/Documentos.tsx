import { useRef, useState } from 'react'
import { TEXTO_ESTADO, type EstadoVisible } from '../app/documentos'
import { useTracker } from '../app/contexto'
import { IconoSubir } from './Iconos'

const COLOR_ESTADO: Record<EstadoVisible, string> = {
  validado: 'bg-salvia-claro text-salvia-oscuro',
  en_revision: 'bg-sobre text-miel',
  rechazado: 'bg-rojo-claro text-rojo',
  pendiente: 'bg-fondo-gris text-suave',
  aun_no_toca: 'bg-fondo-gris text-suave',
}

/** Chip con el estado de un documento, con los colores de la leyenda del diseño. */
export function ChipDocumento({ estado }: { estado: EstadoVisible }) {
  return (
    <span className={`rounded-xl px-2.5 py-[3px] text-xs font-bold whitespace-nowrap ${COLOR_ESTADO[estado]}`}>
      {TEXTO_ESTADO[estado]}
    </span>
  )
}

interface PropsSubir {
  documentoId: number
  tituloDocumento: string
  texto: string
  /** "lila": botón del detalle del paso. "coral": botón de Papeles, con icono. */
  estilo: 'lila' | 'coral'
  className?: string
}

/** Botón que abre el selector de ficheros (PDF o foto) y sube el documento elegido. */
export function BotonSubir({ documentoId, tituloDocumento, texto, estilo, className = '' }: PropsSubir) {
  const { subirDocumento } = useTracker()
  const entrada = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState(false)

  const alElegir = async (fichero: File | undefined) => {
    if (!fichero) return
    setSubiendo(true)
    setError(false)
    try {
      await subirDocumento(documentoId, fichero)
    } catch {
      setError(true)
    } finally {
      setSubiendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  const clase =
    estilo === 'lila'
      ? 'h-11 border-lila px-4 text-lila'
      : 'h-10 gap-2 border-coral px-4 text-coral'

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <input
        ref={entrada}
        type="file"
        accept="application/pdf,image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => alElegir(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => entrada.current?.click()}
        disabled={subiendo}
        aria-label={`${texto}: ${tituloDocumento}`}
        className={`inline-flex flex-none items-center justify-center self-start rounded-full border-2 bg-white font-sans text-sm font-bold disabled:opacity-60 ${clase}`}
      >
        {estilo === 'coral' && <IconoSubir />}
        <span>{subiendo ? 'Subiendo…' : texto}</span>
      </button>
      {error && (
        <p role="alert" className="m-0 text-[13px] font-semibold text-coral-oscuro">
          No hemos podido subir el documento. Inténtalo de nuevo en un momento.
        </p>
      )}
    </div>
  )
}
