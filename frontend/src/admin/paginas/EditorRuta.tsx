import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { ConfigPanel, DatosPaso, PasoCurso, Recurso } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { Aviso, BotonTexto, CajaError, Campo, Cargando, PaginaAdmin, Vacio } from '../comunes'
import { claseCampo, textoPrograma, usePeticion } from '../utilidades'

type Avisar = (texto: string, tono?: 'ok' | 'error') => void

/** Vista previa de un vídeo de Vimeo a partir de la URL pegada (misma regla que el backend). */
function embedVimeo(url: string): string | null {
  try {
    const u = new URL(url.trim())
    const host = u.hostname.toLowerCase()
    if (!['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host) || !/^https?:$/.test(u.protocol)) return null
    const m =
      host === 'player.vimeo.com'
        ? u.pathname.match(/^\/video\/(\d+)\/?$/)
        : u.pathname.match(/^\/(?:channels\/[\w-]+\/|groups\/[\w-]+\/videos\/|showcase\/\d+\/video\/)?(\d+)(?:\/([0-9a-f]+))?\/?$/)
    if (!m) return null
    const hash = host === 'player.vimeo.com' ? u.searchParams.get('h') : m[2]
    return `https://player.vimeo.com/video/${m[1]}${hash ? `?h=${hash}` : ''}`
  } catch {
    return null
  }
}

function FormPaso({
  inicial,
  onGuardar,
  onCancelar,
  textoBoton,
}: {
  inicial: DatosPaso
  onGuardar: (d: DatosPaso) => Promise<void>
  onCancelar?: () => void
  textoBoton: string
}) {
  const [d, setD] = useState(inicial)
  const [guardando, setGuardando] = useState(false)
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    try {
      await onGuardar({
        ...d,
        nombre: d.nombre.trim(),
        descripcion: d.descripcion?.trim() || null,
        hito_codigo: d.hito_codigo?.trim() || null,
      })
    } finally {
      setGuardando(false)
    }
  }
  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_140px] gap-3">
        <Campo etiqueta="Nombre del paso">
          <input className={claseCampo} value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} required maxLength={200} />
        </Campo>
        <Campo etiqueta="Días esperados">
          <input
            type="number"
            min={0}
            max={3650}
            className={claseCampo}
            value={d.dias_esperados ?? ''}
            onChange={(e) => setD({ ...d, dias_esperados: e.target.value === '' ? null : Number(e.target.value) })}
          />
        </Campo>
      </div>
      <Campo etiqueta="Descripción">
        <textarea
          className={`${claseCampo} h-20 py-2`}
          value={d.descripcion ?? ''}
          onChange={(e) => setD({ ...d, descripcion: e.target.value })}
          maxLength={4000}
        />
      </Campo>
      <div className="grid grid-cols-2 items-end gap-3">
        <Campo etiqueta="Hito del histórico (opcional)" ayuda="Para comparar con el histórico de la empresa, p. ej. primera_oferta.">
          <input className={claseCampo} value={d.hito_codigo ?? ''} onChange={(e) => setD({ ...d, hito_codigo: e.target.value })} maxLength={60} />
        </Campo>
        <label className="flex h-10 items-center gap-2 text-sm font-semibold text-tinta">
          <input
            type="checkbox"
            className="size-4 accent-coral"
            checked={d.requiere_documento}
            onChange={(e) => setD({ ...d, requiere_documento: e.target.checked })}
          />
          Pide un documento a la profe
        </label>
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={guardando} className="h-10 rounded-full bg-coral px-4 font-sans text-sm font-bold text-white disabled:opacity-60">
          {guardando ? 'Guardando…' : textoBoton}
        </button>
        {onCancelar && (
          <button type="button" onClick={onCancelar} className="h-10 rounded-full px-4 font-sans text-sm font-bold text-lila">
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}

const ETIQUETA_RECURSO = { video: 'Vídeo', enlace: 'Enlace', material: 'Material' }

function ListaRecursos({ recursos, onCambio, avisar }: { recursos: Recurso[]; onCambio: () => void; avisar: Avisar }) {
  const abrir = async (r: Recurso) => {
    if (!r.es_fichero) {
      window.open(r.url ?? '', '_blank', 'noopener')
      return
    }
    const ventana = window.open('', '_blank')
    try {
      const { url } = await adminApi.urlRecurso(r.id)
      if (ventana) ventana.location.href = url
    } catch (e) {
      ventana?.close()
      avisar((e as Error).message, 'error')
    }
  }
  const borrar = async (r: Recurso) => {
    if (!window.confirm(`¿Quitar el recurso «${r.titulo}»?`)) return
    try {
      await adminApi.borrarRecurso(r.id)
      onCambio()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }
  if (!recursos.length) return <p className="m-0 text-xs text-suave">Este paso no tiene recursos.</p>
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {recursos.map((r) => (
        <li key={r.id} className="flex items-center gap-3 rounded-xl bg-crema px-3 py-2">
          {r.embed ? (
            <iframe
              src={r.embed}
              title={`Vista previa: ${r.titulo}`}
              className="h-[68px] w-[120px] flex-none rounded-lg border-0 bg-fondo-gris"
              allow="fullscreen; picture-in-picture"
              loading="lazy"
            />
          ) : (
            <span className="flex h-[38px] w-[68px] flex-none items-center justify-center rounded-lg bg-white text-xs font-bold text-suave">
              {r.es_fichero ? 'Fichero' : ETIQUETA_RECURSO[r.tipo]}
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-bold text-tinta">{r.titulo}</span>
            <span className="truncate text-xs text-suave">
              {ETIQUETA_RECURSO[r.tipo]} · {r.es_fichero ? 'subido al almacenamiento privado' : r.url}
            </span>
          </span>
          <BotonTexto onClick={() => abrir(r)} etiqueta={`Abrir ${r.titulo}`}>
            Abrir
          </BotonTexto>
          <BotonTexto onClick={() => borrar(r)} peligro etiqueta={`Quitar ${r.titulo}`}>
            Quitar
          </BotonTexto>
        </li>
      ))}
    </ul>
  )
}

function NuevoRecurso({ paso, config, onCambio, avisar }: { paso: PasoCurso; config: ConfigPanel | null; onCambio: () => void; avisar: Avisar }) {
  const [tipo, setTipo] = useState<'video' | 'enlace' | 'material'>('video')
  const [titulo, setTitulo] = useState('')
  const [url, setUrl] = useState('')
  const [fichero, setFichero] = useState<File | null>(null)
  const [subirVideo, setSubirVideo] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const embed = tipo === 'video' && !subirVideo ? embedVimeo(url) : null
  const maxMb = config?.max_fichero_mb ?? 10

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    try {
      if (tipo === 'material') {
        if (!fichero) throw new Error('Elige un fichero.')
        if (fichero.size > maxMb * 1024 * 1024) throw new Error(`El fichero supera el tamaño máximo de ${maxMb} MB.`)
        await adminApi.subirMaterial(paso.id, titulo.trim(), fichero)
      } else if (tipo === 'video' && subirVideo) {
        if (!fichero) throw new Error('Elige un vídeo.')
        await adminApi.subirVimeo(paso.id, titulo.trim(), fichero)
      } else {
        if (tipo === 'video' && !embed) throw new Error('La URL tiene que ser de un vídeo de vimeo.com o player.vimeo.com.')
        await adminApi.crearRecurso(paso.id, { tipo, titulo: titulo.trim(), url: url.trim() })
      }
      setTitulo('')
      setUrl('')
      setFichero(null)
      avisar('Recurso añadido.')
      onCambio()
    } catch (err) {
      avisar((err as Error).message, 'error')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3 rounded-2xl border border-dashed border-borde p-3">
      <div className="grid grid-cols-[140px_1fr] gap-3">
        <Campo etiqueta="Tipo">
          <select
            className={claseCampo}
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value as typeof tipo)
              setFichero(null)
              setSubirVideo(false)
            }}
          >
            <option value="video">Vídeo</option>
            <option value="enlace">Enlace</option>
            <option value="material">Material</option>
          </select>
        </Campo>
        <Campo etiqueta="Título">
          <input className={claseCampo} value={titulo} onChange={(e) => setTitulo(e.target.value)} required maxLength={200} />
        </Campo>
      </div>

      {tipo === 'video' && (
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name={`modo-${paso.id}`} className="accent-coral" checked={!subirVideo} onChange={() => setSubirVideo(false)} />
            Pegar la URL de Vimeo
          </label>
          <label className={`flex items-center gap-2 ${config?.vimeo_subida ? '' : 'text-suave'}`}>
            <input
              type="radio"
              name={`modo-${paso.id}`}
              className="accent-coral"
              checked={subirVideo}
              onChange={() => setSubirVideo(true)}
              disabled={!config?.vimeo_subida}
            />
            Subir el vídeo a Vimeo
          </label>
          {!config?.vimeo_subida && (
            <span className="w-full text-xs text-suave">
              La subida directa está desactivada: falta configurar el token de Vimeo en el servidor. Sube el vídeo en Vimeo y pega
              aquí su URL.
            </span>
          )}
        </div>
      )}

      {(tipo === 'enlace' || (tipo === 'video' && !subirVideo)) && (
        <Campo etiqueta={tipo === 'video' ? 'URL del vídeo' : 'URL'}>
          <input
            type="url"
            className={claseCampo}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={tipo === 'video' ? 'https://vimeo.com/123456789' : 'https://'}
            required
          />
        </Campo>
      )}
      {tipo === 'video' && !subirVideo && url && !embed && (
        <p className="m-0 text-xs font-semibold text-coral-oscuro">No es una URL de vídeo de Vimeo válida.</p>
      )}
      {embed && (
        <iframe
          src={embed}
          title="Vista previa del vídeo"
          className="aspect-video w-full max-w-md rounded-xl border-0 bg-fondo-gris"
          allow="fullscreen; picture-in-picture"
        />
      )}

      {(tipo === 'material' || (tipo === 'video' && subirVideo)) && (
        <Campo
          etiqueta={tipo === 'material' ? 'Fichero' : 'Vídeo'}
          ayuda={tipo === 'material' ? `PDF, imagen (PNG, JPG, WEBP) o DOCX. Máximo ${maxMb} MB.` : 'MP4, MOV o WEBM.'}
        >
          <input
            type="file"
            accept={tipo === 'material' ? '.pdf,.png,.jpg,.jpeg,.webp,.docx' : 'video/mp4,video/quicktime,video/webm'}
            onChange={(e) => setFichero(e.target.files?.[0] ?? null)}
            className="text-sm"
            required
          />
        </Campo>
      )}
      <button type="submit" disabled={enviando} className="h-10 self-start rounded-full bg-coral px-4 font-sans text-sm font-bold text-white disabled:opacity-60">
        {enviando ? 'Añadiendo…' : 'Añadir recurso'}
      </button>
    </form>
  )
}

