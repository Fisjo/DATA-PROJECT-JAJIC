/**
 * Sesión del login de demo (hasta el 14 ene). Solo se guarda el id del perfil,
 * nunca datos personales. Con Firebase Auth (F4.1) esto desaparece.
 */
const CLAVE = 'pn_demo_profe_id'

export function leerSesion(): string | null {
  return localStorage.getItem(CLAVE)
}

export function guardarSesion(profeId: string): void {
  localStorage.setItem(CLAVE, profeId)
}

export function cerrarSesion(): void {
  localStorage.removeItem(CLAVE)
}
