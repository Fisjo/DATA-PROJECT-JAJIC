import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { Aviso, CajaError, Campo, Cargando, PaginaAdmin, Vacio } from '../comunes'
import { claseCampo, textoPrograma, usePeticion } from '../utilidades'

/** /admin/cursos: programas y rutas (una ruta por programa y país). */
export function Cursos() {
  const rutas = usePeticion(() => adminApi.rutas(), [])
  const programas = usePeticion(() => adminApi.programas(), [])
  const [programaId, setProgramaId] = useState('')
  const [pais, setPais] = useState('IE')
  const [nombre, setNombre] = useState('')
  const [nuevoPrograma, setNuevoPrograma] = useState('')
  const [aviso, setAviso] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)

  const crearRuta = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const r = await adminApi.crearRuta({ programa_id: Number(programaId), pais, nombre: nombre.trim() })
      setAviso({ texto: `Ruta «${r.nombre}» creada. Ya puedes añadirle pasos.`, tono: 'ok' })
      setNombre('')
      rutas.recargar()
    } catch (err) {
      setAviso({ texto: (err as Error).message, tono: 'error' })
    }
  }

  const crearPrograma = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const p = await adminApi.crearPrograma(nuevoPrograma.trim())
      setAviso({ texto: `Programa «${textoPrograma(p.nombre)}» creado.`, tono: 'ok' })
      setNuevoPrograma('')
      setProgramaId(String(p.id))
      programas.recargar()
    } catch (err) {
      setAviso({ texto: (err as Error).message, tono: 'error' })
    }
  }

  return (
    <PaginaAdmin titulo="Cursos" subtitulo="Rutas, pasos y recursos de cada programa. Los cambios se ven en la app sin tocar código.">
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          {rutas.cargando && !rutas.datos && <Cargando />}
          {rutas.error && <CajaError mensaje={rutas.error} reintentar={rutas.recargar} />}
          {rutas.datos?.length === 0 && <Vacio>Todavía no hay rutas.</Vacio>}
          {programas.datos?.map((p) => {
            const suyas = (rutas.datos ?? []).filter((r) => r.programa_id === p.id)
            return (
              <Tarjeta key={p.id} className="px-5 py-4">
                <Titulo2>{textoPrograma(p.nombre)}</Titulo2>
                {suyas.length === 0 ? (
                  <p className="m-0 mt-2 text-sm text-suave">Sin rutas todavía.</p>
                ) : (
                  <ul className="m-0 mt-2 list-none p-0">
                    {suyas.map((r) => (
                      <li key={r.id} className="border-t border-linea first:border-0">
                        <Link
                          to={`/admin/cursos/${r.id}`}
                          className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 no-underline hover:bg-crema focus-visible:ring-2 focus-visible:ring-coral focus-visible:outline-none"
                        >
                          <span className="flex flex-col">
                            <span className="font-bold text-tinta">
                              {r.nombre} <span className="font-semibold text-suave">· {r.pais}</span>
                            </span>
                            <span className="text-xs text-suave">
                              {r.total_pasos} pasos · {r.profes} profes
                            </span>
                          </span>
                          <span className="flex items-center gap-3">
                            {!r.activa && <span className="rounded-lg bg-fondo-gris px-2 py-0.5 text-xs font-bold text-suave">Inactiva</span>}
                            <span className="text-sm font-bold text-lila">Editar →</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Tarjeta>
            )
          })}
        </div>

        <aside className="flex flex-col gap-4">
          <Tarjeta className="px-5 py-5">
            <form onSubmit={crearRuta} className="flex flex-col gap-3">
              <Titulo2>Nueva ruta</Titulo2>
              <p className="m-0 text-xs text-suave">Por ejemplo, la de otro país para un programa que ya existe.</p>
              <Campo etiqueta="Programa">
                <select className={claseCampo} value={programaId} onChange={(e) => setProgramaId(e.target.value)} required>
                  <option value="">Elige un programa</option>
                  {programas.datos?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {textoPrograma(p.nombre)}
                    </option>
                  ))}
                </select>
              </Campo>
              <div className="grid grid-cols-[90px_1fr] gap-3">
                <Campo etiqueta="País" ayuda="Código ISO">
                  <input
                    className={`${claseCampo} uppercase`}
                    value={pais}
                    onChange={(e) => setPais(e.target.value.toUpperCase().slice(0, 2))}
                    pattern="[A-Za-z]{2}"
                    required
                  />
                </Campo>
                <Campo etiqueta="Nombre">
                  <input className={claseCampo} value={nombre} onChange={(e) => setNombre(e.target.value)} required />
                </Campo>
              </div>
              <button type="submit" className="h-11 self-start rounded-full bg-coral px-5 font-sans text-sm font-bold text-white">
                Crear ruta
              </button>
            </form>
          </Tarjeta>
          <Tarjeta className="px-5 py-5">
            <form onSubmit={crearPrograma} className="flex flex-col gap-3">
              <Titulo2>Nuevo programa</Titulo2>
              <Campo etiqueta="Nombre" ayuda="En minúsculas y sin espacios, p. ej. «universidad».">
                <input className={claseCampo} value={nuevoPrograma} onChange={(e) => setNuevoPrograma(e.target.value)} required />
              </Campo>
              <button
                type="submit"
                className="h-11 self-start rounded-full border-2 border-lila bg-white px-4 font-sans text-sm font-bold text-lila"
              >
                Crear programa
              </button>
            </form>
          </Tarjeta>
        </aside>
      </div>
    </PaginaAdmin>
  )
}
