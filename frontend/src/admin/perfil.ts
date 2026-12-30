import type { CampoPerfil, Opcion } from '../api/tiposAdmin'

/** Lectura y escritura de `formulario_inicial` (sin React, para poder probarlo). */

type Valores = Record<string, unknown>

/** Los papeles van en un objeto aparte: { titulo: 'tiene', notas: 'en_tramite' }. */
export const CLAVE_PAPELES = 'papeles'

/** Copia con el valor cambiado; vacío, null o lista vacía borra la clave (sin respuesta). */
export function conValor<T extends Valores>(valores: T, clave: string, valor: unknown): T {
  const copia: Valores = { ...valores }
  if (valor === undefined || valor === null || valor === '' || (Array.isArray(valor) && !valor.length)) delete copia[clave]
  else copia[clave] = valor
  return copia as T
}

export function leerPapeles(valores: Valores): Record<string, string> {
  const p = valores[CLAVE_PAPELES]
  return p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, string>) : {}
}

/** Respuestas que no corresponden a ninguna pregunta conocida (p. ej. las que añade el equipo a mano). */
export function extras(valores: Valores, campos: CampoPerfil[]): [string, unknown][] {
  const conocidas = new Set([CLAVE_PAPELES, ...campos.map((c) => c.clave)])
  return Object.entries(valores).filter(([k]) => !conocidas.has(k))
}

export const textoLibre = (v: unknown): string =>
  v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)

/** Papeles que no tiene todavía (faltan o están en trámite). Los no contestados no se inventan. */
export function papelesPendientes(valores: Valores, papeles: Opcion[]): Opcion[] {
  const estados = leerPapeles(valores)
  return papeles.filter((p) => estados[p.clave] === 'falta' || estados[p.clave] === 'en_tramite')
}

/** Respuesta en texto para resúmenes: usa el texto de la opción, no su clave. */
export function respuesta(campos: CampoPerfil[], valores: Valores, clave: string): string | null {
  const campo = campos.find((c) => c.clave === clave)
  const v = valores[clave]
  if (!campo || v === undefined || v === null || v === '') return null
  const lista = Array.isArray(v) ? v : [v]
  return lista.map((x) => campo.opciones.find((o) => o.clave === x)?.texto ?? String(x)).join(', ')
}
