/**
 * Datos de prueba de la vista de la profe. TODO ES FICTICIO.
 *
 * - Las profes, los nombres y los códigos (DEMO-…) son inventados: nada sale
 *   de data/ (AGENTS.md §5).
 * - Los rangos de días son estimaciones de ejemplo, no el histórico real.
 * - Los vídeos y enlaces son de ejemplo.
 *
 * Este archivo hace de "base de datos de mentira": cuando exista la API, los
 * pasos y recursos vendrán de la BBDD y este archivo se borra.
 */
import type { DependeDe, EstadoSemaforo, Programa, Recurso, Tarea } from '../api/tipos'

export interface PasoSemilla {
  id: number
  nombre: string
  descripcion: string
  depende_de: DependeDe[]
  depende_de_texto: string
  /** Documentos que pide el paso (puede no pedir ninguno). */
  documentos: DocumentoSemilla[]
  siguiente_accion: string
  recursos: Recurso[]
  tareas: Tarea[]
  /** Duración de ejemplo del paso: rango normal y límite de "parado" (los dará el backend). */
  rango: { desde: number; hasta: number; limite_parado: number }
}

export interface DocumentoSemilla {
  id: number
  titulo: string
  obligatorio: boolean
}

/** Cómo está un documento al empezar la demo (si no aparece, está pendiente). */
export interface DocumentoInicial {
  estado: 'subido' | 'validado' | 'rechazado'
  nombre_fichero: string
  subido_hace_dias: number
}

export interface ProfeSemilla {
  profe_id: string
  codigo: string
  nombre_visible: string
  programa: Programa
  programa_texto: string
  /** Hace cuántos días empezó con Profes Nómadas. */
  alta_hace_dias: number
  /** Hace cuántos días terminó cada paso ya hecho (en orden). */
  hechos_hace_dias: number[]
  /** Semáforo del paso actual, ya calculado (en la app real lo da el backend, F2.4). */
  semaforo_paso_actual: EstadoSemaforo
  /** Estado de partida de sus documentos, por id de documento. */
  documentos_iniciales: Record<number, DocumentoInicial>
  pasos: PasoSemilla[]
}

const VIDEO_EJEMPLO = 'https://vimeo.com/76979871'

const video = (id: number, titulo: string, minutos: number): Recurso => ({
  id,
  tipo: 'video',
  titulo,
  url: VIDEO_EJEMPLO,
  detalle: `Vídeo · ${minutos} min`,
})
const enlace = (id: number, titulo: string, url: string): Recurso => ({
  id,
  tipo: 'enlace',
  titulo,
  url,
  detalle: 'Enlace',
})
const pdf = (id: number, titulo: string): Recurso => ({
  id,
  tipo: 'material',
  titulo,
  url: 'https://example.com/material-de-ejemplo.pdf',
  detalle: 'PDF',
})
const doc = (id: number, titulo: string, obligatorio = true): DocumentoSemilla => ({ id, titulo, obligatorio })
const tarea = (id: number, titulo: string, estado: Tarea['estado'], nota: string | null = null): Tarea => ({
  id,
  titulo,
  estado,
  nota,
})

/**
 * Pasos de Primaria y Secundaria (README §1). `base` separa los ids de cada ruta:
 * recursos y tareas desde base·10, documentos desde base·100.
 */
