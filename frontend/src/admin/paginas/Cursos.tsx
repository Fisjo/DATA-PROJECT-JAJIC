import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import type { Ruta } from '../../api/tiposAdmin'
import { Titulo2 } from '../../componentes/Basicos'
import { IconoMas, IconoSeguir } from '../../componentes/Iconos'
import { CajaError, Cargando, PaginaAdmin } from '../comunes'
import { claseBotonCabecera, claseTarjetaEnlace, nombrePais, textoPrograma, usePeticion } from '../utilidades'

function TarjetaCurso({ ruta }: { ruta: Ruta }) {
  return (
    <Link to={`/admin/cursos/${ruta.id}`} className={`flex flex-col gap-4 px-5 py-5 text-tinta ${claseTarjetaEnlace}`}>
      <span className="flex items-start justify-between gap-3">
        <span className="flex flex-col">
          <span className="font-titulo text-lg leading-tight font-bold">{ruta.nombre}</span>
          <span className="text-sm text-suave">{nombrePais(ruta.pais)}</span>
        </span>
        {ruta.activa ? (
          <IconoSeguir className="text-suave" />
        ) : (
          <span className="rounded-full bg-fondo-gris px-2.5 py-1 text-xs font-bold text-suave">Pausado</span>
        )}
      </span>
      <span className="flex items-center" aria-hidden="true">
        {Array.from({ length: ruta.total_pasos }, (_, i) => (
          <span key={i} className="flex flex-1 items-center last:flex-none">
            <span className={`size-3 flex-none rounded-full ${i === ruta.total_pasos - 1 ? 'bg-coral-vivo' : 'bg-rosa'}`} />
            {i < ruta.total_pasos - 1 && <span className="h-0 flex-1 border-t-2 border-dotted border-rosa" />}
          </span>
        ))}
      </span>
      <span className="text-sm text-texto">
        <strong className="text-tinta">{ruta.total_pasos}</strong> etapas y <strong className="text-tinta">{ruta.profes}</strong> profes
      </span>
    </Link>
  )
}

/** /admin/cursos: los cursos de cada programa. */
export function Cursos() {
  const rutas = usePeticion(() => adminApi.rutas(), [])
  const programas = usePeticion(() => adminApi.programas(), [])
  const error = rutas.error || programas.error

  return (
    <PaginaAdmin
      titulo="Cursos"
      subtitulo="Las etapas, los vídeos y los papeles de cada programa. Lo que cambies aquí lo ven las profes."
      acciones={
        <Link to="/admin/cursos/nuevo" className={claseBotonCabecera}>
          <IconoMas /> Crear un curso
        </Link>
      }
    >
      {error && <CajaError mensaje={error} reintentar={() => (rutas.recargar(), programas.recargar())} />}
      {(rutas.cargando || programas.cargando) && !rutas.datos && <Cargando />}
      {rutas.datos &&
        programas.datos?.map((p) => (
          <section key={p.id} className="relative flex flex-col gap-3">
            <Titulo2 className="text-xl">{textoPrograma(p.nombre)}</Titulo2>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
              {rutas.datos!
                .filter((r) => r.programa_id === p.id)
                .map((r) => (
                  <TarjetaCurso key={r.id} ruta={r} />
                ))}
              <Link
                to={`/admin/cursos/nuevo?programa=${p.id}`}
                className="flex min-h-36 items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-borde text-sm font-bold text-suave no-underline transition outline-none hover:border-coral hover:text-coral focus-visible:ring-2 focus-visible:ring-coral"
              >
                <IconoMas /> Otro curso de {textoPrograma(p.nombre)}
              </Link>
            </div>
          </section>
        ))}
    </PaginaAdmin>
  )
}
