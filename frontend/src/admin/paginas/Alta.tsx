import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { PasoCurso, ResultadoAlta, UsuarioEquipo } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { Aviso, CajaError, Campo, Cargando, PaginaAdmin } from '../comunes'
import { claseCampo, textoPrograma, usePeticion } from '../utilidades'
import { EditorClaveValor } from './FichaProfe'

type Tipo = 'profe' | 'equipo'
const PASOS_WIZARD = ['Tipo de usuario', 'Datos', 'Configuración', 'Resumen']

function Indicador({ actual }: { actual: number }) {
  return (
    <ol className="m-0 flex list-none gap-2 p-0" aria-label="Pasos del alta">
      {PASOS_WIZARD.map((p, i) => (
        <li
          key={p}
          aria-current={i === actual ? 'step' : undefined}
          className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold ${
            i === actual ? 'bg-white text-coral' : i < actual ? 'bg-white/30 text-white' : 'bg-white/15 text-white/80'
          }`}
        >
          <span className="tabular-nums">{i + 1}</span>
          {p}
        </li>
      ))}
    </ol>
  )
}

function OpcionTipo({
  activo,
  onClick,
  titulo,
  texto,
  disabled,
}: {
  activo: boolean
  onClick: () => void
  titulo: string
  texto: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activo}
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col gap-1 rounded-[20px] border-2 bg-white px-5 py-4 text-left font-sans focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none disabled:opacity-50 ${
        activo ? 'border-coral' : 'border-borde hover:border-suave'
      }`}
    >
      <span className="font-titulo text-[17px] text-tinta">{titulo}</span>
      <span className="text-sm text-texto">{texto}</span>
    </button>
  )
}

function BloqueCredenciales({ mensaje }: { mensaje?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-borde bg-crema px-4 py-3">
      <div>
        <p className="m-0 text-sm font-bold text-tinta">
          Credenciales de acceso · <span className="text-ambar-oscuro">pendiente</span>
        </p>
        <p className="m-0 mt-0.5 max-w-xl text-xs text-suave">
          {mensaje ??
            'Todavía no se generan usuario ni contraseña: el equipo está decidiendo cómo se guardan (login real con Firebase). El alta se puede hacer igualmente.'}
        </p>
      </div>
      <button
        type="button"
        disabled
        title="Disponible cuando se decida cómo se guardan las credenciales"
        className="h-10 rounded-full border-2 border-lila bg-white px-4 font-sans text-sm font-bold text-lila opacity-50"
      >
        Generar credenciales
      </button>
    </div>
  )
}

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[180px_1fr] gap-3 border-b border-linea py-2 text-sm last:border-0">
      <dt className="font-semibold text-suave">{etiqueta}</dt>
      <dd className="m-0 text-tinta">{children}</dd>
    </div>
  )
}

