/**
 * Profe de prueba SOLO para los tests: una ruta inventada de 4 pasos con nombres
 * que no existen en ningún programa real. Sirve para comprobar que las pantallas
 * no dependen de las rutas de crèche, primaria o secundaria (R5).
 */
import type { ProfeSemilla } from '../mocks/perfiles'

export const profeInventada: ProfeSemilla = {
  profe_id: 'test-ruta-rara',
  codigo: 'TEST-X1',
  nombre_visible: 'Prueba',
  programa: 'programa-inventado',
  programa_texto: 'Profe de un programa inventado',
  alta_hace_dias: 40,
  hechos_hace_dias: [20],
  semaforo_paso_actual: 'parado',
  documentos_iniciales: { 90011: { estado: 'validado', nombre_fichero: 'silbido.pdf', subido_hace_dias: 25 } },
  pasos: [
    paso(9001, 'Aprender a silbar'),
    paso(9002, 'Recoger las llaves del faro'),
    paso(9003, 'Contar ovejas en Galway'),
    paso(9004, 'Fiesta de despedida'),
  ],
}

function paso(id: number, nombre: string): ProfeSemilla['pasos'][number] {
  return {
    id,
    nombre,
    descripcion: `Descripción de ${nombre}`,
    depende_de: ['profe'],
    depende_de_texto: `quien haga ${nombre.toLowerCase()}`,
    documentos: [{ id: id * 10 + 1, titulo: `Papel de ${nombre}`, obligatorio: true }],
    siguiente_accion: `Siguiente acción de ${nombre}`,
    recursos: [],
    tareas: [{ id, titulo: `Tarea de ${nombre}`, estado: 'pendiente', nota: null }],
    rango: { desde: 5, hasta: 15, limite_parado: 25 },
  }
}
