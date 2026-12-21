"""Cuadro de mando del panel y duración real de cada paso frente a `dias_esperados`."""

from collections import Counter

from fastapi import APIRouter
from sqlalchemy import text

from app.catalogos import TEXTO_SEMAFORO
from app.config import ajustes
from app.deps import Db, Usuario
from app.esquemas import Contador, DuracionesRuta, DuracionPaso, PasoContador, Resumen
from app.servicios.consultas import SQL_HISTORICO, Filtros, filas_profes

router = APIRouter(tags=["resumen"])


@router.get("/resumen", response_model=Resumen)
def resumen(db: Db, _: Usuario) -> Resumen:
    activas = filas_profes(db, Filtros(estado="activa"))
    a = ajustes()

    programas = Counter(f.programa for f in activas)
    pasos = Counter((f.ruta, f.paso_orden, f.paso_nombre) for f in activas if f.paso_id is not None)
    semaforo = Counter(f.semaforo.value for f in activas if f.semaforo)

    extra = (
        db.execute(
            text(
                """SELECT (SELECT count(*) FROM documento WHERE estado = 'subido')::int AS documentos_pendientes,
                      (SELECT count(*) FROM profe
                        WHERE fecha_alta >= date_trunc('month', now())::date)::int AS altas_mes"""
            )
        )
        .mappings()
        .one()
    )
    nombres_programa = [n for (n,) in db.execute(text("SELECT nombre FROM programa ORDER BY id"))]

    return Resumen(
        profes_activas=len(activas),
        inactivas=sum(1 for f in activas if f.dias_sin_interaccion >= a.dias_inactividad),
        documentos_pendientes=extra["documentos_pendientes"],
        altas_mes=extra["altas_mes"],
        por_programa=[Contador(clave=n, texto=n, total=programas.get(n, 0)) for n in nombres_programa],
        por_paso=[
            PasoContador(ruta=ruta, orden=orden, paso=paso, total=total)
            for (ruta, orden, paso), total in sorted(pasos.items(), key=lambda x: (x[0][0], x[0][1]))
        ],
        semaforo=[Contador(clave=k, texto=v, total=semaforo.get(k, 0)) for k, v in TEXTO_SEMAFORO.items()],
    )


@router.get("/metricas/duraciones", response_model=list[DuracionesRuta])
def duraciones(db: Db, _: Usuario) -> list[DuracionesRuta]:
    """Mediana y p90 reales (pasos cerrados de la BBDD, nunca data/) frente a `dias_esperados`."""
    filas = db.execute(
        text(
            f"""WITH h AS ({SQL_HISTORICO})
                SELECT r.id AS ruta_id, r.nombre AS ruta, pr.nombre AS programa,
                       s.id AS paso_id, s.orden, s.nombre AS paso, s.dias_esperados,
                       coalesce(h.muestra, 0) AS muestra, h.p50 AS mediana, h.p90
                FROM ruta r
                JOIN programa pr ON pr.id = r.programa_id
                JOIN paso s ON s.ruta_id = r.id AND s.activo
                LEFT JOIN h ON h.paso_id = s.id
                ORDER BY r.programa_id, r.id, s.orden"""
        )
    ).mappings()
    rutas: dict[int, DuracionesRuta] = {}
    for f in filas:
        ruta = rutas.setdefault(
            f["ruta_id"],
            DuracionesRuta(ruta_id=f["ruta_id"], ruta=f["ruta"], programa=f["programa"], pasos=[]),
        )
        ruta.pasos.append(
            DuracionPaso(
                paso_id=f["paso_id"],
                orden=f["orden"],
                paso=f["paso"],
                dias_esperados=f["dias_esperados"],
                muestra=f["muestra"],
                mediana=round(f["mediana"], 1) if f["mediana"] is not None else None,
                p90=round(f["p90"], 1) if f["p90"] is not None else None,
            )
        )
    return list(rutas.values())
