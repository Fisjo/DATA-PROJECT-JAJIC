"""Catálogo de ciudades: de dónde sale y a dónde va cada profe."""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos import Ciudad


def comprobar_ciudades(db: Session, *ids: int | None) -> None:
    """422 si alguna de las ciudades indicadas no está en el catálogo."""
    pedidas = {i for i in ids if i is not None}
    if pedidas and db.scalar(select(func.count()).where(Ciudad.id.in_(pedidas))) != len(pedidas):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Elige una ciudad de la lista.")