function pasosTeachingCouncil(base: number, asignaturas: boolean): PasoSemilla[] {
  const r = base * 10
  const d = base * 100
  return [
    {
      id: base + 1,
      nombre: 'Papeles',
      descripcion: 'Reunimos tus títulos, el certificado de C1 y el resto de documentos que pide el Teaching Council.',
      depende_de: ['profe'],
      depende_de_texto: 'la profe',
      documentos: [doc(d + 1, 'Pasaporte o DNI'), doc(d + 2, 'Título universitario')],
      siguiente_accion: 'Escanea tu título y tu certificado de inglés C1 en buena calidad.',
      recursos: [video(r + 1, 'Qué papeles necesitas', 6), pdf(r + 2, 'Lista de documentos')],
      tareas: [
        tarea(r + 1, 'Título universitario escaneado', 'pendiente'),
        tarea(r + 2, 'Certificado de inglés C1', 'pendiente'),
        tarea(r + 3, 'Traducciones juradas', 'pendiente'),
      ],
      rango: { desde: 10, hasta: 30, limite_parado: 45 },
    },
    {
      id: base + 2,
      nombre: 'Solicitud',
      descripcion: asignaturas
        ? 'Envías la solicitud al Teaching Council indicando las asignaturas que quieres impartir.'
        : 'Envías tu solicitud de registro al Teaching Council con nuestra ayuda.',
      depende_de: ['profe', 'equipo'],
      depende_de_texto: 'la profe y el equipo',
      documentos: [],
      siguiente_accion: 'Rellena el formulario online del Teaching Council con la guía paso a paso.',
      recursos: [
        video(r + 3, 'Cómo rellenar la solicitud', 9),
        enlace(r + 4, 'Web del Teaching Council', 'https://www.teachingcouncil.ie'),
      ],
      tareas: [
        tarea(r + 4, 'Cuenta creada en el portal', 'pendiente'),
        tarea(r + 5, 'Formulario enviado', 'pendiente'),
        tarea(r + 6, 'Tasa pagada', 'pendiente'),
      ],
      rango: { desde: 7, hasta: 25, limite_parado: 40 },
    },
    {
      id: base + 3,
      nombre: 'Espera y número',
      descripcion: 'Esperamos tu número de registro. Mientras, ve preparando lo siguiente.',
      depende_de: ['externo'],
      depende_de_texto: 'el Teaching Council',
      documentos: [doc(d + 3, 'Justificante de la solicitud', false), doc(d + 4, 'Garda Vetting')],
      siguiente_accion: 'Mientras esperas, completa el Garda Vetting: la comprobación de antecedentes para trabajar con niños.',
      recursos: [
        video(r + 5, 'Qué pasa tras enviar tu solicitud', 4),
        video(r + 6, 'Cómo preparar tu CV irlandés', 7),
        enlace(r + 7, 'Web del Teaching Council', 'https://www.teachingcouncil.ie'),
        pdf(r + 8, 'Plantilla de CV'),
      ],
      tareas: [
        tarea(r + 7, 'Solicitud enviada al Teaching Council', 'hecha'),
        tarea(r + 8, 'Justificante subido', 'hecha'),
        tarea(r + 9, 'Garda Vetting completado', 'en_curso', 'En curso'),
        tarea(r + 10, 'Recibir tu número de registro', 'pendiente', 'Lo da el Teaching Council'),
      ],
      rango: { desde: 60, hasta: 120, limite_parado: 150 },
    },
    {
      id: base + 4,
      nombre: 'CV y formulario',
      descripcion: 'Preparamos juntas tu CV al estilo irlandés y el formulario de solicitud para los centros.',
      depende_de: ['profe', 'equipo'],
      depende_de_texto: 'la profe y el equipo',
      documentos: [],
      siguiente_accion: 'Envía el primer borrador de tu CV para que el equipo lo revise.',
      recursos: [video(r + 9, 'Cómo preparar tu CV irlandés', 7), pdf(r + 10, 'Plantilla de CV')],
      tareas: [
        tarea(r + 11, 'Primer borrador del CV', 'pendiente'),
        tarea(r + 12, 'CV revisado por el equipo', 'pendiente'),
        tarea(r + 13, 'Carta de presentación', 'pendiente'),
      ],
      rango: { desde: 7, hasta: 21, limite_parado: 35 },
    },
    {
      id: base + 5,
      nombre: 'Búsqueda',
      descripcion: 'Enviamos tu candidatura a centros y te preparamos para las entrevistas.',
      depende_de: ['externo'],
      depende_de_texto: 'los centros',
      documentos: [],
      siguiente_accion: 'Practica la entrevista con las preguntas más habituales de los centros irlandeses.',
      recursos: [
        video(r + 11, 'Cómo es una entrevista en Irlanda', 8),
        enlace(r + 12, 'Portal de ofertas de ejemplo', 'https://example.com/ofertas'),
      ],
      tareas: [
        tarea(r + 14, 'Candidatura enviada a centros', 'hecha'),
        tarea(r + 15, 'Simulacro de entrevista', 'en_curso', 'En curso'),
        tarea(r + 16, 'Primera oferta', 'pendiente', 'La hacen los centros'),
      ],
      rango: { desde: 20, hasta: 60, limite_parado: 90 },
    },
    {
      id: base + 6,
      nombre: 'Mudanza y alta',
      descripcion: 'Te ayudamos con el viaje, el alojamiento y el alta en Irlanda (PPS, banco, médico).',
      depende_de: ['externo'],
      depende_de_texto: 'la administración',
      documentos: [doc(d + 5, 'Contrato firmado')],
      siguiente_accion: 'Pide cita para el número PPS en cuanto tengas dirección en Irlanda.',
      recursos: [video(r + 13, 'Tus primeras semanas en Irlanda', 10), pdf(r + 14, 'Checklist de llegada')],
      tareas: [
        tarea(r + 17, 'Alojamiento reservado', 'pendiente'),
        tarea(r + 18, 'Número PPS', 'pendiente'),
        tarea(r + 19, 'Cuenta bancaria', 'pendiente'),
      ],
      rango: { desde: 20, hasta: 45, limite_parado: 70 },
    },
  ]
}

