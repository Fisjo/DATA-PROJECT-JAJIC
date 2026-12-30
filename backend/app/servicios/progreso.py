"""Cambios en el progreso de una profe: marcar pasos como hechos y abrir el siguiente.

Cada acción deja un `evento` cuyo payload solo lleva ids y categorías, nunca datos personales (R1).
"""

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modelos import Evento, Paso, Profe, ProgresoPaso

# Hito del catálogo que indica que la profe ya está en el país de destino.
HITO_LLEGADA = "llega_a_irlanda"


class ErrorProgreso(ValueError):
    pass


def pasos_activos(db: Session, ruta_id: int) -> list[Paso]:
    return list(db.scalars(select(Paso).where(Paso.ruta_id == ruta_id, Paso.activo).order_by(Paso.orden)))


def _progresos(db: Session, profe_id: uuid.UUID) -> dict[int, ProgresoPaso]:
    return {g.paso_id: g for g in db.scalars(select(ProgresoPaso).where(ProgresoPaso.profe_id == profe_id))}


def abrir_siguiente(db: Session, profe: Profe, ahora: datetime) -> Paso | None:
    """Si la profe no tiene ningún paso en curso, abre el primer paso activo que no esté hecho."""
    progresos = _progresos(db, profe.id)
    if any(g.estado == "en_curso" for g in progresos.values()):
        return None
    for paso in pasos_activos(db, profe.ruta_id):
        g = progresos.get(paso.id)
        if g is None:
            db.add(ProgresoPaso(profe_id=profe.id, paso_id=paso.id, estado="en_curso", inicio=ahora))
            return paso
        if g.estado == "pendiente":
            g.estado, g.inicio = "en_curso", ahora
            return paso
    return None


def marcar_hecho(db: Session, profe: Profe, paso_id: int, por: str, ahora: datetime) -> None:
    """Cierra el paso (`fin`), abre el siguiente y registra el evento `paso_hecho`."""
    paso = db.get(Paso, paso_id)
    if paso is None or paso.ruta_id != profe.ruta_id:
        raise ErrorProgreso("Ese paso no pertenece a la ruta de la profe.")
    g = db.get(ProgresoPaso, (profe.id, paso_id))
    if g is not None and g.estado == "hecho":
        raise ErrorProgreso("Ese paso ya está hecho.")
    if g is None:
        g = ProgresoPaso(profe_id=profe.id, paso_id=paso_id)
        db.add(g)
    g.inicio = g.inicio or ahora
    g.estado, g.fin, g.completado_por = "hecho", ahora, por
    if paso.hito_codigo == HITO_LLEGADA and profe.datos is not None:
        profe.datos.en_destino = True
    db.flush()
    abrir_siguiente(db, profe, ahora)
    db.add(
        Evento(
            profe_id=profe.id,
            tipo="paso_hecho",
            payload={"paso_id": paso_id, "completado_por": por},
            ts=ahora,
        )
    )