/** /admin/alta: alta manual de una profe (con su ruta y punto de partida) o de alguien del equipo. */
export function Alta() {
  const usuario = useOutletContext<UsuarioEquipo>()
  const rutas = usePeticion(() => adminApi.rutas(), [])
  const [paso, setPaso] = useState(0)
  const [tipo, setTipo] = useState<Tipo>('profe')
  // Datos
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [telefono, setTelefono] = useState('')
  // Configuración
  const [programaId, setProgramaId] = useState<number | null>(null)
  const [rutaId, setRutaId] = useState<number | null>(null)
  const [pasosRuta, setPasosRuta] = useState<PasoCurso[]>([])
  const [hechos, setHechos] = useState<number[]>([])
  const [formulario, setFormulario] = useState<[string, string][]>([])
  const [notas, setNotas] = useState('')
  const [rol, setRol] = useState<'admin' | 'equipo'>('equipo')
  // Resultado
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<ResultadoAlta | null>(null)

  const rutasActivas = (rutas.datos ?? []).filter((r) => r.activa && r.total_pasos > 0)
  const programas = [...new Map(rutasActivas.map((r) => [r.programa_id, r.programa])).entries()]
  const rutasDelPrograma = rutasActivas.filter((r) => r.programa_id === programaId)
  const ruta = rutasActivas.find((r) => r.id === rutaId) ?? null

  useEffect(() => {
    setHechos([])
    if (rutaId === null) {
      setPasosRuta([])
      return
    }
    adminApi.pasos(rutaId).then(
      (ps) => setPasosRuta(ps.filter((p) => p.activo)),
      (e: Error) => setError(e.message),
    )
  }, [rutaId])

  const elegirPrograma = (id: number | null) => {
    setProgramaId(id)
    const opciones = rutasActivas.filter((r) => r.programa_id === id)
    setRutaId(opciones.length === 1 ? opciones[0].id : null)
  }

  const primerNoHecho = pasosRuta.find((p) => !hechos.includes(p.id))

  const siguiente = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (paso === 2 && tipo === 'profe' && rutaId === null) {
      setError('Elige el programa y la ruta.')
      return
    }
    setPaso((p) => Math.min(p + 1, 3))
  }

  const guardar = async () => {
    setEnviando(true)
    setError(null)
    try {
      const r =
        tipo === 'profe'
          ? await adminApi.alta({
              tipo: 'profe',
              nombre: nombre.trim(),
              email: email.trim(),
              telefono: telefono.trim() || null,
              ruta_id: rutaId!,
              formulario_inicial: Object.fromEntries(formulario.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v])),
              notas_llamada: notas.trim() || null,
              pasos_hechos: hechos,
            })
          : await adminApi.alta({ tipo: 'equipo', email: email.trim(), rol })
      setResultado(r)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  const reiniciar = () => {
    setResultado(null)
    setPaso(0)
    setNombre('')
    setEmail('')
    setTelefono('')
    setProgramaId(null)
    setRutaId(null)
    setFormulario([])
    setNotas('')
  }

  const botonesNav = (
    <div className="flex items-center gap-3 border-t border-linea pt-4">
      {paso > 0 && (
        <button
          type="button"
          onClick={() => setPaso((p) => p - 1)}
          className="h-11 rounded-full border-2 border-lila bg-white px-4 font-sans text-sm font-bold text-lila"
        >
          Atrás
        </button>
      )}
      <button type="submit" className="h-11 rounded-full bg-coral px-5 font-sans text-sm font-bold text-white">
        Continuar
      </button>
    </div>
  )

  if (resultado) {
    return (
      <PaginaAdmin titulo="Alta de usuario">
        <Tarjeta className="flex max-w-3xl flex-col gap-4 px-6 py-6">
          <Aviso>
            {resultado.tipo === 'profe'
              ? `Profe dada de alta con el código ${resultado.codigo}.`
              : 'Persona del equipo dada de alta.'}
          </Aviso>
          <BloqueCredenciales mensaje={resultado.credenciales.mensaje} />
          <div className="flex gap-3">
            {resultado.tipo === 'profe' && (
              <Link
                to={`/admin/profes/${resultado.id}`}
                className="inline-flex h-11 items-center rounded-full bg-coral px-5 text-sm font-bold text-white no-underline"
              >
                Ver su ficha
              </Link>
            )}
            <button
              type="button"
              onClick={reiniciar}
              className="h-11 rounded-full border-2 border-lila bg-white px-4 font-sans text-sm font-bold text-lila"
            >
              Dar de alta a otra persona
            </button>
          </div>
        </Tarjeta>
      </PaginaAdmin>
    )
  }

  return (
    <PaginaAdmin titulo="Alta de usuario" subtitulo={<Indicador actual={paso} />}>
      <Tarjeta className="flex max-w-3xl flex-col gap-5 px-6 py-6">
        {paso === 0 && (
          <form onSubmit={siguiente} className="flex flex-col gap-4">
            <Titulo2>¿A quién das de alta?</Titulo2>
            <div role="radiogroup" aria-label="Tipo de usuario" className="grid grid-cols-2 gap-3">
              <OpcionTipo
                activo={tipo === 'profe'}
                onClick={() => setTipo('profe')}
                titulo="Profe"
                texto="Una alumna nueva, después de la llamada. Se le asigna su ruta y el punto de partida."
              />
              <OpcionTipo
                activo={tipo === 'equipo'}
                onClick={() => setTipo('equipo')}
                titulo="Equipo"
                texto={usuario.rol === 'admin' ? 'Alguien del equipo que usará este panel.' : 'Solo un admin puede dar de alta al equipo.'}
                disabled={usuario.rol !== 'admin'}
              />
            </div>
            {botonesNav}
          </form>
        )}

        {paso === 1 && (
          <form onSubmit={siguiente} className="flex flex-col gap-4">
            <Titulo2>{tipo === 'profe' ? 'Datos de la profe' : 'Datos de la persona del equipo'}</Titulo2>
            {tipo === 'profe' && (
              <Campo etiqueta="Nombre y apellidos">
                <input className={claseCampo} value={nombre} onChange={(e) => setNombre(e.target.value)} required autoFocus />
              </Campo>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Campo etiqueta="Email">
                <input type="email" className={claseCampo} value={email} onChange={(e) => setEmail(e.target.value)} required />
              </Campo>
              {tipo === 'profe' && (
                <Campo etiqueta="Teléfono (opcional)">
                  <input type="tel" className={claseCampo} value={telefono} onChange={(e) => setTelefono(e.target.value)} />
                </Campo>
              )}
            </div>
            {tipo === 'profe' && (
              <p className="m-0 text-xs text-suave">
                Estos datos solo se guardan en la tabla de datos personales y solo se ven en este panel.
              </p>
            )}
            {botonesNav}
          </form>
        )}

        {paso === 2 && (
          <form onSubmit={siguiente} className="flex flex-col gap-4">
            <Titulo2>Configuración</Titulo2>
            {tipo === 'equipo' ? (
              <Campo etiqueta="Rol">
                <select className={claseCampo} value={rol} onChange={(e) => setRol(e.target.value as 'admin' | 'equipo')}>
                  <option value="equipo">Equipo</option>
                  <option value="admin">Admin (puede dar de alta al equipo)</option>
                </select>
              </Campo>
            ) : (
              <>
                {rutas.cargando && <Cargando texto="Cargando programas…" />}
                {rutas.error && <CajaError mensaje={rutas.error} reintentar={rutas.recargar} />}
                <div className="grid grid-cols-2 gap-4">
                  <Campo etiqueta="Programa">
                    <select
                      className={claseCampo}
                      value={programaId ?? ''}
                      onChange={(e) => elegirPrograma(e.target.value ? Number(e.target.value) : null)}
                      required
                    >
                      <option value="">Elige un programa</option>
                      {programas.map(([id, n]) => (
                        <option key={id} value={id}>
                          {textoPrograma(n)}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo etiqueta="Ruta">
                    <select
                      className={claseCampo}
                      value={rutaId ?? ''}
                      onChange={(e) => setRutaId(e.target.value ? Number(e.target.value) : null)}
                      disabled={!programaId}
                      required
                    >
                      <option value="">{programaId ? 'Elige una ruta' : 'Elige antes un programa'}</option>
                      {rutasDelPrograma.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nombre} ({r.pais})
                        </option>
                      ))}
                    </select>
                  </Campo>
                </div>

                {pasosRuta.length > 0 && (
                  <fieldset className="m-0 flex flex-col gap-2 rounded-2xl border border-borde p-4">
                    <legend className="px-1 text-sm font-semibold text-tinta">Punto de partida según la llamada</legend>
                    <p className="m-0 text-xs text-suave">
                      Marca los pasos que ya tiene hechos. Empezará en el primero sin marcar
                      {primerNoHecho ? `: «${primerNoHecho.orden}. ${primerNoHecho.nombre}».` : '.'}
                    </p>
                    {pasosRuta.map((p) => (
                      <label key={p.id} className="flex items-center gap-3 text-sm text-tinta">
                        <input
                          type="checkbox"
                          className="size-4 accent-coral"
                          checked={hechos.includes(p.id)}
                          onChange={(e) =>
                            setHechos((h) => (e.target.checked ? [...h, p.id] : h.filter((x) => x !== p.id)))
                          }
                        />
                        {p.orden}. {p.nombre}
                      </label>
                    ))}
                  </fieldset>
                )}
                <EditorClaveValor filas={formulario} onChange={setFormulario} />
                <Campo etiqueta="Notas de la llamada (opcional)">
                  <textarea className={`${claseCampo} h-24 py-2`} value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={4000} />
                </Campo>
              </>
            )}
            {error && <Aviso tono="error">{error}</Aviso>}
            {botonesNav}
          </form>
        )}

        {paso === 3 && (
          <div className="flex flex-col gap-4">
            <Titulo2>Resumen</Titulo2>
            <dl className="m-0">
              <Fila etiqueta="Tipo">{tipo === 'profe' ? 'Profe' : 'Equipo'}</Fila>
              {tipo === 'profe' && <Fila etiqueta="Nombre">{nombre}</Fila>}
              <Fila etiqueta="Email">{email}</Fila>
              {tipo === 'profe' ? (
                <>
                  {telefono && <Fila etiqueta="Teléfono">{telefono}</Fila>}
                  <Fila etiqueta="Ruta">{ruta ? `${textoPrograma(ruta.programa)} · ${ruta.nombre} (${ruta.pais})` : '—'}</Fila>
                  <Fila etiqueta="Pasos ya hechos">
                    {hechos.length
                      ? pasosRuta.filter((p) => hechos.includes(p.id)).map((p) => `${p.orden}. ${p.nombre}`).join(', ')
                      : 'Ninguno'}
                  </Fila>
                  <Fila etiqueta="Empieza en">{primerNoHecho ? `${primerNoHecho.orden}. ${primerNoHecho.nombre}` : 'Camino completado'}</Fila>
                  <Fila etiqueta="Formulario inicial">
                    {formulario.filter(([k]) => k.trim()).length
                      ? formulario.filter(([k]) => k.trim()).map(([k, v]) => `${k}: ${v}`).join(' · ')
                      : 'Sin respuestas'}
                  </Fila>
                  {notas && <Fila etiqueta="Notas de la llamada">{notas}</Fila>}
                </>
              ) : (
                <Fila etiqueta="Rol">{rol}</Fila>
              )}
            </dl>
            <BloqueCredenciales />
            {error && <Aviso tono="error">{error}</Aviso>}
            <div className="flex items-center gap-3 border-t border-linea pt-4">
              <button
                type="button"
                onClick={() => setPaso(2)}
                className="h-11 rounded-full border-2 border-lila bg-white px-4 font-sans text-sm font-bold text-lila"
              >
                Atrás
              </button>
              <button
                type="button"
                onClick={guardar}
                disabled={enviando}
                className="h-11 rounded-full bg-coral px-5 font-sans text-sm font-bold text-white disabled:opacity-60"
              >
                {enviando ? 'Dando de alta…' : 'Dar de alta'}
              </button>
            </div>
          </div>
        )}
      </Tarjeta>
    </PaginaAdmin>
  )
}
