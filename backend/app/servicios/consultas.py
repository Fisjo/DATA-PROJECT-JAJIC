"""Consultas de lectura del panel: lista de profes con inactividad y semáforo, y estadísticas por paso.

"Última interacción" de una profe = el máximo de `profe.ultimo_acceso`, su último `evento.ts` y su
última `interaccion.ts` (sin contar los recordatorios automáticos, que no son actividad suya); si no
hay ninguna, `fecha_alta`. Se calcula en una sola consulta SQL (sin N+1).
"""

import uuid
from dataclasses import dataclass, field
from datetime import date, datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import ajustes
from app.servicios.semaforo import EstadoSemaforo, Historico, Referencia, calcular_semaforo, referencia_paso

# p50/p75/p90 de cada paso con los progreso_paso cerrados de la BBDD (nunca con data/).
# Se descartan los de duración 0 (pasos preconfigurados como hechos en el alta).
SQL_HISTORICO = """
SELECT paso_id,
       count(*)::int AS muestra,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM fin - inicio) / 86400) AS p50,
       percentile_cont(0.75) WITHIN GROUP (ORDER BY extract(epoch FROM fin - inicio) / 86400) AS p75,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY extract(epoch FROM fin - inicio) / 86400) AS p90
FROM progreso_paso
WHERE estado = 'hecho' AND inicio IS NOT NULL AND fin > inicio
GROUP BY paso_id
"""

# Documentos con su profe (solo el código), tipo y paso. {filtro} y {sentido} los pone quien llama.
SQL_DOCUMENTOS = """
SELECT d.id, d.profe_id, p.codigo, d.paso_id, s.nombre AS paso_nombre, t.nombre AS tipo,
       t.descripcion AS tipo_descripcion, d.nombre_fichero, d.estado,
       d.metadatos ->> 'motivo_rechazo' AS motivo_rechazo, d.subido_en
FROM documento d
JOIN profe p ON p.id = d.profe_id
JOIN tipo_documento t ON t.id = d.tipo_documento_id
LEFT JOIN paso s ON s.id = d.paso_id
WHERE {filtro}
ORDER BY d.subido_en {sentido}
LIMIT :limite
"""

_SQL_LISTA = """
WITH ult_evento AS (
    SELECT profe_id, max(ts) AS ts FROM evento GROUP BY profe_id
),
ult_interaccion AS (
    SELECT profe_id, max(ts) AS ts FROM interaccion WHERE canal <> 'recordatorio' GROUP BY profe_id
),
ult_ayuda AS (
    SELECT profe_id, max(ts) AS ts FROM evento WHERE tipo = 'ayuda' GROUP BY profe_id
),
docs_subidos AS (
    SELECT profe_id, count(*)::int AS total FROM documento WHERE estado = 'subido' GROUP BY profe_id
),
total_pasos AS (
    SELECT ruta_id, count(*)::int AS total FROM paso WHERE activo GROUP BY ruta_id
)
SELECT p.id, p.codigo, d.nombre, p.estado, p.fecha_alta,
       pr.id AS programa_id, pr.nombre AS programa, r.id AS ruta_id, r.nombre AS ruta, r.pais,
       coalesce(tp.total, 0) AS total_pasos,
       cur.paso_id, cur.orden AS paso_orden, cur.nombre AS paso_nombre, cur.dias_esperados,
       (now()::date - cur.inicio::date) AS dias_en_paso,
       u.ultima AS ultima_interaccion,
       (now()::date - u.ultima::date) AS dias_sin_interaccion,
       coalesce(ds.total, 0) AS docs_pendientes,
       -- Duda sin responder: pidió ayuda y el equipo no ha hablado con ella desde entonces.
       CASE WHEN ui.ts IS NULL OR ay.ts > ui.ts THEN ay.ts END AS duda_desde,
       c.id AS ciudad_id, c.nombre AS ciudad, c.pais AS ciudad_pais,
       (SELECT array_agg(coalesce(g.estado, 'pendiente') ORDER BY s.orden)
          FROM paso s
          LEFT JOIN progreso_paso g ON g.paso_id = s.id AND g.profe_id = p.id
         WHERE s.ruta_id = p.ruta_id AND s.activo) AS tracker
FROM profe p
JOIN profe_datos_personales d ON d.profe_id = p.id
JOIN ruta r ON r.id = p.ruta_id
JOIN programa pr ON pr.id = r.programa_id
LEFT JOIN total_pasos tp ON tp.ruta_id = r.id
LEFT JOIN ult_evento ue ON ue.profe_id = p.id
LEFT JOIN ult_interaccion ui ON ui.profe_id = p.id
LEFT JOIN ult_ayuda ay ON ay.profe_id = p.id
LEFT JOIN docs_subidos ds ON ds.profe_id = p.id
LEFT JOIN ciudad c ON c.id = CASE WHEN d.en_destino THEN d.ciudad_destino_id ELSE d.ciudad_origen_id END
CROSS JOIN LATERAL (
    SELECT coalesce(greatest(p.ultimo_acceso, ue.ts, ui.ts), p.fecha_alta::timestamptz) AS ultima
) u
LEFT JOIN LATERAL (
    SELECT g.paso_id, s.orden, s.nombre, s.dias_esperados, g.inicio
      FROM progreso_paso g JOIN paso s ON s.id = g.paso_id
     WHERE g.profe_id = p.id AND g.estado = 'en_curso'
     ORDER BY s.orden
     LIMIT 1
) cur ON true
WHERE {filtros}
ORDER BY {orden}
"""

ORDENES = {
    "inactividad": "u.ultima ASC, p.codigo",
    "codigo": "p.codigo",
    "dias_en_paso": "cur.inicio ASC NULLS LAST, p.codigo",
}


