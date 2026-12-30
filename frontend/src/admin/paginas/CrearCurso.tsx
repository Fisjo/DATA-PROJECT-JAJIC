import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { IconoMas } from '../../componentes/Iconos'
import { ListaOrdenable } from '../componentes/ListaOrdenable'
import { VistaMovil } from '../componentes/VistaMovil'
import { Aviso, CajaError, Campo, PaginaAdmin, Pastillas } from '../comunes'
import { duracionTexto, etapaNueva, etapasDesde, falta, pasosParaApi, totalDias, type Etapa } from '../curso'
import { claseBoton, claseCampo, nombrePais, textoPrograma, usePeticion } from '../utilidades'

const NUEVO = 'nuevo'
const OTRO = 'otro'
/** Los destinos con los que ya trabaja la empresa; con "Otro país" vale cualquiera. */
const PAISES = ['IE', 'FI']

function FilaEtapa({ etapa, indice, onCambio, onQuitar }: { etapa: Etapa; indice: number; onCambio: (c: Partial<Etapa>) => void; onQuitar: () => void }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <div className="rounded-2xl border border-borde bg-white focus-within:border-coral">
      <div className="flex items-center gap-3 py-2 pr-3 pl-2.5">
        <span className="flex size-8 flex-none items-center justify-center rounded-full bg-mostaza-claro font-titulo text-sm font-bold tabular-nums">{indice + 1}</span>
        <input
          aria-label={`Nombre de la etapa ${indice + 1}`}
          placeholder="¿Qué tiene que hacer la profe?"
          className="h-9 min-w-0 flex-1 border-0 bg-transparent font-sans text-[15px] font-bold text-tinta outline-none placeholder:font-normal placeholder:text-suave"
          value={etapa.nombre}
          maxLength={200}
          onChange={(e) => onCambio({ nombre: e.target.value })}
        />
        <label className="flex flex-none items-center gap-1.5 text-xs text-suave">
          <input
            type="number"
            min={0}
            max={3650}
            aria-label={`Días de la etapa ${indice + 1}`}
            className="h-8 w-16 rounded-lg border border-borde bg-white px-2 text-right font-sans text-sm font-semibold text-tinta outline-none focus-visible:border-coral"
            value={etapa.dias ?? ''}
            onChange={(e) => onCambio({ dias: e.target.value === '' ? null : Number(e.target.value) })}
          />
          días
        </label>
        <button type="button" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)} className="flex-none text-sm font-bold text-coral">
          {abierta ? 'Cerrar' : 'Detalles'}
        </button>
        <button type="button" onClick={onQuitar} aria-label={`Quitar la etapa ${indice + 1}`} className="flex-none text-sm font-bold text-suave hover:text-coral-oscuro">
          Quitar
        </button>
      </div>
      {(etapa.documento || etapa.recursos > 0) && !abierta && (
        <p className="m-0 pb-2.5 pl-[54px] text-xs text-suave">
          {[etapa.documento && 'Pide un documento', etapa.recursos > 0 && `Trae ${etapa.recursos} vídeos y enlaces`].filter(Boolean).join(' · ')}
        </p>
      )}
      {abierta && (
        <div className="flex flex-col gap-3 border-t border-linea px-4 py-4">
          <Campo etiqueta="Explícaselo a la profe">
            <textarea
              className={`${claseCampo} h-20 py-2`}
              value={etapa.descripcion}
              maxLength={4000}
              onChange={(e) => onCambio({ descripcion: e.target.value })}
            />
          </Campo>
          <label className="flex items-center gap-2.5 text-sm font-semibold">
            <input type="checkbox" className="size-4 accent-coral" checked={etapa.documento} onChange={(e) => onCambio({ documento: e.target.checked })} />
            Tiene que subir un documento
          </label>
        </div>
      )}
    </div>
  )
}

