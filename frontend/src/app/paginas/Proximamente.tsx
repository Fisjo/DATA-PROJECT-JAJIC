import { BotonSecundario, Cabecera, Tarjeta } from '../../componentes/Basicos'

/** Pestañas Aula y Papeles: aún sin diseñar. */
export function Proximamente({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <>
      <Cabecera className="px-6 pt-[34px] pb-[26px]">
        <h1 className="m-0 font-titulo text-[28px] leading-[1.1] font-normal">{titulo}</h1>
      </Cabecera>
      <div className="flex flex-col gap-3 px-4 pt-4 pb-3">
        <Tarjeta className="flex flex-col gap-3">
          <p className="m-0 text-sm leading-5 text-texto">
            <strong>Próximamente.</strong> {texto}
          </p>
          <BotonSecundario to="/app/camino">Ver mi camino</BotonSecundario>
        </Tarjeta>
      </div>
    </>
  )
}
