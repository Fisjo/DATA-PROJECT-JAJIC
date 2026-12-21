import { describe, expect, it } from 'vitest'
import { aFechaLocal, diasEntre, haceDias, hoyISO } from '../fechas'
import { profesSemilla } from '../mocks/perfiles'
import { profeInventada } from '../test/profeInventada'
import { crearClienteMock } from './mock'

const ID = profeInventada.profe_id
const nuevoCliente = () => crearClienteMock([profeInventada], 0)

describe('tracker de prueba', () => {
  it('arma los pasos con su estado a partir de los datos', async () => {
    const t = await nuevoCliente().obtenerTracker(ID)
    expect(t.pasos.map((p) => p.nombre)).toEqual(profeInventada.pasos.map((p) => p.nombre))
    expect(t.pasos.map((p) => p.estado)).toEqual(['hecho', 'en_curso', 'pendiente', 'pendiente'])
    expect(t.pasos.map((p) => p.orden)).toEqual([1, 2, 3, 4])
    // El paso actual empieza el día en que se completó el anterior.
    expect(t.pasos[1].inicio).toBe(t.pasos[0].fecha_real)
    expect(t.pasos[2].inicio).toBeNull()
  })

  it('el semáforo llega tal cual viene en los datos: el frontend no lo calcula', async () => {
    // La profe inventada lleva 20 días con un rango de 5 a 25 días, y aun así sale "parado"
    // porque así viene en los datos (en la app real lo decide el backend, F2.4).
    const t = await nuevoCliente().obtenerTracker(ID)
    expect(t.voy_bien).toEqual({
      dias_en_paso: 20,
      rango_normal: { desde: 5, hasta: 15 },
      limite_parado: 25,
      estado: 'parado',
    })
  })

  it('da error si el perfil no existe', async () => {
    await expect(nuevoCliente().obtenerTracker('no-existe')).rejects.toThrow('No encontramos ese perfil.')
  })
})

describe('marcar un paso como hecho', () => {
  it('guarda las dos fechas: el día que ocurrió (elegido) y el día que se apuntó (ahora)', async () => {
    const cliente = nuevoCliente()
    const fechaReal = haceDias(3)
    const t = await cliente.marcarPasoHecho(ID, 9002, fechaReal)
    const paso = t.pasos[1]

    expect(paso.estado).toBe('hecho')
    expect(paso.fecha_real).toBe(fechaReal)
    expect(paso.fecha_registro).toMatch(/T\d{2}:\d{2}/) // lleva hora
    expect(aFechaLocal(paso.fecha_registro!)).toBe(hoyISO())
  })

  it('abre el siguiente paso, que empieza el día que ocurrió el anterior', async () => {
    const fechaReal = haceDias(3)
    const t = await nuevoCliente().marcarPasoHecho(ID, 9002, fechaReal)

    expect(t.pasos[2].estado).toBe('en_curso')
    expect(t.pasos[2].inicio).toBe(fechaReal)
    expect(t.voy_bien?.dias_en_paso).toBe(diasEntre(fechaReal, hoyISO()))
    expect(t.voy_bien?.rango_normal).toEqual({ desde: 5, hasta: 15 })
  })

  it('el cambio se queda guardado para la siguiente consulta', async () => {
    const cliente = nuevoCliente()
    await cliente.marcarPasoHecho(ID, 9002, hoyISO())
    const t = await cliente.obtenerTracker(ID)
    expect(t.pasos.filter((p) => p.estado === 'hecho')).toHaveLength(2)
  })

  it('no deja poner una fecha futura', async () => {
    await expect(nuevoCliente().marcarPasoHecho(ID, 9002, haceDias(-1))).rejects.toThrow(
      'La fecha no puede ser futura.',
    )
  })

  it('no deja poner una fecha anterior al inicio del paso', async () => {
    // El paso 2 empezó hace 20 días.
    await expect(nuevoCliente().marcarPasoHecho(ID, 9002, haceDias(21))).rejects.toThrow(
      'La fecha no puede ser anterior al inicio de este paso.',
    )
  })

  it('solo deja marcar el paso en el que estás', async () => {
    const cliente = nuevoCliente()
    await expect(cliente.marcarPasoHecho(ID, 9001, hoyISO())).rejects.toThrow('Solo puedes marcar el paso en el que estás.')
    await expect(cliente.marcarPasoHecho(ID, 9003, hoyISO())).rejects.toThrow('Solo puedes marcar el paso en el que estás.')
    await expect(cliente.marcarPasoHecho(ID, 1234, hoyISO())).rejects.toThrow('Solo puedes marcar el paso en el que estás.')
  })

  it('al terminar el último paso ya no hay paso actual ni "¿Voy bien?"', async () => {
    const cliente = nuevoCliente()
    for (const id of [9002, 9003, 9004]) await cliente.marcarPasoHecho(ID, id, hoyISO())
    const t = await cliente.obtenerTracker(ID)
    expect(t.pasos.every((p) => p.estado === 'hecho')).toBe(true)
    expect(t.voy_bien).toBeNull()
  })
})

