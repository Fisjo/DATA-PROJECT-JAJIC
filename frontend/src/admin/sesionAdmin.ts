/**
 * Sesión del login de demo del equipo (provisional hasta F4.1, Firebase Auth).
 * Solo se guarda el id del usuario del equipo; nunca datos de las profes.
 */
const CLAVE = 'pn_demo_equipo_id'

export function leerSesionAdmin(): string | null {
  return localStorage.getItem(CLAVE)
}

export function guardarSesionAdmin(id: number): void {
  localStorage.setItem(CLAVE, String(id))
}

export function cerrarSesionAdmin(): void {
  localStorage.removeItem(CLAVE)
}
