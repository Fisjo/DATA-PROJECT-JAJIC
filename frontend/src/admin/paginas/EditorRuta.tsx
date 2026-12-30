import { useState, type FormEvent } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { ConfigPanel, DatosPaso, PasoCurso, Recurso } from '../../api/tiposAdmin'
import { Tarjeta, Titulo2 } from '../../componentes/Basicos'
import { IconoMas } from '../../componentes/Iconos'
import { ListaOrdenable } from '../componentes/ListaOrdenable'
import { VistaMovil } from '../componentes/VistaMovil'
import { Aviso, BotonTexto, CajaError, Campo, Cargando, PaginaAdmin, Vacio } from '../comunes'
import { duracionTexto, totalDias } from '../curso'
import { claseBoton, claseBotonCabecera, claseCampo, nombrePais, textoPrograma, usePeticion } from '../utilidades'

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

function FormPaso({ inicial, onGuardar, textoBoton }: { inicial: DatosPaso; onGuardar: (d: DatosPaso) => Promise<void>; textoBoton: string }) {
  const [d, setD] = useState<DatosPaso>({
    nombre: inicial.nombre,
    descripcion: inicial.descripcion,
    dias_esperados: inicial.dias_esperados,
    requiere_documento: inicial.requiere_documento,
    hito_codigo: inicial.hito_codigo,
  })
  const [guardando, setGuardando] = useState(false)
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    await onGuardar({
      ...d,
      nombre: d.nombre.trim(),
      descripcion: d.descripcion?.trim() || null,
      hito_codigo: d.hito_codigo?.trim() || null,
    })
    setGuardando(false)
  }
  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <div className="grid grid-cols-[1fr_130px] gap-4">
        <Campo etiqueta="Nombre de la etapa">
          <input className={claseCampo} value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} required maxLength={200} />
        </Campo>
        <Campo etiqueta="Días que suele durar">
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
      <Campo etiqueta="Explícaselo a la profe">
        <textarea
          className={`${claseCampo} h-24 py-2`}
          value={d.descripcion ?? ''}
          onChange={(e) => setD({ ...d, descripcion: e.target.value })}
          maxLength={4000}
        />
      </Campo>
      <label className="flex items-center gap-2.5 text-sm font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-coral"
          checked={d.requiere_documento}
          onChange={(e) => setD({ ...d, requiere_documento: e.target.checked })}
        />
        Tiene que subir un documento
      </label>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-suave">Opciones avanzadas</summary>
        <Campo
          etiqueta="Hito del histórico"
          ayuda="Sirve para comparar con el histórico de la empresa, p. ej. primera_oferta. Si dudas, déjalo como está."
          className="mt-3 max-w-sm"
        >
          <input className={claseCampo} value={d.hito_codigo ?? ''} onChange={(e) => setD({ ...d, hito_codigo: e.target.value })} maxLength={60} />
        </Campo>
      </details>
      <button type="submit" disabled={guardando} className={`self-start ${claseBoton}`}>
        {guardando ? 'Guardando…' : textoBoton}
      </button>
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
  if (!recursos.length) return <p className="m-0 text-xs text-suave">Todavía no hay nada. Añade un vídeo, un enlace o un PDF.</p>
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