const pasosCreche: PasoSemilla[] = [
  {
    id: 101,
    nombre: 'Punto de partida',
    descripcion: 'Conocemos tu experiencia y preparamos juntas tu plan para trabajar en una crèche.',
    depende_de: ['profe', 'equipo'],
    depende_de_texto: 'la profe y el equipo',
    documentos: [],
    siguiente_accion: 'Mira el vídeo de bienvenida y apunta tus dudas para la primera sesión.',
    recursos: [video(1001, 'Bienvenida al programa Crèche', 5)],
    tareas: [tarea(1001, 'Vídeo de bienvenida', 'pendiente'), tarea(1002, 'Sesión de arranque', 'pendiente')],
    rango: { desde: 3, hasta: 10, limite_parado: 20 },
  },
  {
    id: 102,
    nombre: 'CV y carta',
    descripcion: 'Preparamos tu CV y tu carta de presentación al estilo de las crèches irlandesas.',
    depende_de: ['profe', 'equipo'],
    depende_de_texto: 'la profe y el equipo',
    documentos: [doc(1101, 'CV en formato irlandés'), doc(1102, 'Carta de presentación', false)],
    siguiente_accion: 'Termina tu CV en formato irlandés y tu carta de presentación. El equipo los revisa contigo.',
    recursos: [
      video(1002, 'Cómo preparar tu CV para una crèche', 7),
      pdf(1003, 'Plantilla de CV'),
      pdf(1004, 'Ejemplo de carta de presentación'),
    ],
    tareas: [
      tarea(1003, 'Plantilla de CV descargada', 'hecha'),
      tarea(1004, 'Primera versión de tu CV', 'hecha'),
      tarea(1005, 'CV en formato irlandés', 'en_curso', 'En curso'),
      tarea(1014, 'Carta de presentación', 'pendiente', 'Después, el equipo la revisa contigo'),
    ],
    rango: { desde: 7, hasta: 21, limite_parado: 30 },
  },
  {
    id: 103,
    nombre: 'Búsqueda',
    descripcion: 'Enviamos tu candidatura a crèches y te preparamos para las entrevistas.',
    depende_de: ['externo'],
    depende_de_texto: 'las crèches',
    documentos: [],
    siguiente_accion: 'Practica la entrevista con las preguntas más habituales de las crèches.',
    recursos: [video(1005, 'Cómo es una entrevista en una crèche', 6)],
    tareas: [
      tarea(1006, 'Candidatura enviada', 'pendiente'),
      tarea(1007, 'Primera entrevista', 'pendiente'),
    ],
    rango: { desde: 15, hasta: 45, limite_parado: 70 },
  },
  {
    id: 104,
    nombre: 'Oferta y papeles',
    descripcion: 'Revisamos la oferta contigo y preparas los papeles que te pida la crèche.',
    depende_de: ['externo', 'equipo'],
    depende_de_texto: 'la crèche y el equipo',
    documentos: [doc(1103, 'Contrato firmado'), doc(1104, 'Garda Vetting')],
    siguiente_accion: 'Completa el Garda Vetting que te pedirá la crèche.',
    recursos: [pdf(1006, 'Qué mirar en un contrato')],
    tareas: [tarea(1008, 'Oferta aceptada', 'pendiente'), tarea(1009, 'Garda Vetting', 'pendiente')],
    rango: { desde: 10, hasta: 30, limite_parado: 45 },
  },
  {
    id: 105,
    nombre: 'Mudanza',
    descripcion: 'Organizamos el viaje y el alojamiento de tus primeras semanas.',
    depende_de: ['profe'],
    depende_de_texto: 'la profe',
    documentos: [],
    siguiente_accion: 'Reserva alojamiento para tus primeras semanas.',
    recursos: [pdf(1007, 'Checklist de mudanza')],
    tareas: [tarea(1010, 'Vuelo reservado', 'pendiente'), tarea(1011, 'Alojamiento reservado', 'pendiente')],
    rango: { desde: 10, hasta: 30, limite_parado: 45 },
  },
  {
    id: 106,
    nombre: 'Llegada',
    descripcion: 'Ya estás en Irlanda: te acompañamos en tus primeros días de trabajo y trámites.',
    depende_de: ['profe', 'equipo'],
    depende_de_texto: 'la profe y el equipo',
    documentos: [],
    siguiente_accion: 'Pide cita para el número PPS en cuanto tengas dirección.',
    recursos: [video(1008, 'Tus primeras semanas en Irlanda', 10)],
    tareas: [tarea(1012, 'Número PPS', 'pendiente'), tarea(1013, 'Primer día de trabajo', 'pendiente')],
    rango: { desde: 7, hasta: 21, limite_parado: 35 },
  },
]