/** /admin/cursos/nuevo: el curso entero en una pantalla, con vista previa del móvil. */
export function CrearCurso() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const programas = usePeticion(() => adminApi.programas(), [])
  const rutas = usePeticion(() => adminApi.rutas(), [])
  const [programa, setPrograma] = useState(params.get('programa') ?? '')
  const [programaNuevo, setProgramaNuevo] = useState('')
  const [pais, setPais] = useState('IE')
  const [otroPais, setOtroPais] = useState('')
  // null = todavía no lo ha escrito nadie: se propone uno.
  const [nombreEscrito, setNombre] = useState<string | null>(null)
  const [base, setBase] = useState<string>('')
  const [etapas, setEtapas] = useState<Etapa[]>([])
  const [nuevaEtapa, setNuevaEtapa] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const elegido = programas.datos?.find((p) => String(p.id) === programa)
  const textoElegido = programa === NUEVO ? programaNuevo.trim() : elegido ? textoPrograma(elegido.nombre) : ''
  const codigoPais = pais === OTRO ? otroPais.toUpperCase() : pais
  const destino = codigoPais.length === 2 ? nombrePais(codigoPais) : 'su destino'
  const nombre = nombreEscrito ?? (textoElegido ? `${textoElegido} en ${destino}` : '')
  const dias = totalDias(etapas.map((e) => e.dias))

  const partirDe = async (id: string) => {
    if (etapas.length && !window.confirm('Se cambiarán las etapas que tienes ahora. ¿Continuar?')) return
    setBase(id)
    setError(null)
    if (!id) {
      setEtapas([])
      return
    }
    try {
      setEtapas(etapasDesde(await adminApi.pasos(Number(id))))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const anadir = () => {
    if (!nuevaEtapa.trim()) return
    setEtapas((es) => [...es, etapaNueva(nuevaEtapa.trim())])
    setNuevaEtapa('')
  }

  const crear = async (e: FormEvent) => {
    e.preventDefault()
    // Si queda una etapa a medio escribir, también cuenta.
    const todas = nuevaEtapa.trim() ? [...etapas, etapaNueva(nuevaEtapa.trim())] : etapas
    const problema = falta(textoElegido, nombre, codigoPais, todas)
    if (problema) {
      setError(problema)
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const ruta = await adminApi.crearCurso({
        ...(programa === NUEVO ? { programa_nuevo: programaNuevo.trim() } : { programa_id: Number(programa) }),
        pais: codigoPais,
        nombre: nombre.trim(),
        pasos: pasosParaApi(todas),
      })
      navigate(`/admin/cursos/${ruta.id}?creado=1`)
    } catch (err) {
      setError((err as Error).message)
      setGuardando(false)
    }
  }

  return (
    <PaginaAdmin
      titulo="Crear un curso"
      subtitulo="Elige para quién es, ordena las etapas y listo. Después podrás añadir los vídeos."
      volver={{ to: '/admin/cursos', texto: 'Cursos' }}
      dibujo="avion"
    >
      <div className="relative grid grid-cols-[minmax(0,1fr)_290px] items-start gap-8">
        <form onSubmit={crear} className="flex min-w-0 flex-col gap-4">
          {(programas.error || rutas.error) && <CajaError mensaje={(programas.error || rutas.error)!} reintentar={() => (programas.recargar(), rutas.recargar())} />}
          <Tarjeta className="flex flex-col gap-5 px-6 py-6">
            <div className="flex flex-col gap-2.5">
              <Titulo2>¿Para qué profes es?</Titulo2>
              <Pastillas
                etiqueta="Programa"
                opciones={[
                  ...(programas.datos ?? []).map((p) => ({ clave: String(p.id), texto: textoPrograma(p.nombre) })),
                  { clave: NUEVO, texto: 'Otro tipo…' },
                ]}
                valor={programa ? [programa] : []}
                onChange={([v]) => setPrograma(v ?? '')}
              />
              {programa === NUEVO && (
                <input
                  aria-label="Nuevo tipo de profe"
                  autoFocus
                  placeholder="Por ejemplo, Educación especial"
                  className={`${claseCampo} max-w-sm`}
                  value={programaNuevo}
                  maxLength={60}
                  onChange={(e) => setProgramaNuevo(e.target.value)}
                />
              )}
            </div>
            <div className="flex flex-col gap-2.5">
              <Titulo2>¿A qué país van?</Titulo2>
              <div className="flex flex-wrap items-center gap-2">
                <Pastillas
                  etiqueta="País"
                  opciones={[...PAISES.map((p) => ({ clave: p, texto: nombrePais(p) })), { clave: OTRO, texto: 'Otro país…' }]}
                  valor={[pais]}
                  onChange={([v]) => v && setPais(v)}
                />
                {pais === OTRO && (
                  <>
                    <input
                      aria-label="Código del país, dos letras"
                      autoFocus
                      placeholder="Código, p. ej. DE"
                      className={`${claseCampo} w-40! uppercase`}
                      value={otroPais}
                      onChange={(e) => setOtroPais(e.target.value.replace(/[^a-z]/gi, '').slice(0, 2))}
                    />
                    {codigoPais.length === 2 && <strong className="text-sm">{destino}</strong>}
                  </>
                )}
              </div>
            </div>
            <Campo etiqueta="Nombre del curso" className="max-w-md">
              <input className={claseCampo} value={nombre} maxLength={200} onChange={(e) => setNombre(e.target.value)} />
            </Campo>
          </Tarjeta>

          <Tarjeta className="flex flex-col gap-5 px-6 py-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <Titulo2>Las etapas del viaje</Titulo2>
                <p className="m-0 mt-1 text-sm text-suave">
                  {etapas.length === 0
                    ? 'Parte de un curso que ya tengas o escríbelas de cero.'
                    : `${etapas.length} ${etapas.length === 1 ? 'etapa' : 'etapas'}${dias ? `, ${duracionTexto(dias)} en total` : ''}. Arrastra para ordenarlas.`}
                </p>
              </div>
              <label className="flex flex-none items-center gap-2 text-sm font-semibold">
                Partir de
                <select className={`${claseCampo} w-52!`} value={base} onChange={(e) => void partirDe(e.target.value)}>
                  <option value="">Cero</option>
                  {(rutas.datos ?? [])
                    .filter((r) => r.total_pasos > 0)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nombre} ({r.total_pasos} etapas)
                      </option>
                    ))}
                </select>
              </label>
            </div>
            {etapas.length > 0 && (
              <ListaOrdenable elementos={etapas} onOrdenar={setEtapas}>
                {(e, i) => (
                  <FilaEtapa
                    etapa={e}
                    indice={i}
                    onCambio={(c) => setEtapas((es) => es.map((x) => (x.clave === e.clave ? { ...x, ...c } : x)))}
                    onQuitar={() => setEtapas((es) => es.filter((x) => x.clave !== e.clave))}
                  />
                )}
              </ListaOrdenable>
            )}
            <div className="flex gap-2">
              <input
                aria-label="Nueva etapa"
                placeholder="Escribe la siguiente etapa y pulsa Intro"
                className={`${claseCampo} h-11! border-dashed`}
                value={nuevaEtapa}
                maxLength={200}
                onChange={(e) => setNuevaEtapa(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  anadir()
                }}
              />
              <button
                type="button"
                onClick={anadir}
                disabled={!nuevaEtapa.trim()}
                className="inline-flex h-11 flex-none items-center gap-2 rounded-full bg-mostaza-claro px-4 font-sans text-sm font-bold text-tinta hover:bg-mostaza disabled:opacity-50"
              >
                <IconoMas /> Añadir
              </button>
            </div>
            {base && <p className="m-0 text-xs text-suave">Se copian también los vídeos y enlaces. Los ficheros subidos hay que volver a subirlos.</p>}
          </Tarjeta>
          {error && <Aviso tono="error">{error}</Aviso>}
          <button type="submit" disabled={guardando} className={`self-start ${claseBoton}`}>
            {guardando ? 'Creando…' : 'Crear curso'}
          </button>
        </form>
        <div className="sticky top-6">
          <VistaMovil titulo={nombre} pais={destino} pasos={etapas} />
        </div>
      </div>
    </PaginaAdmin>
  )
}