describe('documentos y ayuda', () => {
  const fichero = new File(['%PDF-1.4'], 'justificante.pdf', { type: 'application/pdf' })

  it('cada paso trae sus documentos, con el estado de partida de la profe', async () => {
    const t = await nuevoCliente().obtenerTracker(ID)
    expect(t.pasos[0].documentos[0]).toMatchObject({ id: 90011, estado: 'validado', nombre_fichero: 'silbido.pdf' })
    expect(t.pasos[1].documentos[0]).toMatchObject({ id: 90021, estado: 'pendiente', nombre_fichero: null, subido_en: null })
  })

  it('un documento subido queda "subido" (la profe lo ve como "En revisión"), con fecha de subida', async () => {
    const t = await nuevoCliente().subirDocumento(ID, 90021, fichero)
    const doc = t.pasos[1].documentos[0]
    expect(doc).toMatchObject({ nombre_fichero: 'justificante.pdf', estado: 'subido' })
    expect(aFechaLocal(doc.subido_en!)).toBe(hoyISO())
  })

  it('no deja subir documentos de un paso que todavía no toca', async () => {
    await expect(nuevoCliente().subirDocumento(ID, 90031, fichero)).rejects.toThrow('Este documento todavía no toca.')
  })

  it('da error si el documento no existe', async () => {
    await expect(nuevoCliente().subirDocumento(ID, 1, fichero)).rejects.toThrow('Ese documento no existe.')
  })

  it('pedir ayuda avisa con el paso en el que está la profe', async () => {
    const aviso = await nuevoCliente().pedirAyuda(ID)
    expect(aviso).toEqual({ paso_orden: 2, paso_nombre: 'Recoger las llaves del faro', canal: 'email' })
  })

  it('la lista de perfiles de demo saca el total de pasos de los datos', async () => {
    const [perfil] = await nuevoCliente().listarPerfilesDemo()
    expect(perfil).toMatchObject({ total_pasos: 4, paso_actual_orden: 2, paso_actual_nombre: 'Recoger las llaves del faro' })
  })
})

describe('datos de prueba de la app (src/mocks/)', () => {
  it('hay un perfil por programa, cada uno con 6 pasos y un solo paso en curso', async () => {
    const cliente = crearClienteMock(profesSemilla, 0)
    for (const semilla of profesSemilla) {
      const t = await cliente.obtenerTracker(semilla.profe_id)
      expect(t.pasos).toHaveLength(6)
      expect(t.pasos.filter((p) => p.estado === 'en_curso')).toHaveLength(1)
    }
    expect(profesSemilla.map((s) => s.programa).sort()).toEqual(['creche', 'primaria', 'secundaria'])
  })

  it('solo usa códigos inventados DEMO-… (nada del histórico real de data/)', () => {
    for (const s of profesSemilla) expect(s.codigo).toMatch(/^DEMO-/)
  })

  it('los ids de paso no se repiten dentro de una ruta', () => {
    for (const s of profesSemilla) {
      const ids = s.pasos.map((p) => p.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})
