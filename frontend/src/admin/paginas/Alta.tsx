import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { PasoCurso, ResultadoAlta, UsuarioEquipo } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { IconoCheck } from '../../componentes/Iconos'
import { CamposPerfil, SelectorCiudades } from '../componentes/Perfil'
import { TarjetaEmbarque } from '../componentes/TarjetaEmbarque'
import { Aviso, CajaError, Campo, Cargando, PaginaAdmin } from '../comunes'
import { papelesPendientes, respuesta } from '../perfil'
import { claseBoton, claseBoton2, claseCampo, nombrePais, usePeticion } from '../utilidades'

const FASES = ['Quién es y a dónde va', 'Su perfil', 'Por dónde empieza']

const VACIA = {
  nombre: '',
  email: '',
  telefono: '',
  ruta_id: null as number | null,
  ciudad_origen_id: null as number | null,
  ciudad_destino_id: null as number | null,
  en_destino: false,
  formulario: {} as Record<string, unknown>,
  hechos: [] as number[],
  notas: '',
}

function Fases({ actual, onIr }: { actual: number; onIr: (i: number) => void }) {
  return (
    <ol className="m-0 flex list-none gap-2 p-0" aria-label="Pasos del alta">
      {FASES.map((f, i) => (
        <li key={f} className="flex-1">
          <button
            type="button"
            disabled={i >= actual}
            aria-current={i === actual ? 'step' : undefined}
            onClick={() => onIr(i)}
            className="flex w-full flex-col gap-2 border-0 bg-transparent p-0 text-left font-sans outline-none focus-visible:ring-2 focus-visible:ring-coral"
          >
            <span className={`h-1.5 rounded-full transition-colors ${i <= actual ? 'bg-coral' : 'bg-linea'}`} />
            <span className={`text-sm ${i === actual ? 'font-bold text-tinta' : 'font-semibold text-suave'}`}>{f}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

function Tipo({ activo, onClick, children, disabled }: { activo: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      disabled={disabled}
      onClick={onClick}
      className={`h-9 rounded-full px-5 font-sans text-sm font-bold transition outline-none focus-visible:ring-2 focus-visible:ring-coral disabled:opacity-50 ${
        activo ? 'bg-white text-coral shadow-tarjeta' : 'text-texto hover:text-tinta'
      }`}
    >
      {children}
    </button>
  )
}

function AltaEquipo({ onHecho }: { onHecho: (r: ResultadoAlta) => void }) {
  const [email, setEmail] = useState('')
  const [rol, setRol] = useState<'admin' | 'equipo'>('equipo')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      onHecho(await adminApi.alta({ tipo: 'equipo', email: email.trim(), rol }))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setEnviando(false)
    }
  }
  return (
    <Tarjeta className="max-w-xl px-6 py-6">
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Titulo2>Alguien del equipo</Titulo2>
        <Campo etiqueta="Email">
          <input type="email" className={claseCampo} value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Qué podrá hacer">
          <select className={claseCampo} value={rol} onChange={(e) => setRol(e.target.value as typeof rol)}>
            <option value="equipo">Llevar profes y cursos</option>
            <option value="admin">Todo, también dar de alta al equipo</option>
          </select>
        </Campo>
        {error && <Aviso tono="error">{error}</Aviso>}
        <button type="submit" disabled={enviando} className={`self-start ${claseBoton}`}>
          {enviando ? 'Dando de alta…' : 'Dar de alta'}
        </button>
      </form>
    </Tarjeta>
  )
}

function Hecho({ resultado, nombre, onOtra }: { resultado: ResultadoAlta; nombre: string; onOtra: () => void }) {
  return (
    <Tarjeta className="flex max-w-2xl animate-aparecer items-center gap-7 px-7 py-7">
      <img src="/marca/nube-gato.webp" alt="" className="w-40 flex-none animate-flotar" />
      <div className="flex flex-col gap-3">
        <Titulo2 className="text-xl">
          {resultado.tipo === 'profe' ? `${nombre} ya está a bordo` : 'Ya forma parte del equipo'}
        </Titulo2>
        <p className="m-0 text-sm text-texto">
          {resultado.codigo && `Su código es ${resultado.codigo}. `}
          {resultado.credenciales.mensaje}
        </p>
        <div className="flex gap-2">
          {resultado.tipo === 'profe' && (
            <Link to={`/admin/profes/${resultado.id}`} className={claseBoton}>
              Ver su ficha
            </Link>
          )}
          <button type="button" onClick={onOtra} className={claseBoton2}>
            Dar otra alta
          </button>
        </div>
      </div>
    </Tarjeta>
  )
}

/** /admin/alta: el equipo da de alta a una profe tras la llamada, con su perfil y su punto de partida. */
export function Alta() {
  const usuario = useOutletContext<UsuarioEquipo>()
  const rutas = usePeticion(() => adminApi.rutas(), [])
  const config = usePeticion(() => adminApi.config(), [])
  const ciudades = usePeticion(() => adminApi.ciudades(), [])
  const [tipo, setTipo] = useState<'profe' | 'equipo'>('profe')
  const [fase, setFase] = useState(0)
  const [d, setD] = useState(VACIA)
  const [pasos, setPasos] = useState<PasoCurso[]>([])
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<ResultadoAlta | null>(null)
  const cambiar = (c: Partial<typeof VACIA>) => setD((x) => ({ ...x, ...c }))

  const activas = (rutas.datos ?? []).filter((r) => r.activa && r.total_pasos > 0)
  const ruta = activas.find((r) => r.id === d.ruta_id) ?? null
  const variosPaises = new Set(activas.map((r) => r.pais)).size > 1

  useEffect(() => {
    setPasos([])
    if (d.ruta_id === null) return
    let vigente = true
    adminApi.pasos(d.ruta_id).then(
      (ps) => vigente && setPasos(ps.filter((p) => p.activo)),
      (e: Error) => vigente && setError(e.message),
    )
    return () => {
      vigente = false
    }
  }, [d.ruta_id])

  const elegirRuta = (id: number) => {
    const nueva = activas.find((r) => r.id === id)
    // Los pasos hechos son de la ruta anterior; la ciudad solo sirve si el país es el mismo.
    cambiar({ ruta_id: id, hechos: [], ...(nueva?.pais !== ruta?.pais && { ciudad_destino_id: null }) })
  }

  const guardar = async () => {
    setEnviando(true)
    setError(null)
    try {
      setResultado(
        await adminApi.alta({
          tipo: 'profe',
          nombre: d.nombre.trim(),
          email: d.email.trim(),
          telefono: d.telefono.trim() || null,
          ruta_id: d.ruta_id!,
          formulario_inicial: d.formulario,
          notas_llamada: d.notas.trim() || null,
          pasos_hechos: d.hechos,
          ciudad_origen_id: d.ciudad_origen_id,
          ciudad_destino_id: d.ciudad_destino_id,
          en_destino: d.en_destino,
        }),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  const siguiente = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (d.ruta_id === null) {
      setError('Elige el curso que va a hacer.')
      return
    }
    if (fase < FASES.length - 1) {
      setFase(fase + 1)
      window.scrollTo(0, 0)
    } else void guardar()
  }

  const campos = config.datos?.campos_perfil ?? []
  const papeles = config.datos?.papeles ?? []
  const ciudad = (id: number | null) => ciudades.datos?.find((c) => c.id === id)?.nombre ?? null
  const ingles = [respuesta(campos, d.formulario, 'nivel_ingles'), respuesta(campos, d.formulario, 'ingles_acreditado')]
    .filter(Boolean)
    .join(' · ')
  const faltan = papelesPendientes(d.formulario, papeles).map((p) => p.texto).join(', ')
  const primero = pasos.find((p) => !d.hechos.includes(p.id))

  return (
    <PaginaAdmin
      titulo={tipo === 'profe' ? 'Una profe nueva se sube al avión' : 'Alta del equipo'}
      subtitulo={tipo === 'profe' ? 'Cuéntanos lo que sabes de la llamada y le preparamos su camino.' : 'Alguien que usará este panel.'}
      dibujo="nubes"
      acciones={
        !resultado &&
        usuario.rol === 'admin' && (
          <div role="group" aria-label="A quién das de alta" className="flex gap-1 rounded-full bg-white/60 p-1">
            <Tipo activo={tipo === 'profe'} onClick={() => setTipo('profe')}>
              Profe
            </Tipo>
            <Tipo activo={tipo === 'equipo'} onClick={() => setTipo('equipo')}>
              Equipo
            </Tipo>
          </div>
        )
      }
    >
      {resultado ? (
        <Hecho
          resultado={resultado}
          nombre={d.nombre.trim()}
          onOtra={() => {
            setResultado(null)
            setD(VACIA)
            setFase(0)
          }}
        />
      ) : tipo === 'equipo' ? (
        <AltaEquipo onHecho={setResultado} />
      ) : (
        <div className="relative grid grid-cols-[minmax(0,1fr)_330px] items-start gap-7">
          <form onSubmit={siguiente} className="flex min-w-0 flex-col gap-4">
            <Fases actual={fase} onIr={setFase} />
            {[rutas, config, ciudades].map((p, i) => p.error && <CajaError key={i} mensaje={p.error} reintentar={p.recargar} />)}

            {fase === 0 && (
              <>
                <Tarjeta className="flex flex-col gap-4 px-6 py-6">
                  <Campo etiqueta="¿Cómo se llama?">
                    <input
                      className={claseCampo}
                      value={d.nombre}
                      onChange={(e) => cambiar({ nombre: e.target.value })}
                      placeholder="Nombre y apellidos"
                      maxLength={200}
                      required
                    />
                  </Campo>
                  <div className="grid grid-cols-2 gap-4">
                    <Campo etiqueta="Email">
                      <input type="email" className={claseCampo} value={d.email} onChange={(e) => cambiar({ email: e.target.value })} required />
                    </Campo>
                    <Campo etiqueta="Teléfono (opcional)">
                      <input
                        type="tel"
                        className={claseCampo}
                        value={d.telefono}
                        onChange={(e) => cambiar({ telefono: e.target.value })}
                        maxLength={40}
                      />
                    </Campo>
                  </div>
                </Tarjeta>
                <Tarjeta className="flex flex-col gap-4 px-6 py-6">
                  <Titulo2>¿Qué curso va a hacer?</Titulo2>
                  {rutas.cargando && <Cargando />}
                  <div className="grid grid-cols-3 gap-3">
                    {activas.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        aria-pressed={r.id === d.ruta_id}
                        onClick={() => elegirRuta(r.id)}
                        className={`relative flex flex-col gap-0.5 rounded-2xl border-2 px-4 py-4 text-left font-sans transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                          r.id === d.ruta_id ? 'border-coral bg-coral-claro' : 'border-borde bg-white hover:border-tinta'
                        }`}
                      >
                        <span className="pr-6 font-titulo text-[17px] font-bold">{r.nombre}</span>
                        <span className="text-xs text-texto">
                          {variosPaises && `${nombrePais(r.pais)} · `}
                          {r.total_pasos} etapas
                        </span>
                        {r.id === d.ruta_id && (
                          <span className="absolute top-3.5 right-3.5 flex size-6 items-center justify-center rounded-full bg-coral text-white">
                            <IconoCheck />
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <SelectorCiudades
                    ciudades={ciudades.datos ?? []}
                    pais={ruta?.pais ?? null}
                    origen={d.ciudad_origen_id}
                    destino={d.ciudad_destino_id}
                    enDestino={d.en_destino}
                    onChange={cambiar}
                  />
                </Tarjeta>
              </>
            )}

            {fase === 1 && (
              <Tarjeta className="px-6 py-6">
                <p className="m-0 mb-6 text-sm text-suave">Nada es obligatorio: rellena lo que sepas y completa el resto en su ficha.</p>
                {config.datos ? (
                  <CamposPerfil
                    campos={campos}
                    papeles={papeles}
                    programa={ruta?.programa ?? null}
                    valores={d.formulario}
                    onChange={(formulario) => cambiar({ formulario })}
                  />
                ) : (
                  <Cargando />
                )}
              </Tarjeta>
            )}

            {fase === 2 && (
              <Tarjeta className="flex flex-col gap-5 px-6 py-6">
                <div>
                  <Titulo2>¿Qué etapas tiene ya hechas?</Titulo2>
                  <p className="m-0 mt-1 text-sm text-suave">
                    {primero ? (
                      <>
                        Empezará en <strong className="text-tinta">{primero.nombre}</strong>.
                      </>
                    ) : (
                      'Lo tiene todo hecho: su camino saldrá completado.'
                    )}
                  </p>
                </div>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {pasos.map((p) => {
                    const hecho = d.hechos.includes(p.id)
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          aria-pressed={hecho}
                          onClick={() => cambiar({ hechos: hecho ? d.hechos.filter((x) => x !== p.id) : [...d.hechos, p.id] })}
                          className={`flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left font-sans transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                            hecho ? 'border-bien bg-salvia-claro' : 'border-borde bg-white hover:border-tinta'
                          }`}
                        >
                          <span
                            className={`flex size-7 flex-none items-center justify-center rounded-full ${hecho ? 'bg-bien text-white' : 'border-2 border-borde bg-white'}`}
                          >
                            {hecho && <IconoCheck />}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-sm font-bold">{p.nombre}</span>
                            {p.descripcion && <span className="text-xs text-texto">{p.descripcion}</span>}
                          </span>
                          <span className="ml-auto flex-none text-xs font-bold text-suave">{hecho ? 'Hecha' : 'Por hacer'}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                <Campo etiqueta="Notas de la llamada (opcional)" ayuda="Solo las ve el equipo. Sin datos de salud ni de dinero.">
                  <textarea className={`${claseCampo} h-24 py-2`} value={d.notas} onChange={(e) => cambiar({ notas: e.target.value })} maxLength={4000} />
                </Campo>
              </Tarjeta>
            )}

            {error && <Aviso tono="error">{error}</Aviso>}
            <div className="flex items-center gap-2">
              {fase > 0 && (
                <button type="button" onClick={() => setFase(fase - 1)} className={claseBoton2}>
                  Atrás
                </button>
              )}
              <button type="submit" disabled={enviando} className={claseBoton}>
                {fase < FASES.length - 1 ? 'Continuar' : enviando ? 'Dando de alta…' : 'Dar de alta'}
              </button>
            </div>
          </form>
          <div className="sticky top-6">
            <TarjetaEmbarque
              nombre={d.nombre}
              origen={ciudad(d.ciudad_origen_id)}
              destino={ciudad(d.ciudad_destino_id) ?? (ruta && nombrePais(ruta.pais))}
              curso={ruta?.nombre ?? null}
              ingles={ingles || null}
              papeles={faltan || null}
              pasos={pasos}
              hechos={d.hechos}
            />
          </div>
        </div>
      )}
    </PaginaAdmin>
  )
}
