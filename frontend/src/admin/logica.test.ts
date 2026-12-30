import { describe, expect, it } from 'vitest'
import type { CampoPerfil, EtapaViaje, PasoCurso } from '../api/tiposAdmin'
import { duracionTexto, etapaNueva, etapasDesde, falta, mover, pasosParaApi } from './curso'
import { agruparAccesos } from './historial'
import { CONTORNOS, situar } from './mapa'
import { conValor, extras, papelesPendientes, respuesta } from './perfil'
import { arcos, etapaAtascada, puntosViaje, radio, trazado } from './viaje'

const etapa = (paso_id: number, normal: number, mas_lento: number, parado: number): EtapaViaje => ({
  paso_id,
  orden: paso_id,
  paso: `Etapa ${paso_id}`,
  dias_esperados: 10,
  mediana: null,
  total: normal + mas_lento + parado,
  normal,
  mas_lento,
  parado,
})

describe('viaje', () => {
  it('los arcos cubren el aro entero, sin los estados vacíos', () => {
    const a = arcos(etapa(1, 3, 0, 1))
    expect(a.map((x) => x.estado)).toEqual(['normal', 'parado'])
    expect(a[1].inicio + a[1].tam).toBeCloseTo(1)
    expect(arcos(etapa(1, 0, 0, 0))).toEqual([])
  })
  it('destaca la etapa con más profes paradas, no la que más tiene', () => {
    expect(etapaAtascada([etapa(1, 20, 0, 1), etapa(2, 0, 0, 5)])?.paso_id).toBe(2)
    expect(etapaAtascada([])).toBeNull()
  })
  it('vale para cualquier número de etapas', () => {
    expect(puntosViaje(9)).toHaveLength(9)
    expect(trazado(puntosViaje(3)).match(/C/g)).toHaveLength(2)
    expect(radio(0, 0)).toBeGreaterThan(0)
    expect(radio(5, 20)).toBeLessThan(radio(20, 20))
  })
})

describe('mapa', () => {
  it('sitúa las ciudades dentro de su país y deja fuera las que no caben', () => {
    const { IE, ES } = CONTORNOS
    const dublin = situar(IE, 53.35, -6.26)!
    const galway = situar(IE, 53.27, -9.05)!
    expect(dublin.x).toBeGreaterThan(galway.x)
    expect(dublin.x).toBeLessThan(IE.ancho)
    expect(situar(ES, 28.12, -15.43)).toBeNull() // Las Palmas: solo en la lista
  })
})

describe('perfil', () => {
  const campos: CampoPerfil[] = [
    { clave: 'nivel', texto: 'Nivel', seccion: 'Inglés', tipo: 'opcion', opciones: [{ clave: 'C1', texto: 'C1 (avanzado)' }], programas: [] },
  ]
  it('guarda y borra respuestas sin tocar el original', () => {
    const v = { nivel: 'C1' }
    expect(conValor(v, 'zona', 'Cork')).toEqual({ nivel: 'C1', zona: 'Cork' })
    expect(conValor(v, 'nivel', undefined)).toEqual({})
    expect(conValor(v, 'nivel', [])).toEqual({})
    expect(v).toEqual({ nivel: 'C1' })
  })
  it('conserva los datos que no son de ninguna pregunta', () => {
    expect(extras({ nivel: 'C1', papeles: {}, universidad: 'X' }, campos)).toEqual([['universidad', 'X']])
  })
  it('solo cuenta como pendientes los papeles contestados', () => {
    const papeles = ['titulo', 'notas', 'cv'].map((clave) => ({ clave, texto: clave }))
    const v = { papeles: { titulo: 'tiene', notas: 'en_tramite' } }
    expect(papelesPendientes(v, papeles).map((p) => p.clave)).toEqual(['notas'])
  })
  it('traduce la respuesta a texto', () => {
    expect(respuesta(campos, { nivel: 'C1' }, 'nivel')).toBe('C1 (avanzado)')
    expect(respuesta(campos, {}, 'nivel')).toBeNull()
  })
})

describe('creador de cursos', () => {
  const paso = (id: number, activo: boolean): PasoCurso => ({
    id,
    ruta_id: 1,
    orden: id,
    nombre: `Paso ${id}`,
    descripcion: null,
    dias_esperados: 5,
    requiere_documento: true,
    hito_codigo: null,
    activo,
    con_progreso: 0,
    recursos: [{ id: 1, paso_id: id, tipo: 'material', titulo: 'PDF', url: null, embed: null, es_fichero: true }],
  })
  it('parte de otro curso sin las etapas archivadas ni los ficheros', () => {
    const es = etapasDesde([paso(1, true), paso(2, false)])
    expect(es.map((e) => e.nombre)).toEqual(['Paso 1'])
    expect(pasosParaApi(es)[0]).toMatchObject({ nombre: 'Paso 1', dias_esperados: 5, requiere_documento: true, copiar_recursos_de: null })
  })
  it('mueve etapas en los dos sentidos', () => {
    expect(mover(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(mover(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
  })
  it('dice qué falta', () => {
    expect(falta('', 'x', 'IE', [etapaNueva('a')])).toMatch(/tipo de profe/)
    expect(falta('Crèche', 'x', 'I', [etapaNueva('a')])).toMatch(/país/)
    expect(falta('Crèche', 'x', 'IE', [])).toMatch(/etapa/)
    expect(falta('Crèche', 'x', 'IE', [etapaNueva(' ')])).toMatch(/sin nombre/)
    expect(falta('Crèche', 'x', 'IE', [etapaNueva('a')])).toBeNull()
  })
  it('resume la duración', () => {
    expect(duracionTexto(20)).toBe('20 días')
    expect(duracionTexto(95)).toBe('unos 3 meses')
  })
})

describe('historial', () => {
  it('junta los accesos seguidos y deja el resto igual', () => {
    const e = (tipo: string, ts: string) => ({ clase: 'evento' as const, tipo, texto: tipo, ts, autor: null })
    const g = agruparAccesos([e('login', '3'), e('login', '2'), e('ayuda', '1'), e('login', '0')])
    expect(g.map((x) => [x.h.tipo, x.h.ts, x.veces])).toEqual([
      ['login', '3', 2],
      ['ayuda', '1', 1],
      ['login', '0', 1],
    ])
  })
})