function TarjetaPaso({
  paso,
  indice,
  totalActivos,
  config,
  onMover,
  onCambio,
  avisar,
}: {
  paso: PasoCurso
  indice: number
  totalActivos: number
  config: ConfigPanel | null
  onMover: (desde: number, hasta: number) => void
  onCambio: () => void
  avisar: Avisar
}) {
  const [editando, setEditando] = useState(false)
  const [abierto, setAbierto] = useState(false)

  const guardar = async (d: DatosPaso) => {
    try {
      await adminApi.editarPaso(paso.id, d)
      setEditando(false)
      avisar('Paso guardado.')
      onCambio()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }
  const archivar = async (activo: boolean) => {
    const pregunta = activo
      ? `¿Recuperar «${paso.nombre}»? Volverá al final de la ruta.`
      : `¿Archivar «${paso.nombre}»? Deja de verse en la ruta, pero se conserva el progreso de las profes.`
    if (!window.confirm(pregunta)) return
    try {
      await adminApi.editarPaso(paso.id, { activo })
      avisar(activo ? 'Paso recuperado.' : 'Paso archivado.')
      onCambio()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }
  const borrar = async () => {
    if (!window.confirm(`¿Borrar «${paso.nombre}» y sus recursos? No se puede deshacer.`)) return
    try {
      await adminApi.borrarPaso(paso.id)
      avisar('Paso borrado.')
      onCambio()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }

  return (
    <li className={`rounded-[20px] border border-borde bg-white ${paso.activo ? '' : 'opacity-70'}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        {paso.activo ? (
          <span className="flex flex-col">
            <button
              type="button"
              aria-label={`Subir «${paso.nombre}»`}
              disabled={indice === 0}
              onClick={() => onMover(indice, indice - 1)}
              className="rounded-md px-1.5 text-lg leading-none text-lila hover:bg-fondo-gris disabled:opacity-25"
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`Bajar «${paso.nombre}»`}
              disabled={indice === totalActivos - 1}
              onClick={() => onMover(indice, indice + 1)}
              className="rounded-md px-1.5 text-lg leading-none text-lila hover:bg-fondo-gris disabled:opacity-25"
            >
              ↓
            </button>
          </span>
        ) : (
          <span className="w-[30px]" />
        )}
        <span className="flex size-8 flex-none items-center justify-center rounded-lg bg-sobre font-titulo text-sm text-tinta">
          {paso.activo ? paso.orden : '–'}
        </span>
        <button
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          className="flex min-w-0 flex-1 flex-col text-left font-sans"
        >
          <span className="font-bold text-tinta">
            {paso.nombre}
            {!paso.activo && <span className="ml-2 rounded-lg bg-fondo-gris px-2 py-0.5 text-xs text-suave">Archivado</span>}
          </span>
          <span className="text-xs text-suave">
            {paso.dias_esperados !== null ? `${paso.dias_esperados} días esperados` : 'Sin días esperados'}
            {paso.requiere_documento && ' · pide documento'}
            {paso.hito_codigo && ` · hito ${paso.hito_codigo}`}
            {` · ${paso.recursos.length} recursos · ${paso.con_progreso} profes con progreso`}
          </span>
        </button>
        <span className="flex flex-none items-center">
          {paso.activo && (
            <BotonTexto onClick={() => (setEditando(true), setAbierto(true))} etiqueta={`Editar «${paso.nombre}»`}>
              Editar
            </BotonTexto>
          )}
          {paso.activo ? (
            <BotonTexto onClick={() => archivar(false)} etiqueta={`Archivar «${paso.nombre}»`}>
              Archivar
            </BotonTexto>
          ) : (
            <BotonTexto onClick={() => archivar(true)} etiqueta={`Recuperar «${paso.nombre}»`}>
              Recuperar
            </BotonTexto>
          )}
          {paso.con_progreso === 0 && (
            <BotonTexto onClick={borrar} peligro etiqueta={`Borrar «${paso.nombre}»`}>
              Borrar
            </BotonTexto>
          )}
        </span>
      </div>
      {abierto && (
        <div className="flex flex-col gap-4 border-t border-linea px-4 py-4">
          {editando ? (
            <FormPaso inicial={paso} onGuardar={guardar} onCancelar={() => setEditando(false)} textoBoton="Guardar paso" />
          ) : (
            paso.descripcion && <p className="m-0 text-sm text-texto">{paso.descripcion}</p>
          )}
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-sm font-bold text-tinta">Recursos</h3>
            <ListaRecursos recursos={paso.recursos} onCambio={onCambio} avisar={avisar} />
          </div>
          {paso.activo && <NuevoRecurso paso={paso} config={config} onCambio={onCambio} avisar={avisar} />}
        </div>
      )}
    </li>
  )
}

/** /admin/cursos/:rutaId: pasos de una ruta (ordenables) y sus recursos. */
export function EditorRuta() {
  const rutaId = Number(useParams().rutaId)
  const ruta = usePeticion(() => adminApi.ruta(rutaId), [rutaId])
  const pasos = usePeticion(() => adminApi.pasos(rutaId), [rutaId])
  const config = usePeticion(() => adminApi.config(), [])
  const [aviso, setAviso] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)
  const [creando, setCreando] = useState(false)
  const avisar: Avisar = (texto, tono = 'ok') => setAviso({ texto, tono })

  const activos = (pasos.datos ?? []).filter((p) => p.activo)
  const archivados = (pasos.datos ?? []).filter((p) => !p.activo)

  const mover = async (desde: number, hasta: number) => {
    const ids = activos.map((p) => p.id)
    const [movido] = ids.splice(desde, 1)
    ids.splice(hasta, 0, movido)
    try {
      pasos.setDatos(await adminApi.reordenar(rutaId, ids))
      setAviso({ texto: 'Orden guardado.', tono: 'ok' })
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }

  const crear = async (d: DatosPaso) => {
    try {
      await adminApi.crearPaso(rutaId, d)
      setCreando(false)
      avisar('Paso creado al final de la ruta.')
      pasos.recargar()
      ruta.recargar()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }

  const cambiarActiva = async () => {
    if (!ruta.datos) return
    try {
      await adminApi.editarRuta(rutaId, { activa: !ruta.datos.activa })
      ruta.recargar()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }

  const recargar = () => {
    pasos.recargar()
    ruta.recargar()
  }

  return (
    <PaginaAdmin
      titulo={ruta.datos ? `${ruta.datos.nombre} · ${ruta.datos.pais}` : 'Ruta'}
      subtitulo={
        ruta.datos &&
        `${textoPrograma(ruta.datos.programa)} · ${ruta.datos.total_pasos} pasos activos · ${ruta.datos.profes} profes en esta ruta`
      }
      acciones={
        <>
          {ruta.datos && (
            <button
              type="button"
              onClick={cambiarActiva}
              className="inline-flex h-10 items-center rounded-full bg-white/20 px-4 font-sans text-sm font-bold text-white"
            >
              {ruta.datos.activa ? 'Desactivar ruta' : 'Activar ruta'}
            </button>
          )}
          <Link to="/admin/cursos" className="text-sm font-bold text-white">
            ← Volver a cursos
          </Link>
        </>
      }
    >
      {ruta.datos && !ruta.datos.activa && (
        <Aviso tono="error">Ruta inactiva: no se puede asignar a profes nuevas.</Aviso>
      )}
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      {(ruta.error || pasos.error) && <CajaError mensaje={(ruta.error || pasos.error)!} reintentar={recargar} />}
      {pasos.cargando && !pasos.datos && <Cargando />}

      {pasos.datos && (
        <>
          <div className="flex items-center justify-between">
            <Titulo2>Pasos</Titulo2>
            {!creando && (
              <button type="button" onClick={() => setCreando(true)} className="h-10 rounded-full bg-coral px-4 font-sans text-sm font-bold text-white">
                Nuevo paso
              </button>
            )}
          </div>
          {creando && (
            <Tarjeta className="px-5 py-5">
              <FormPaso
                inicial={{ nombre: '', descripcion: null, dias_esperados: null, requiere_documento: false, hito_codigo: null }}
                onGuardar={crear}
                onCancelar={() => setCreando(false)}
                textoBoton="Crear paso"
              />
            </Tarjeta>
          )}
          {activos.length === 0 && !creando && <Vacio>Esta ruta no tiene pasos. Crea el primero.</Vacio>}
          <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Pasos de la ruta">
            {activos.map((p, i) => (
              <TarjetaPaso
                key={p.id}
                paso={p}
                indice={i}
                totalActivos={activos.length}
                config={config.datos}
                onMover={mover}
                onCambio={recargar}
                avisar={avisar}
              />
            ))}
          </ol>
          {archivados.length > 0 && (
            <>
              <h2 className="m-0 mt-4 text-sm font-bold text-suave">Pasos archivados</h2>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {archivados.map((p, i) => (
                  <TarjetaPaso
                    key={p.id}
                    paso={p}
                    indice={i}
                    totalActivos={archivados.length}
                    config={config.datos}
                    onMover={() => undefined}
                    onCambio={recargar}
                    avisar={avisar}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </PaginaAdmin>
  )
}
