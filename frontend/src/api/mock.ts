/**
 * Cliente de prueba: simula la API con los datos ficticios de src/mocks/.
 * Los cambios (marcar un paso, subir un documento) se guardan en memoria y se
 * pierden al recargar la página.
 *
 * Aquí hay una versión simplificada del semáforo solo para que la demo sea
 * coherente. La regla de verdad, con sus tests, va en el backend (F2.4).
 */
import { diasEntre, haceDias, hoyISO } from '../fechas'
import { profesSemilla, type ProfeSemilla } from '../mocks/perfiles'
import type { ClienteApi } from './cliente'
import type { DocumentoPaso, EstadoSemaforo, Paso, PerfilDemo, Tracker, VoyBien } from './tipos'

interface PasoHecho {
  fecha_real: string
  fecha_registro: string
}

interface EstadoProfe {
  semilla: ProfeSemilla
  fecha_alta: string
  hechos: PasoHecho[]
  documentos: Map<number, DocumentoPaso>
}

const estado = new Map<string, EstadoProfe>(
  profesSemilla.map((semilla) => [
    semilla.profe_id,
    {
      semilla,
      fecha_alta: haceDias(semilla.alta_hace_dias),
      hechos: semilla.hechos_hace_dias.map((dias) => {
        const fecha = haceDias(dias)
        return { fecha_real: fecha, fecha_registro: `${fecha}T10:00:00` }
      }),
      documentos: new Map(),
    },
  ]),
)

const esperar = () => new Promise((resolver) => setTimeout(resolver, 200))

function buscar(profeId: string): EstadoProfe {
  const profe = estado.get(profeId)
  if (!profe) throw new Error('No encontramos ese perfil.')
  return profe
}

function semaforo(dias: number, hasta: number, limite: number): EstadoSemaforo {
  // Versión simplificada: no tiene en cuenta los 14 días sin actividad.
  if (dias > limite) return 'parado'
  if (dias > hasta) return 'mas_lento'
  return 'normal'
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
      requiere_documento: p.requiere_documento,
      documento_titulo: p.documento_titulo,
      documento: profe.documentos.get(p.id) ?? null,
      siguiente_accion: p.siguiente_accion,
      recursos: p.recursos,
      tareas: p.tareas,
    }
  })

  const actual = pasos.find((p) => p.estado === 'en_curso')
  let voy_bien: VoyBien | null = null
  if (actual?.inicio) {
    const { desde, hasta, limite } = semilla.pasos[actual.orden - 1].rango
    const dias = diasEntre(actual.inicio, hoyISO())
    voy_bien = {
      dias_en_paso: dias,
      rango_normal: { desde, hasta },
      limite_parado: limite,
      estado: semaforo(dias, hasta, limite),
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

export const clienteMock: ClienteApi = {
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
    return construirTracker(profe)
  },

  async subirDocumento(profeId, pasoId, fichero) {
    await esperar()
    const profe = buscar(profeId)
    profe.documentos.set(pasoId, {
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