/** Etapa elegida: sus datos, sus vídeos y materiales, y archivar o borrar. */
function DetallePaso({ paso, config, onCambio, avisar }: { paso: PasoCurso; config: ConfigPanel | null; onCambio: () => void; avisar: Avisar }) {
  const [anadiendo, setAnadiendo] = useState(false)

  const hacer = async (accion: () => Promise<unknown>, mensaje: string) => {
    try {
      await accion()
      avisar(mensaje)
      onCambio()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }
  const archivar = (activo: boolean) => {
    const pregunta = activo
      ? `¿Recuperar «${paso.nombre}»? Volverá al final del curso.`
      : `¿Archivar «${paso.nombre}»? Deja de verse en el curso, pero se conserva el progreso de las profes.`
    if (window.confirm(pregunta))
      void hacer(() => adminApi.editarPaso(paso.id, { activo }), activo ? 'Etapa recuperada.' : 'Etapa archivada.')
  }
  const borrar = () => {
    if (window.confirm(`¿Borrar «${paso.nombre}» y sus recursos? No se puede deshacer.`))
      void hacer(() => adminApi.borrarPaso(paso.id), 'Etapa borrada.')
  }

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <Tarjeta className="px-6 py-5">
        {paso.activo ? (
          <FormPaso
            inicial={paso}
            onGuardar={(d) => hacer(() => adminApi.editarPaso(paso.id, d), 'Etapa guardada.')}
            textoBoton="Guardar cambios"
          />
        ) : (
          <>
            <Titulo2>{paso.nombre}</Titulo2>
            <p className="m-0 mt-1 text-sm text-suave">Etapa archivada: las profes nuevas no la ven.</p>
          </>
        )}
      </Tarjeta>
      <Tarjeta className="flex flex-col gap-3 px-6 py-5">
        <div className="flex items-center justify-between">
          <Titulo2>Vídeos y materiales</Titulo2>
          {paso.activo && !anadiendo && (
            <button type="button" onClick={() => setAnadiendo(true)} className="inline-flex items-center gap-1.5 text-sm font-bold text-coral">
              <IconoMas size={14} /> Añadir
            </button>
          )}
        </div>
        <ListaRecursos recursos={paso.recursos} onCambio={onCambio} avisar={avisar} />
        {anadiendo && (
          <NuevoRecurso
            paso={paso}
            config={config}
            onCambio={() => {
              setAnadiendo(false)
              onCambio()
            }}
            avisar={avisar}
          />
        )}
      </Tarjeta>
      <div className="flex items-center gap-2 px-2 text-sm text-suave">
        <span className="flex-1">
          {paso.con_progreso === 0 ? 'Ninguna profe ha pasado por esta etapa.' : `${paso.con_progreso} profes han pasado o están en esta etapa.`}
        </span>
        <BotonTexto onClick={() => archivar(!paso.activo)}>{paso.activo ? 'Archivar' : 'Recuperar'}</BotonTexto>
        {paso.con_progreso === 0 && (
          <BotonTexto onClick={borrar} peligro>
            Borrar
          </BotonTexto>
        )}
      </div>
    </div>
  )
}