export const profesSemilla: ProfeSemilla[] = [
  {
    profe_id: 'demo-creche',
    codigo: 'DEMO-C1',
    nombre_visible: 'Marta',
    programa: 'creche',
    programa_texto: 'Profe de crèche',
    alta_hace_dias: 25,
    hechos_hace_dias: [9],
    semaforo_paso_actual: 'normal',
    documentos_iniciales: {},
    pasos: pasosCreche,
  },
  {
    profe_id: 'demo-primaria',
    codigo: 'DEMO-P1',
    nombre_visible: 'Laura',
    programa: 'primaria',
    programa_texto: 'Profe de primaria',
    alta_hace_dias: 130,
    hechos_hace_dias: [100, 75],
    semaforo_paso_actual: 'normal',
    documentos_iniciales: {
      20001: { estado: 'validado', nombre_fichero: 'pasaporte.pdf', subido_hace_dias: 110 },
      20002: { estado: 'validado', nombre_fichero: 'titulo.pdf', subido_hace_dias: 105 },
      20003: { estado: 'subido', nombre_fichero: 'justificante.pdf', subido_hace_dias: 3 },
    },
    pasos: pasosTeachingCouncil(200, false),
  },
  {
    profe_id: 'demo-secundaria',
    codigo: 'DEMO-S1',
    nombre_visible: 'Carmen',
    programa: 'secundaria',
    programa_texto: 'Profe de secundaria',
    alta_hace_dias: 240,
    hechos_hace_dias: [210, 180, 100, 70],
    semaforo_paso_actual: 'mas_lento',
    documentos_iniciales: {
      30001: { estado: 'validado', nombre_fichero: 'pasaporte.pdf', subido_hace_dias: 220 },
      30002: { estado: 'validado', nombre_fichero: 'titulo.pdf', subido_hace_dias: 215 },
      30003: { estado: 'validado', nombre_fichero: 'justificante.pdf', subido_hace_dias: 170 },
      30004: { estado: 'validado', nombre_fichero: 'garda-vetting.pdf', subido_hace_dias: 120 },
    },
    pasos: pasosTeachingCouncil(300, true),
  },
]
