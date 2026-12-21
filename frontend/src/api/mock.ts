/**
 * Cliente de prueba: simula la API con los datos ficticios de src/mocks/.
 * Los cambios (marcar un paso, subir un documento) se guardan en memoria y se
 * pierden al recargar la página.
 *
 * El semáforo NO se calcula aquí: su estado viene escrito en los datos de
 * prueba, igual que lo mandará el backend (F2.4), que es quien tiene la regla.
 */
import { diasEntre, haceDias, hoyISO } from '../fechas'
import { profesSemilla, type ProfeSemilla } from '../mocks/perfiles'
import type { ClienteApi } from './cliente'
import type { EstadoDocumento, EstadoSemaforo, Paso, PerfilDemo, Tracker, VoyBien } from './tipos'

interface PasoHecho {
  fecha_real: string
  fecha_registro: string
}

interface DocumentoGuardado {
  estado: Exclude<EstadoDocumento, 'pendiente'>
  nombre_fichero: string
  subido_en: string
}

interface EstadoProfe {
  semilla: ProfeSemilla
  fecha_alta: string
  hechos: PasoHecho[]
  /** Documentos ya subidos, por id de documento. Los que no están, siguen pendientes. */
  documentos: Map<number, DocumentoGuardado>
  /** Estado del semáforo del paso actual, tal como lo daría el backend. */
  semaforo: EstadoSemaforo
}

function estadoInicial(semilla: ProfeSemilla): EstadoProfe {
  return {
    semilla,
    fecha_alta: haceDias(semilla.alta_hace_dias),
    hechos: semilla.hechos_hace_dias.map((dias) => {
      const fecha = haceDias(dias)
      return { fecha_real: fecha, fecha_registro: `${fecha}T10:00:00` }
    }),
    documentos: new Map(
      Object.entries(semilla.documentos_iniciales).map(([id, d]) => [
        Number(id),
        { estado: d.estado, nombre_fichero: d.nombre_fichero, subido_en: `${haceDias(d.subido_hace_dias)}T10:00:00` },
      ]),
    ),
    semaforo: semilla.semaforo_paso_actual,
  }
}

function construirTracker(profe: EstadoProfe): Tracker {
  const { semilla, hechos } = profe
  const pasos: Paso[] = semilla.pasos.map((p, i) => {
    const hecho = hechos[i]
    const pasoEstado = hecho ? 'hecho' : i === hechos.length ? 'en_curso' : 'pendiente'
    const inicio = i === 0 ? profe.fecha_alta : (hechos[i - 1]?.fecha_real ?? null)
    return {
      id: p.id,
      orden: i + 1,
      nombre: p.nombre,
      descripcion: p.descripcion,
      depende_de: p.depende_de,
      depende_de_texto: p.depende_de_texto,
      estado: pasoEstado,
      fecha_real: hecho?.fecha_real ?? null,
      fecha_registro: hecho?.fecha_registro ?? null,
      inicio: pasoEstado === 'pendiente' ? null : inicio,
      documentos: p.documentos.map((d) => {
        const subido = profe.documentos.get(d.id)
        return {
          id: d.id,
          titulo: d.titulo,
          obligatorio: d.obligatorio,
          estado: subido?.estado ?? 'pendiente',
          nombre_fichero: subido?.nombre_fichero ?? null,
          subido_en: subido?.subido_en ?? null,
        }
      }),
      siguiente_accion: p.siguiente_accion,
      recursos: p.recursos,
      tareas: p.tareas,
    }
  })

  const actual = pasos.find((p) => p.estado === 'en_curso')
  let voy_bien: VoyBien | null = null
  if (actual?.inicio) {
    const { desde, hasta, limite_parado } = semilla.pasos[actual.orden - 1].rango
    voy_bien = {
      dias_en_paso: diasEntre(actual.inicio, hoyISO()),
      rango_normal: { desde, hasta },
      limite_parado,
      estado: profe.semaforo,
    }
  }

  return {
    profe_id: semilla.profe_id,
    codigo: semilla.codigo,
    nombre_visible: semilla.nombre_visible,
    programa: semilla.programa,
    programa_texto: semilla.programa_texto,
    pasos: structuredClone(pasos),
    voy_bien,
  }
}

/**
 * Crea un cliente de prueba con las profes que se le pasen.
 * `latenciaMs` simula lo que tarda la red (en los tests se pone a 0).
 */
export function crearClienteMock(semillas: ProfeSemilla[], latenciaMs = 200): ClienteApi {
  const estado = new Map(semillas.map((s) => [s.profe_id, estadoInicial(s)]))
  const esperar = () => new Promise((resolver) => setTimeout(resolver, latenciaMs))
  const buscar = (profeId: string): EstadoProfe => {
    const profe = estado.get(profeId)
    if (!profe) throw new Error('No encontramos ese perfil.')
    return profe
  }

  return {
    async listarPerfilesDemo(): Promise<PerfilDemo[]> {
      await esperar()
      return [...estado.values()].map((profe) => {
        const tracker = construirTracker(profe)
        const actual = tracker.pasos.find((p) => p.estado === 'en_curso') ?? null
        return {
          profe_id: tracker.profe_id,
          codigo: tracker.codigo,
          programa: tracker.programa,
          programa_texto: tracker.programa_texto,
          paso_actual_orden: actual?.orden ?? null,
          paso_actual_nombre: actual?.nombre ?? null,
          total_pasos: tracker.pasos.length,
        }
      })
    },

    async obtenerTracker(profeId) {
      await esperar()
      return construirTracker(buscar(profeId))
    },

    async marcarPasoHecho(profeId, pasoId, fechaReal) {
      await esperar()
      const profe = buscar(profeId)
      const tracker = construirTracker(profe)
      const paso = tracker.pasos.find((p) => p.id === pasoId)
      if (!paso || paso.estado !== 'en_curso') {
        throw new Error('Solo puedes marcar el paso en el que estás.')
      }
      if (fechaReal > hoyISO()) throw new Error('La fecha no puede ser futura.')
      if (paso.inicio && fechaReal < paso.inicio) {
        throw new Error('La fecha no puede ser anterior al inicio de este paso.')
      }
      profe.hechos.push({ fecha_real: fechaReal, fecha_registro: new Date().toISOString() })
      // Dato de prueba: un paso que acaba de empezar se muestra "dentro de lo normal".
      // En la API real el estado lo vuelve a calcular el backend.
      profe.semaforo = 'normal'
      return construirTracker(profe)
    },

    async subirDocumento(profeId, documentoId, fichero) {
      await esperar()
      const profe = buscar(profeId)
      const paso = construirTracker(profe).pasos.find((p) => p.documentos.some((d) => d.id === documentoId))
      if (!paso) throw new Error('Ese documento no existe.')
      if (paso.estado === 'pendiente') throw new Error('Este documento todavía no toca.')
      profe.documentos.set(documentoId, {
        nombre_fichero: fichero.name,
        estado: 'subido',
        subido_en: new Date().toISOString(),
      })
      return construirTracker(profe)
    },

    async pedirAyuda(profeId) {
      await esperar()
      const actual = construirTracker(buscar(profeId)).pasos.find((p) => p.estado === 'en_curso')
      return { paso_orden: actual?.orden ?? null, paso_nombre: actual?.nombre ?? null, canal: 'email' }
    },
  }
}

/** El cliente de prueba que usa la app, con las 3 profes ficticias de src/mocks/. */
export const clienteMock: ClienteApi = crearClienteMock(profesSemilla)
