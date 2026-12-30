import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { Resumen as DatosResumen } from '../../api/tiposAdmin'
import { Titulo2 } from '../../componentes/Basicos'
import { IconoAlta, IconoAyuda, IconoDocumento, IconoFlecha, IconoReloj } from '../../componentes/Iconos'
import { Aviso, CajaError, Cargando, PaginaAdmin, TarjetaProfe, Vacio } from '../comunes'
import { MapaProfes } from '../componentes/MapaProfes'
import { Viaje } from '../componentes/Viaje'
import { claseBotonCabecera, claseTarjetaEnlace, usePeticion } from '../utilidades'

function Pendiente({
  total,
  texto,
  to,
  color,
  Icono,
}: {
  total: number
  texto: string
  to: string
  color: string
  Icono: typeof IconoAyuda
}) {
  return (
    <Link to={to} className={`flex items-center gap-4 px-5 py-4 text-tinta ${claseTarjetaEnlace}`}>
      <span className={`flex size-12 flex-none items-center justify-center rounded-2xl ${color}`}>
        <Icono size={24} />
      </span>
      <span className="flex flex-col">
        <strong className="font-titulo text-[28px] leading-none font-bold tabular-nums">{total}</strong>
        <span className="mt-1 text-sm leading-tight text-texto">{texto}</span>
      </span>
    </Link>
  )
}

function Hoy({ datos }: { datos: DatosResumen }) {
  const { atencion } = datos
  return (
    <>
      <div className="relative grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Pendiente total={atencion.dudas} texto="profes esperan respuesta" to="/admin/profes?ver=duda" color="bg-rosa-claro text-lila" Icono={IconoAyuda} />
        <Pendiente
          total={datos.documentos_pendientes}
          texto="documentos por revisar"
          to="/admin/profes?ver=bandeja"
          color="bg-ambar-claro text-ambar-oscuro"
          Icono={IconoDocumento}
        />
        <Pendiente
          total={atencion.retrasadas}
          texto="van con retraso o paradas"
          to="/admin/profes?ver=retraso"
          color="bg-rojo-claro text-rojo"
          Icono={IconoReloj}
        />
        <Pendiente
          total={datos.profes_activas}
          texto={`en camino, ${datos.altas_mes} altas este mes`}
          to="/admin/profes?ver=todas&estado=activa"
          color="bg-salvia-claro text-salvia-oscuro"
          Icono={IconoAlta}
        />
      </div>
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <Titulo2 className="text-xl">Empieza por aquí</Titulo2>
          <Link to="/admin/profes" className="inline-flex items-center gap-2 text-sm font-bold text-coral no-underline hover:underline">
            Ver las {atencion.total} que necesitan atención <IconoFlecha />
          </Link>
        </div>
        {datos.prioritarias.length === 0 ? (
          <Vacio>Nadie necesita nada ahora mismo. ¡Todo al día!</Vacio>
        ) : (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {datos.prioritarias.map((p) => (
              <TarjetaProfe key={p.id} profe={p} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}

/** /admin: qué hay que hacer hoy, por qué etapa va cada profe y dónde está. */
export function Resumen() {
  const resumen = usePeticion(() => adminApi.resumen(), [])
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; tono: 'ok' | 'error' } | null>(null)
  const datos = resumen.datos

  const recordar = async () => {
    if (!datos) return
    if (!window.confirm(`Se enviará un recordatorio a las ${datos.inactivas} profes activas sin actividad en 14 días o más. ¿Continuar?`))
      return
    setEnviando(true)
    try {
      const r = await adminApi.enviarRecordatorios({ dias_minimos: 14 })
      setAviso({ texto: `Recordatorio enviado a ${r.enviados} profes.`, tono: 'ok' })
      resumen.recargar()
    } catch (e) {
      setAviso({ texto: (e as Error).message, tono: 'error' })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PaginaAdmin
      titulo="¿Quién te necesita hoy?"
      subtitulo="Lo pendiente primero. Después, cómo va el viaje de todas."
      dibujo="avion"
      acciones={
        <button type="button" onClick={recordar} disabled={enviando || !datos?.inactivas} className={claseBotonCabecera}>
          {enviando ? 'Enviando…' : `Recordar a las ${datos?.inactivas ?? ''} inactivas`}
        </button>
      }
    >
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      {resumen.cargando && !datos && <Cargando />}
      {resumen.error && <CajaError mensaje={resumen.error} reintentar={resumen.recargar} />}
      {datos && (
        <>
          <Hoy datos={datos} />
          <Viaje viajes={datos.viajes} />
          <MapaProfes ciudades={datos.ciudades} sinCiudad={datos.sin_ciudad} />
        </>
      )}
    </PaginaAdmin>
  )
}
