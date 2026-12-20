import { Link } from 'react-router-dom'

/** /admin: panel del equipo (escritorio). Se construye en F2.9 y F3.4-F3.6. */
export function Admin() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-crema p-10 text-center">
      <h1 className="m-0 font-titulo text-3xl font-normal text-tinta">Panel del equipo</h1>
      <p className="m-0 text-base text-texto">En construcción.</p>
      <Link to="/app/login" className="text-sm font-bold text-coral">
        Ir a la vista de la profe
      </Link>
    </div>
  )
}
