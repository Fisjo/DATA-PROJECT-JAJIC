import { CasillaEstado } from '../../componentes/Basicos'

/** Así verá la profe el curso en su móvil: imita la pantalla "Mi camino" de /app. */
export function VistaMovil({ titulo, pais, pasos }: { titulo: string; pais: string; pasos: { clave: string | number; nombre: string }[] }) {
  return (
    <figure className="m-0 flex flex-col items-center gap-3">
      <div className="h-[540px] w-[270px] overflow-hidden rounded-[36px] border-[7px] border-tinta bg-crema shadow-alta">
        <div className="cabecera-degradado px-4 pt-7 pb-5 text-white">
          <p className="m-0 truncate text-[11px] font-semibold">{titulo || 'Nombre del curso'}</p>
          <p className="m-0 font-titulo text-lg leading-tight font-bold">Mi camino a {pais}</p>
          <div className="mt-3 flex gap-1" aria-hidden="true">
            {pasos.map((p, i) => (
              <span key={p.clave} className={`h-1 flex-1 rounded-full ${i === 0 ? 'bg-white' : 'bg-white/45'}`} />
            ))}
          </div>
        </div>
        <ol className="m-0 flex h-[400px] list-none flex-col overflow-y-auto px-3 py-2">
          {pasos.map((p, i) => (
            <li
              key={p.clave}
              className={`flex items-center gap-2.5 px-2.5 py-2.5 ${i === 0 ? 'my-1 rounded-xl border-2 border-coral bg-coral-claro' : 'border-b border-linea'}`}
            >
              <CasillaEstado estado={i === 0 ? 'en_curso' : 'pendiente'} pequena />
              <span className={`text-xs font-bold ${i === 0 ? '' : 'text-suave'}`}>
                {i + 1}. {p.nombre || 'Etapa sin nombre'}
              </span>
            </li>
          ))}
          {pasos.length === 0 && <li className="p-4 text-center text-xs text-suave">Las etapas irán saliendo aquí.</li>}
        </ol>
      </div>
      <figcaption className="text-xs text-suave">Así lo verá la profe en su móvil</figcaption>
    </figure>
  )
}
