"""Bandeja de documentos por revisar y descarga con URL firmada temporal."""

import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text

from app.config import ajustes
from app.deps import Db, Usuario
from app.esquemas import DocumentoOut, DocumentoPatch, Mensaje, UrlFirmada
from app.modelos import Documento, Evento, Profe, ProgresoPaso
from app.servicios.consultas import SQL_DOCUMENTOS
from app.servicios.progreso import marcar_hecho
from app.servicios.storage import Storage, get_storage

router = APIRouter(prefix="/documentos", tags=["documentos"])


@router.get("", response_model=list[DocumentoOut])
def listar_documentos(
    db: Db,
    _: Usuario,
    estado: Literal["subido", "validado", "rechazado"] = "subido",
    limite: Annotated[int, Query(ge=1, le=500)] = 200,
) -> list[DocumentoOut]:
    """Por defecto, los pendientes de revisar (estado `subido`), los más antiguos primero."""
    sql = SQL_DOCUMENTOS.format(filtro="d.estado = :estado", sentido="ASC" if estado == "subido" else "DESC")
    return [DocumentoOut(**d) for d in db.execute(text(sql), {"estado": estado, "limite": limite}).mappings()]


def _documento_o_404(db: Db, documento_id: uuid.UUID) -> Documento:
    doc = db.get(Documento, documento_id)
    if doc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe ese documento.")
    return doc


@router.patch("/{documento_id}", response_model=Mensaje)
def revisar_documento(documento_id: uuid.UUID, datos: DocumentoPatch, db: Db, _: Usuario) -> Mensaje:
    """Validar o rechazar. Si el documento completa un paso, al validarlo se cierra el paso."""
    doc = _documento_o_404(db, documento_id)
    if doc.estado != "subido":
        raise HTTPException(status.HTTP_409_CONFLICT, "Este documento ya está revisado.")
    if datos.estado == "rechazado" and not datos.motivo:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Indica el motivo del rechazo para que la profe sepa qué cambiar.",
        )
    ahora = datetime.now(UTC)
    doc.estado = datos.estado
    if datos.estado == "rechazado":
        doc.metadatos = {**(doc.metadatos or {}), "motivo_rechazo": datos.motivo}
    db.add(
        Evento(
            profe_id=doc.profe_id,
            tipo="doc_revisado",
            payload={"documento_id": str(doc.id), "estado": datos.estado, "paso_id": doc.paso_id},
            ts=ahora,
        )
    )
    mensaje = "Documento rechazado." if datos.estado == "rechazado" else "Documento validado."
    if datos.estado == "validado" and doc.paso_id is not None:
        g = db.get(ProgresoPaso, (doc.profe_id, doc.paso_id))
        if g is None or g.estado != "hecho":
            marcar_hecho(db, db.get(Profe, doc.profe_id), doc.paso_id, por="documento", ahora=ahora)
            mensaje = "Documento validado: el paso queda completado."
    db.commit()
    return Mensaje(mensaje=mensaje)


@router.get("/{documento_id}/url", response_model=UrlFirmada)
def url_documento(
    documento_id: uuid.UUID, db: Db, _: Usuario, storage: Annotated[Storage, Depends(get_storage)]
) -> UrlFirmada:
    """URL firmada y temporal: el bucket es privado."""
    doc = _documento_o_404(db, documento_id)
    segundos = ajustes().url_firmada_segundos
    return UrlFirmada(
        url=storage.url_firmada(doc.storage_path, segundos, doc.nombre_fichero), expira_en_segundos=segundos
    )
