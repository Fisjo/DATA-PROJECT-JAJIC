import type { EstadoSemaforo, VoyBien as DatosVoyBien } from '../api/tipos'
import { Tarjeta, Titulo2 } from './Basicos'
import { escalaVoyBien } from './escalaVoyBien'

const chip: Record<EstadoSemaforo, { texto: string; clase: string }> = {
  normal: { texto: 'Dentro de lo normal', clase: 'bg-salvia-claro text-salvia-oscuro' },
  mas_lento: { texto: 'Va un poco más lento', clase: 'bg-sobre text-miel' },
  parado: { texto: 'Más largo de lo habitual', clase: 'bg-rojo-claro text-rojo' },
}

const tranquilidad: Record<EstadoSemaforo, string | null> = {
  normal: null,
  mas_lento: 'Pasa a menudo y no es un problema. Si te atascas, pide ayuda.',
  parado: 'Si quieres, pide ayuda y lo vemos juntas.',
}

const dias = (n: number) => (n === 1 ? '1 día' : `${n} días`)

/** Tarjeta "¿Voy bien?": los días en el paso frente a lo habitual. */
export function VoyBien({ datos, dependeDe }: { datos: DatosVoyBien; dependeDe: string }) {
  const { dias_en_paso, rango_normal, estado } = datos
  const { escala, desde, hasta, marca, verDesde, verHasta } = escalaVoyBien(datos)
  const extra = tranquilidad[estado]

  return (
    <Tarjeta>
      <div className="flex flex-wrap items-center gap-2.5">
        <Titulo2>¿Voy bien?</Titulo2>
        <span className={`rounded-xl px-2.5 py-1 text-xs font-bold ${chip[estado].clase}`}>{chip[estado].texto}</span>
      </div>
      <p className="mt-1.5 mb-0 text-sm leading-5 text-texto">
        Llevas <strong>{dias(dias_en_paso)}</strong> en este paso. Lo normal es terminarlo entre{' '}
        <strong>
          {rango_normal.desde} y {rango_normal.hasta} días
        </strong>
        .{extra && ` ${extra}`}
      </p>
      <p className="mt-0.5 mb-0 text-xs text-suave">
        <strong>Depende de:</strong> {dependeDe}
      </p>

      <div className="relative mt-2.5 h-6" aria-hidden="true">
        <div className="absolute inset-x-0 top-0 h-6 rounded-xl bg-fondo-gris" />
        <div
          className="absolute top-0 h-6 rounded-xl bg-salvia-rango"
          style={{ left: `${desde}%`, width: `${hasta - desde}%` }}
        />
        <div
          className="absolute -top-[3px] -ml-0.5 h-[30px] w-1 rounded-sm bg-coral"
          style={{ left: `${marca}%` }}
        />
      </div>
      <div className="relative mt-1 h-4 text-xs text-suave" aria-hidden="true">
        <span className="absolute left-0">0</span>
        {verDesde && (
          <span className="absolute -translate-x-1/2" style={{ left: `${desde}%` }}>
            {rango_normal.desde} d
          </span>
        )}
        {verHasta && (
          <span className="absolute -translate-x-1/2" style={{ left: `${hasta}%` }}>
            {rango_normal.hasta} d
          </span>
        )}
        <span className="absolute right-0">{escala} d</span>
      </div>
    </Tarjeta>
  )
}