function FilaPaso({ paso, activa, onClick }: { paso: PasoCurso; activa: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border bg-white px-2.5 py-2.5 text-left font-sans transition outline-none focus-visible:ring-2 focus-visible:ring-coral ${
        activa ? 'border-coral shadow-alta' : 'border-borde hover:border-tinta'
      }`}
    >
      <span
        className={`flex size-8 flex-none items-center justify-center rounded-full font-titulo text-sm font-bold tabular-nums ${activa ? 'bg-coral text-white' : 'bg-mostaza-claro'}`}
      >
        {paso.activo ? paso.orden : '–'}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-bold">{paso.nombre}</span>
        <span className="truncate text-xs text-suave">
          {[
            paso.dias_esperados !== null && `${paso.dias_esperados} días`,
            `${paso.recursos.length} recursos`,
            paso.requiere_documento && 'documento',
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
    </button>
  )
}

/** /admin/cursos/:rutaId: las etapas a la izquierda y la elegida a la derecha. */
export function EditorRuta() {
  const rutaId = Number(useParams().rutaId)
  const [params] = useSearchParams()
  const ruta = usePeticion(() => adminApi.ruta(rutaId), [rutaId])
  const pasos = usePeticion(() => adminApi.pasos(rutaId), [rutaId])
  const config = usePeticion(() => adminApi.config(), [])
  const [aviso, setAviso] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(
    params.get('creado') ? { texto: 'Curso creado. Ahora añade los vídeos y materiales de cada etapa.', tono: 'ok' } : null,
  )
  const [elegido, setElegido] = useState<number | null>(null)
  const [nuevo, setNuevo] = useState('')
  const [nombre, setNombre] = useState<string | null>(null)
  const avisar: Avisar = (texto, tono = 'ok') => setAviso({ texto, tono })

  const activos = (pasos.datos ?? []).filter((p) => p.activo).map((p) => ({ ...p, clave: p.id }))
  const archivados = (pasos.datos ?? []).filter((p) => !p.activo)
  const actual = pasos.datos?.find((p) => p.id === elegido) ?? activos[0] ?? null

  const recargar = () => {
    pasos.recargar()
    ruta.recargar()
  }
  const hacer = async (accion: () => Promise<void>) => {
    try {
      await accion()
    } catch (e) {
      avisar((e as Error).message, 'error')
    }
  }
  const ordenar = (nuevos: typeof activos) =>
    hacer(async () => {
      pasos.setDatos(await adminApi.reordenar(rutaId, nuevos.map((p) => p.id)))
      avisar('Orden guardado.')
    })
  const crear = (e: FormEvent) => {
    e.preventDefault()
    if (!nuevo.trim()) return
    void hacer(async () => {
      const p = await adminApi.crearPaso(rutaId, {
        nombre: nuevo.trim(),
        descripcion: null,
        dias_esperados: null,
        requiere_documento: false,
        hito_codigo: null,
      })
      setNuevo('')
      setElegido(p.id)
      avisar('Etapa añadida al final. Completa sus datos.')
      recargar()
    })
  }
  const cambiarNombre = (e: FormEvent) => {
    e.preventDefault()
    if (!nombre?.trim()) return
    void hacer(async () => {
      await adminApi.editarRuta(rutaId, { nombre: nombre.trim() })
      setNombre(null)
      ruta.recargar()
    })
  }
  const cambiarActiva = () =>
    hacer(async () => {
      if (!ruta.datos) return
      await adminApi.editarRuta(rutaId, { activa: !ruta.datos.activa })
      ruta.recargar()
    })

  const dias = totalDias(activos.map((p) => p.dias_esperados))

  return (
    <PaginaAdmin
      volver={{ to: '/admin/cursos', texto: 'Cursos' }}
      titulo={
        nombre !== null ? (
          <form onSubmit={cambiarNombre} className="flex items-center gap-2">
            <input aria-label="Nombre del curso" autoFocus className={`${claseCampo} w-80!`} value={nombre} maxLength={200} onChange={(e) => setNombre(e.target.value)} />
            <button type="submit" className={claseBoton}>
              Guardar
            </button>
            <button type="button" onClick={() => setNombre(null)} className="font-sans text-sm font-bold">
              Cancelar
            </button>
          </form>
        ) : (
          (ruta.datos?.nombre ?? 'Curso')
        )
      }
      subtitulo={
        ruta.datos &&
        `${textoPrograma(ruta.datos.programa)} en ${nombrePais(ruta.datos.pais)}. ${activos.length} etapas${dias ? `, ${duracionTexto(dias)}` : ''}. ${ruta.datos.profes} profes.`
      }
      acciones={
        ruta.datos && (
          <>
            {nombre === null && (
              <button type="button" onClick={() => setNombre(ruta.datos!.nombre)} className={claseBotonCabecera}>
                Cambiar nombre
              </button>
            )}
            <button type="button" onClick={cambiarActiva} className={claseBotonCabecera}>
              {ruta.datos.activa ? 'Pausar altas' : 'Reanudar altas'}
            </button>
          </>
        )
      }
    >
      {ruta.datos && !ruta.datos.activa && <Aviso tono="error">Curso pausado: no se puede asignar a profes nuevas.</Aviso>}
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      {(ruta.error || pasos.error) && <CajaError mensaje={(ruta.error || pasos.error)!} reintentar={recargar} />}
      {pasos.cargando && !pasos.datos && <Cargando />}

      {pasos.datos && (
        <div className="relative grid grid-cols-[360px_minmax(0,1fr)] items-start gap-6 2xl:grid-cols-[360px_minmax(0,1fr)_280px]">
          <div className="flex flex-col gap-2">
            <ListaOrdenable elementos={activos} onOrdenar={ordenar}>
              {(p) => <FilaPaso paso={p} activa={actual?.id === p.id} onClick={() => setElegido(p.id)} />}
            </ListaOrdenable>
            <form onSubmit={crear} className="flex gap-2 pl-12">
              <input
                aria-label="Nueva etapa"
                placeholder="Añadir una etapa"
                className={`${claseCampo} h-11! border-dashed`}
                value={nuevo}
                maxLength={200}
                onChange={(e) => setNuevo(e.target.value)}
              />
              <button
                type="submit"
                aria-label="Añadir etapa"
                disabled={!nuevo.trim()}
                className="flex size-11 flex-none items-center justify-center rounded-full bg-mostaza-claro text-tinta hover:bg-mostaza disabled:opacity-50"
              >
                <IconoMas />
              </button>
            </form>
            {archivados.length > 0 && (
              <details className="mt-3 pl-12">
                <summary className="cursor-pointer text-sm font-bold text-suave">Archivadas ({archivados.length})</summary>
                <div className="mt-2 flex flex-col gap-2 opacity-70">
                  {archivados.map((p) => (
                    <FilaPaso key={p.id} paso={p} activa={actual?.id === p.id} onClick={() => setElegido(p.id)} />
                  ))}
                </div>
              </details>
            )}
          </div>
          {actual ? (
            <DetallePaso key={actual.id} paso={actual} config={config.datos} onCambio={recargar} avisar={avisar} />
          ) : (
            <Vacio>Este curso no tiene etapas. Escribe la primera a la izquierda.</Vacio>
          )}
          <div className="sticky top-6 max-2xl:hidden">
            <VistaMovil titulo={ruta.datos?.nombre ?? ''} pais={nombrePais(ruta.datos?.pais ?? 'IE')} pasos={activos} />
          </div>
        </div>
      )}
    </PaginaAdmin>
  )
}
