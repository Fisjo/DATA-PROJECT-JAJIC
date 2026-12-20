import { Cabecera, Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { BotonSubir, ChipDocumento } from '../../componentes/Documentos'
import { IconoDocumento } from '../../componentes/Iconos'
import { aFechaLocal, fechaCorta } from '../../fechas'
import { useTracker } from '../contexto'
import { resumenPapeles, type FilaDocumento, type ResumenPapeles } from '../documentos'

/** Barra de segmentos de la cabecera: validados (salvia), en revisión (blanco), el resto (translúcido). */
function BarraDocumentos({ total, validados, enRevision }: ResumenPapeles) {
  const segmentos = Array.from({ length: total }, (_, i) =>
    i < validados ? 'bg-salvia-media' : i < validados + enRevision ? 'bg-white' : 'bg-white/45',
  )
  return (
    <div className="mt-3 flex gap-1.5" role="img" aria-label={`${validados} de ${total} documentos validados`}>
      {segmentos.map((color, i) => (
        <div key={i} className={`h-1.5 flex-1 rounded-[3px] ${color}`} />
      ))}
    </div>
  )
}

function Fila({ fila, primera, delPasoActual }: { fila: FilaDocumento; primera: boolean; delPasoActual: boolean }) {
  const { documento: doc, paso, estado } = fila
  const dePaso = `Paso ${paso.orden} · ${paso.nombre}`
  const subido = doc.subido_en ? `Subido el ${fechaCorta(aFechaLocal(doc.subido_en))}` : null
  // En el paso actual basta con la fecha; en los demás se dice de qué paso es y, si está
  // en revisión o rechazado, también cuándo se subió.
  const partes = delPasoActual
    ? [subido ?? dePaso]
    : [dePaso, estado === 'en_revision' || estado === 'rechazado' ? subido : null]
  if (!doc.obligatorio && estado !== 'validado') partes.push('Opcional')
  const detalle = partes.filter(Boolean).join(' · ')
  const boton = fila.puedeSubir && (estado === 'pendiente' || estado === 'rechazado')

  return (
    <li className={`py-[11px] ${primera ? '' : 'border-t border-linea'} ${estado === 'aun_no_toca' ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-3">
        <span className="box-border flex size-10 flex-none items-center justify-center rounded-xl border border-linea bg-fondo-icono text-tinta">
          <IconoDocumento />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-sm leading-[18px] font-semibold">{doc.titulo}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ChipDocumento estado={estado} />
            <span className="text-xs text-suave">{detalle}</span>
          </span>
        </span>
      </div>
      {boton && (
        <BotonSubir
          documentoId={doc.id}
          tituloDocumento={doc.titulo}
          texto={estado === 'rechazado' ? 'Subir otra vez' : 'Subir documento'}
          estilo="coral"
          className="mt-2.5 mb-0.5 ml-[52px]"
        />
      )}
    </li>
  )
}

function Lista({ filas, delPasoActual }: { filas: FilaDocumento[]; delPasoActual: boolean }) {
  return (
    <ul className="m-0 list-none p-0">
      {filas.map((f, i) => (
        <Fila key={f.documento.id} fila={f} primera={i === 0} delPasoActual={delPasoActual} />
      ))}
    </ul>
  )
}

const LEYENDA = ['validado', 'en_revision', 'rechazado', 'pendiente'] as const

/** Papeles: todos los documentos de la ruta y en qué estado está cada uno. */
export function Papeles() {
  const { tracker, pasoActual } = useTracker()
  const resumen = resumenPapeles(tracker.pasos)
  const { total, validados, enRevision, delPasoActual, otros } = resumen

  return (
    <>
      <Cabecera className="px-5 pt-[22px] pb-[18px]">
        <p className="m-0 mb-1.5 text-[13px] font-semibold">{tracker.programa_texto}</p>
        <h1 className="m-0 font-titulo text-[25px] leading-[1.12] font-normal">Papeles</h1>
        <p className="m-0 mt-1.5 text-sm leading-5">
          {total === 0
            ? 'Por ahora no tienes que entregar documentos'
            : `${validados} de ${total} validados${enRevision > 0 ? ` · ${enRevision} en revisión` : ''}`}
        </p>
        {total > 0 && <BarraDocumentos {...resumen} />}
      </Cabecera>

      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-2.5">
        {pasoActual && (
          <Tarjeta className="pb-1.5">
            <Titulo2 className="mb-1">Para tu paso actual</Titulo2>
            {delPasoActual.length > 0 ? (
              <Lista filas={delPasoActual} delPasoActual />
            ) : (
              <p className="m-0 py-2.5 text-sm leading-5 text-texto">
                En «{pasoActual.nombre}» no tienes que subir nada. ¡Un papel menos!
              </p>
            )}
          </Tarjeta>
        )}

        {otros.length > 0 && (
          <Tarjeta className="pb-1.5">
            <Titulo2 className="mb-1">Entregados y próximos</Titulo2>
            <Lista filas={otros} delPasoActual={false} />
          </Tarjeta>
        )}

        {total > 0 && (
          <div className="px-1 pt-1">
            <p className="m-0 mb-1.5 text-xs font-bold text-suave">Qué significa cada estado</p>
            <div className="flex flex-wrap gap-1.5">
              {LEYENDA.map((e) => (
                <ChipDocumento key={e} estado={e} />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
