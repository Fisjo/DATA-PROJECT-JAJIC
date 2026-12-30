"""Cuadro de mando del panel y duración real de cada paso frente a `dias_esperados`."""

from collections.abc import Iterable

from fastapi import APIRouter
from sqlalchemy import select, text

from app.catalogos import TEXTO_SEMAFORO
from app.config import ajustes
from app.deps import Db, Usuario
from app.esquemas import (
    Atencion,
    CiudadResumen,
    Contador,
    DuracionesRuta,
    DuracionPaso,
    EtapaViaje,
    Resumen,
    Semaforos,
    ViajeRuta,
)
from app.modelos import Ciudad
from app.routers.admin_profes import fila_out
from app.servicios.consultas import ATENCION, SQL_HISTORICO, FilaProfe, Filtros, filas_profes

router = APIRouter(tags=["resumen"])

PRIORITARIAS = 6


def contar_semaforos(filas: Iterable[FilaProfe]) -> dict[str, int]:
    """Total y reparto por semáforo. El total puede ser mayor que la suma: las no activas no tienen semáforo."""
    c = Semaforos().model_dump()
    for f in filas:
        c["total"] += 1
        if f.semaforo:
            c[f.semaforo.value] += 1
    return c


def _con_motivo(filas: list[FilaProfe], filtro: str) -> int:
    return sum(1 for f in filas if ATENCION[filtro] & set(f.motivos))


@router.get("/resumen", response_model=Resumen)
def resumen(db: Db, usuario: Usuario) -> Resumen:
    # Las bajas no cuentan en ningún número del resumen.
    filas = [f for f in filas_profes(db, Filtros(orden="atencion")) if f.estado != "baja"]
    activas = [f for f in filas if f.estado == "activa"]
    semaforos = contar_semaforos(activas)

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

    viajes = []
    for r in duraciones(db, usuario):
        suyas = [f for f in filas if f.ruta_id == r.ruta_id]
        en_viaje = [f for f in suyas if f.estado == "activa" and f.paso_id is not None]
        viajes.append(
            ViajeRuta(
                ruta_id=r.ruta_id,
                ruta=r.ruta,
                programa=r.programa,
                pais=r.pais,
                en_viaje=len(en_viaje),
                llegadas=sum(1 for f in suyas if f.estado == "llegada"),
                etapas=[
                    EtapaViaje(
                        paso_id=p.paso_id,
                        orden=p.orden,
                        paso=p.paso,
                        dias_esperados=p.dias_esperados,
                        mediana=p.mediana,
                        **contar_semaforos(f for f in en_viaje if f.paso_id == p.paso_id),
                    )
                    for p in r.pasos
                ],
            )
        )

    por_ciudad: dict[int, list[FilaProfe]] = {}
    for f in filas:
        if f.ciudad_id is not None:
            por_ciudad.setdefault(f.ciudad_id, []).append(f)
    ciudades = [
        CiudadResumen(id=c.id, nombre=c.nombre, pais=c.pais, lat=c.lat, lon=c.lon, **contar_semaforos(por_ciudad[c.id]))
        for c in db.scalars(select(Ciudad).where(Ciudad.id.in_(por_ciudad)))
    ]
    ciudades.sort(key=lambda c: (-c.total, c.nombre))

    return Resumen(
        profes_activas=len(activas),
        inactivas=sum(1 for f in activas if f.dias_sin_interaccion >= ajustes().dias_inactividad),
        documentos_pendientes=extra["documentos_pendientes"],
        altas_mes=extra["altas_mes"],
        semaforo=[Contador(clave=k, texto=v, total=semaforos[k]) for k, v in TEXTO_SEMAFORO.items()],
        atencion=Atencion(
            total=_con_motivo(filas, "todas"),
            dudas=_con_motivo(filas, "duda"),
            documentos=_con_motivo(filas, "documentos"),
            retrasadas=_con_motivo(filas, "retraso"),
        ),
        prioritarias=[fila_out(f) for f in _variadas(filas)],
        viajes=viajes,
        ciudades=ciudades,
        sin_ciudad=sum(1 for f in filas if f.ciudad_id is None),
    )


def _variadas(filas: list[FilaProfe]) -> list[FilaProfe]:
    """Las primeras de cada motivo por turnos, para que un motivo con muchas no tape a los demás."""
    colas = [[f for f in filas if ATENCION[m] & set(f.motivos)] for m in ("duda", "documentos", "retraso")]
    elegidas: list[FilaProfe] = []
    for turno in range(PRIORITARIAS):
        for cola in colas:
            if turno < len(cola) and cola[turno] not in elegidas:
                elegidas.append(cola[turno])
    return elegidas[:PRIORITARIAS]


@router.get("/metricas/duraciones", response_model=list[DuracionesRuta])
def duraciones(db: Db, _: Usuario) -> list[DuracionesRuta]:
    """Mediana y p90 reales (pasos cerrados de la BBDD, nunca data/) frente a `dias_esperados`."""
    filas = db.execute(
        text(
            f"""WITH h AS ({SQL_HISTORICO})
                SELECT r.id AS ruta_id, r.nombre AS ruta, pr.nombre AS programa, r.pais,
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
            DuracionesRuta(ruta_id=f["ruta_id"], ruta=f["ruta"], programa=f["programa"], pais=f["pais"], pasos=[]),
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
