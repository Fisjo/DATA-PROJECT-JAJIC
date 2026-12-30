import { useState } from 'react'
import { adminApi } from '../../api/admin'
import type { EstadoDocumento as Estado } from '../../api/tiposAdmin'
import { Aviso, CajaError, Cargando, Vacio } from '../comunes'
import { fecha, usePeticion } from '../utilidades'
import { RevisionDocumento } from './RevisionDocumento'

const FILTROS: { id: Estado; texto: string }[] = [
  { id: 'subido', texto: 'Por revisar' },
  { id: 'validado', texto: 'Validados' },
  { id: 'rechazado', texto: 'Rechazados' },
]

/** Todos los documentos, uno detrás de otro: se valida o rechaza y pasa al siguiente. Vive dentro de Profes. */
export function BandejaDocumentos() {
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
    <>
      <div role="tablist" aria-label="Estado de los documentos" className="flex gap-1 self-start rounded-full bg-fondo-gris p-1">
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
            className={`h-9 rounded-full px-4 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-coral ${
              estado === f.id ? 'bg-white text-coral shadow-tarjeta' : 'text-texto hover:text-tinta'
            }`}
          >
            {f.texto}
            {f.id === estado && lista.datos && <span className="ml-1.5 font-semibold text-suave tabular-nums">{docs.length}</span>}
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
          {actual && (
            <div className="sticky top-4">
              <RevisionDocumento key={actual.id} doc={actual} onHecho={hecho} />
            </div>
          )}
        </div>
      )}
    </>
  )
}
