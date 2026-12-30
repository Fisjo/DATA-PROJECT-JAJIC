import type { CampoPerfil, Ciudad, Opcion } from '../../api/tiposAdmin'
import { Titulo2 } from '../../componentes/Basicos'
import { Campo, Pastillas } from '../comunes'
import { claseCampo, nombrePais } from '../utilidades'
import { CLAVE_PAPELES, conValor, extras, leerPapeles, textoLibre } from '../perfil'

type Valores = Record<string, unknown>

const ESTADOS_PAPEL: Opcion[] = [
  { clave: 'tiene', texto: 'Lo tiene' },
  { clave: 'en_tramite', texto: 'En trámite' },
  { clave: 'falta', texto: 'Le falta' },
]

function Pregunta({ campo, valor, onChange }: { campo: CampoPerfil; valor: unknown; onChange: (v: unknown) => void }) {
  if (campo.tipo === 'opcion' || campo.tipo === 'varias') {
    const varias = campo.tipo === 'varias'
    const actual = Array.isArray(valor) ? valor.map(String) : valor ? [String(valor)] : []
    // Una respuesta antigua que ya no está en la lista se sigue enseñando, para no perderla sin querer.
    const sueltas = actual.filter((v) => !campo.opciones.some((o) => o.clave === v)).map((v) => ({ clave: v, texto: v }))
    return (
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{campo.texto}</span>
        <Pastillas
          etiqueta={campo.texto}
          opciones={[...campo.opciones, ...sueltas]}
          valor={actual}
          varias={varias}
          onChange={(v) => onChange(varias ? v : v[0])}
        />
      </div>
    )
  }
  const tipo = { texto: 'text', numero: 'number', fecha: 'date' }[campo.tipo]
  return (
    <Campo etiqueta={campo.texto} className="max-w-sm">
      <input
        type={tipo}
        min={campo.tipo === 'numero' ? 0 : undefined}
        max={campo.tipo === 'numero' ? 60 : undefined}
        maxLength={200}
        className={claseCampo}
        value={textoLibre(valor)}
        onChange={(e) => onChange(campo.tipo === 'numero' && e.target.value ? Number(e.target.value) : e.target.value)}
      />
    </Campo>
  )
}

/** Preguntas del perfil agrupadas por tema, qué papeles tiene y datos extra. Lo define la API, no esta pantalla. */
export function CamposPerfil({
  campos,
  papeles,
  programa,
  valores,
  onChange,
}: {
  campos: CampoPerfil[]
  papeles: Opcion[]
  programa: string | null
  valores: Valores
  onChange: (valores: Valores) => void
}) {
  const visibles = campos.filter((c) => !c.programas.length || (programa !== null && c.programas.includes(programa)))
  const secciones = [...new Set(visibles.map((c) => c.seccion))]
  const estados = leerPapeles(valores)
  const libres = extras(valores, campos)

  return (
    <div className="flex flex-col gap-7">
      {papeles.length > 0 && (
        <section className="flex flex-col gap-3">
          <Titulo2>¿Qué papeles tiene ya?</Titulo2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {papeles.map((p) => (
              <li key={p.clave} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-crema px-4 py-2.5">
                <span className="text-sm font-semibold">{p.texto}</span>
                <Pastillas
                  etiqueta={p.texto}
                  opciones={ESTADOS_PAPEL}
                  valor={estados[p.clave] ? [estados[p.clave]] : []}
                  onChange={([v]) => onChange(conValor(valores, CLAVE_PAPELES, conValor(estados, p.clave, v)))}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {secciones.map((s) => (
        <section key={s} className="flex flex-col gap-4">
          <Titulo2>{s}</Titulo2>
          {visibles
            .filter((c) => c.seccion === s)
            .map((c) => (
              <Pregunta key={c.clave} campo={c} valor={valores[c.clave]} onChange={(v) => onChange(conValor(valores, c.clave, v))} />
            ))}
        </section>
      ))}
      <section className="flex flex-col gap-2">
        <Titulo2>Algo más que quieras recordar</Titulo2>
        {libres.map(([clave, valor]) => (
          <div key={clave} className="grid grid-cols-[1fr_2fr_auto] items-center gap-2">
            <span className="truncate text-sm font-semibold text-texto" title={clave}>
              {clave.replaceAll('_', ' ')}
            </span>
            <input
              aria-label={clave}
              className={claseCampo}
              value={textoLibre(valor)}
              // La clave se queda aunque se vacíe el texto: se quita con su botón.
              onChange={(e) => onChange({ ...valores, [clave]: e.target.value })}
            />
            <button
              type="button"
              onClick={() => onChange(conValor(valores, clave, undefined))}
              aria-label={`Quitar ${clave}`}
              className="rounded-lg px-2 py-1 text-sm font-bold text-coral-oscuro hover:bg-coral-claro"
            >
              Quitar
            </button>
          </div>
        ))}
        <input
          aria-label="Añadir otro dato"
          placeholder="Escribe un nombre (p. ej. Zona preferida) y pulsa Intro"
          className={`${claseCampo} max-w-md border-dashed`}
          maxLength={60}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            const clave = e.currentTarget.value.trim()
            if (!clave || clave in valores) return
            onChange({ ...valores, [clave]: '' })
            e.currentTarget.value = ''
          }}
        />
      </section>
    </div>
  )
}

/** De dónde sale, a dónde va y si ya está allí. */
export function SelectorCiudades({
  ciudades,
  pais,
  origen,
  destino,
  enDestino,
  onChange,
}: {
  ciudades: Ciudad[]
  /** País de destino de su curso. */
  pais: string | null
  origen: number | null
  destino: number | null
  enDestino: boolean
  onChange: (c: { ciudad_origen_id?: number | null; ciudad_destino_id?: number | null; en_destino?: boolean }) => void
}) {
  const id = (v: string) => (v ? Number(v) : null)
  const opciones = (lista: Ciudad[]) =>
    lista.map((c) => (
      <option key={c.id} value={c.id}>
        {c.nombre}
      </option>
    ))
  const deDestino = ciudades.filter((c) => c.pais === pais)
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-4">
        <Campo etiqueta="Sale de" ayuda="Si no está su ciudad, elige la más cercana.">
          <select className={claseCampo} value={origen ?? ''} onChange={(e) => onChange({ ciudad_origen_id: id(e.target.value) })}>
            <option value="">Sin decidir</option>
            {opciones(ciudades.filter((c) => c.pais !== pais))}
          </select>
        </Campo>
        <Campo
          etiqueta={pais ? `Quiere ir a (${nombrePais(pais)})` : 'Quiere ir a'}
          ayuda={pais && ciudades.length > 0 && !deDestino.length ? 'Todavía no hay ciudades de este país en el catálogo.' : undefined}
        >
          <select
            className={claseCampo}
            value={destino ?? ''}
            disabled={!deDestino.length}
            onChange={(e) => onChange({ ciudad_destino_id: id(e.target.value) })}
          >
            <option value="">Sin decidir</option>
            {opciones(deDestino)}
          </select>
        </Campo>
      </div>
      <label className="flex items-center gap-2.5 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-coral" checked={enDestino} onChange={(e) => onChange({ en_destino: e.target.checked })} />
        Ya está viviendo en el destino
      </label>
    </div>
  )
}