@dataclass
class Filtros:
    programa_id: int | None = None
    ruta_id: int | None = None
    paso_id: int | None = None
    estado: str | None = None
    q: str | None = None
    profe_id: uuid.UUID | None = None
    ciudad_id: int | None = None
    orden: str = "inactividad"


@dataclass
class FilaProfe:
    id: uuid.UUID
    codigo: str
    nombre: str
    estado: str
    fecha_alta: date
    programa_id: int
    programa: str
    ruta_id: int
    ruta: str
    pais: str
    total_pasos: int
    paso_id: int | None
    paso_orden: int | None
    paso_nombre: str | None
    dias_esperados: int | None
    dias_en_paso: int | None
    ultima_interaccion: datetime
    dias_sin_interaccion: int
    docs_pendientes: int
    duda_desde: datetime | None
    ciudad_id: int | None
    ciudad: str | None
    ciudad_pais: str | None
    tracker: list[str] = field(default_factory=list)
    semaforo: EstadoSemaforo | None = None
    referencia: Referencia | None = None
    motivos: list[str] = field(default_factory=list)


# Filtros de "necesita atención" de la lista → motivos que incluye cada uno.
ATENCION: dict[str, set[str]] = {
    "todas": {"duda", "documentos", "retraso", "inactiva"},
    "duda": {"duda"},
    "documentos": {"documentos"},
    "retraso": {"retraso", "inactiva"},
}


def motivos_atencion(f: "FilaProfe") -> list[str]:
    """Por qué el equipo tiene que mirar a esta profe, de más a menos urgente. Las bajas no cuentan."""
    if f.estado == "baja":
        return []
    motivos = []
    if f.duda_desde is not None:
        motivos.append("duda")
    if f.docs_pendientes:
        motivos.append("documentos")
    if f.semaforo == EstadoSemaforo.PARADO:
        if f.referencia is not None and f.dias_en_paso is not None and f.dias_en_paso > f.referencia.p90:
            motivos.append("retraso")
        if f.dias_sin_interaccion >= ajustes().dias_inactividad:
            motivos.append("inactiva")
    return motivos


def prioridad(f: "FilaProfe") -> tuple:
    """Primero las dudas (la más antigua antes), luego los documentos y luego las que van con retraso."""
    if "duda" in f.motivos and f.duda_desde is not None:
        return (0, f.duda_desde.timestamp(), f.codigo)
    if "documentos" in f.motivos:
        return (1, -f.docs_pendientes, f.ultima_interaccion.timestamp(), f.codigo)
    if f.motivos:
        return (2, f.ultima_interaccion.timestamp(), f.codigo)
    if f.semaforo == EstadoSemaforo.MAS_LENTO:
        return (3, f.ultima_interaccion.timestamp(), f.codigo)
    return (4, f.ultima_interaccion.timestamp(), f.codigo)


def historico_pasos(db: Session) -> dict[int, Historico]:
    return {
        f["paso_id"]: Historico(p50=f["p50"], p75=f["p75"], p90=f["p90"], muestra=f["muestra"])
        for f in db.execute(text(SQL_HISTORICO)).mappings()
    }


def semaforo_de(
    estado_profe: str,
    paso_id: int | None,
    dias_en_paso: int | None,
    dias_sin_interaccion: int,
    dias_esperados: int | None,
    historico: dict[int, Historico],
) -> tuple[EstadoSemaforo | None, Referencia | None]:
    """El semáforo solo aplica a profes activas con un paso en curso."""
    a = ajustes()
    if paso_id is None:
        return None, None
    ref = referencia_paso(historico.get(paso_id), dias_esperados, a.muestra_minima_historico)
    if estado_profe != "activa" or dias_en_paso is None:
        return None, ref
    return calcular_semaforo(dias_en_paso, dias_sin_interaccion, ref, a.dias_inactividad), ref


def filas_profes(db: Session, filtros: Filtros) -> list[FilaProfe]:
    condiciones = ["true"]
    params: dict[str, object] = {}
    if filtros.programa_id is not None:
        condiciones.append("pr.id = :programa_id")
        params["programa_id"] = filtros.programa_id
    if filtros.ruta_id is not None:
        condiciones.append("r.id = :ruta_id")
        params["ruta_id"] = filtros.ruta_id
    if filtros.paso_id is not None:
        condiciones.append("cur.paso_id = :paso_id")
        params["paso_id"] = filtros.paso_id
    if filtros.estado:
        condiciones.append("p.estado = :estado")
        params["estado"] = filtros.estado
    if filtros.q:
        condiciones.append("(p.codigo ILIKE :q OR d.nombre ILIKE :q)")
        params["q"] = f"%{filtros.q.strip()}%"
    if filtros.profe_id is not None:
        condiciones.append("p.id = :profe_id")
        params["profe_id"] = filtros.profe_id
    if filtros.ciudad_id is not None:
        condiciones.append("c.id = :ciudad_id")
        params["ciudad_id"] = filtros.ciudad_id
    orden = ORDENES.get(filtros.orden, ORDENES["inactividad"])
    sql = _SQL_LISTA.format(filtros=" AND ".join(condiciones), orden=orden)

    historico = historico_pasos(db)
    filas: list[FilaProfe] = []
    for f in db.execute(text(sql), params).mappings():
        fila = FilaProfe(**{k: v for k, v in f.items() if k != "tracker"}, tracker=list(f["tracker"] or []))
        fila.semaforo, fila.referencia = semaforo_de(
            fila.estado,
            fila.paso_id,
            fila.dias_en_paso,
            fila.dias_sin_interaccion,
            fila.dias_esperados,
            historico,
        )
        fila.motivos = motivos_atencion(fila)
        filas.append(fila)
    if filtros.orden == "atencion":
        filas.sort(key=prioridad)
    return filas
