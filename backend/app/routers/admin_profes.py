"""Profes en el panel: lista por inactividad, ficha, acciones del admin, interacciones y recordatorios."""

import csv
import io
import logging
import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError

from app.catalogos import CATEGORIAS_INTERACCION, TEXTO_CANAL, TEXTO_COMPLETADO_POR, TEXTO_ESTADO_PROFE
from app.config import ajustes
from app.deps import Db, Usuario
from app.esquemas import (
    DatosPersonales,
    DocumentoOut,
    ElementoHistorial,
    FichaProfe,
    InteraccionIn,
    Mensaje,
    PaginaProfes,
    PasoProgreso,
    ProfeFila,
    ProfePatch,
    RecordatoriosIn,
    RecordatoriosOut,
    Referencia,
)
from app.modelos import Evento, Interaccion, Profe, ProfeDatosPersonales
from app.servicios import email
from app.servicios.ciudades import comprobar_ciudades
from app.servicios.consultas import ATENCION, SQL_DOCUMENTOS, FilaProfe, Filtros, filas_profes, historico_pasos
from app.servicios.progreso import ErrorProgreso, marcar_hecho
from app.servicios.semaforo import referencia_paso

router = APIRouter(prefix="/profes", tags=["profes"])
log = logging.getLogger("profes.api")

Semaforo = Literal["normal", "mas_lento", "parado"]
FiltroAtencion = Literal["todas", "duda", "documentos", "retraso"]


def _filtros(
    programa: int | None,
    ruta: int | None,
    paso: int | None,
    estado: str | None,
    q: str | None,
    orden: str,
    ciudad: int | None,
) -> Filtros:
    return Filtros(
        programa_id=programa,
        ruta_id=ruta,
        paso_id=paso,
        estado=estado or None,
        q=q or None,
        orden=orden,
        ciudad_id=ciudad,
    )


def _filtrar(filas: list[FilaProfe], semaforo: str | None, atencion: str | None) -> list[FilaProfe]:
    if semaforo:
        filas = [f for f in filas if f.semaforo == semaforo]
    if atencion:
        filas = [f for f in filas if ATENCION[atencion] & set(f.motivos)]
    return filas


def fila_out(f: FilaProfe) -> ProfeFila:
    return ProfeFila(
        id=f.id,
        codigo=f.codigo,
        nombre=f.nombre,
        estado=f.estado,
        programa=f.programa,
        ruta_id=f.ruta_id,
        ruta=f.ruta,
        paso_id=f.paso_id,
        paso_orden=f.paso_orden,
        paso_nombre=f.paso_nombre,
        total_pasos=f.total_pasos,
        dias_en_paso=f.dias_en_paso,
        ultima_interaccion=f.ultima_interaccion,
        dias_sin_interaccion=f.dias_sin_interaccion,
        semaforo=f.semaforo.value if f.semaforo else None,
        tracker=f.tracker,
        motivos=f.motivos,
        docs_pendientes=f.docs_pendientes,
        duda_desde=f.duda_desde,
        ciudad=f.ciudad,
        ciudad_pais=f.ciudad_pais,
    )


@router.get("", response_model=PaginaProfes)
def listar_profes(
    db: Db,
    _: Usuario,
    orden: Literal["atencion", "inactividad", "codigo", "dias_en_paso"] = "inactividad",
    programa: int | None = None,
    ruta: int | None = None,
    paso: int | None = None,
    semaforo: Semaforo | None = None,
    atencion: FiltroAtencion | None = None,
    ciudad: int | None = None,
    estado: Literal["activa", "pausada", "llegada", "baja"] | None = None,
    q: Annotated[str | None, Query(max_length=80)] = None,
    pagina: Annotated[int, Query(ge=1)] = 1,
    por_pagina: Annotated[int, Query(ge=1, le=200)] = 25,
) -> PaginaProfes:
    """Por defecto, de más a menos tiempo desde la última interacción."""
    filas = _filtrar(filas_profes(db, _filtros(programa, ruta, paso, estado, q, orden, ciudad)), semaforo, atencion)
    inicio = (pagina - 1) * por_pagina
    return PaginaProfes(
        total=len(filas),
        pagina=pagina,
        por_pagina=por_pagina,
        profes=[fila_out(f) for f in filas[inicio : inicio + por_pagina]],
    )


@router.get("/export.csv")
def exportar_csv(
    db: Db,
    _: Usuario,
    programa: int | None = None,
    ruta: int | None = None,
    paso: int | None = None,
    semaforo: Semaforo | None = None,
    atencion: FiltroAtencion | None = None,
    ciudad: int | None = None,
    estado: Literal["activa", "pausada", "llegada", "baja"] | None = None,
) -> StreamingResponse:
    """CSV seudonimizado: solo código de profe, sin nombre, email ni teléfono (R1).

    No admite búsqueda por nombre (`q`) para que el fichero no dependa de datos personales.
    """
    filtros = _filtros(programa, ruta, paso, estado, None, "inactividad", ciudad)
    filas = _filtrar(filas_profes(db, filtros), semaforo, atencion)
    salida = io.StringIO()
    w = csv.writer(salida)
    w.writerow(
        [
            "codigo",
            "programa",
            "estado",
            "paso_orden",
            "paso",
            "dias_en_paso",
            "dias_sin_interaccion",
            "semaforo",
        ]
    )
    for f in filas:
        w.writerow(
            [
                f.codigo,
                f.programa,
                f.estado,
                f.paso_orden or "",
                f.paso_nombre or "",
                "" if f.dias_en_paso is None else f.dias_en_paso,
                f.dias_sin_interaccion,
                f.semaforo.value if f.semaforo else "",
            ]
        )
    nombre = f"profes-{datetime.now(UTC):%Y%m%d}.csv"
    return StreamingResponse(
        iter(["\ufeff" + salida.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )


def _profe_o_404(db: Db, profe_id: uuid.UUID) -> Profe:
    profe = db.get(Profe, profe_id)
    if profe is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa profe.")
    return profe


_SQL_PASOS = """
SELECT s.id AS paso_id, s.orden, s.nombre, s.activo, s.requiere_documento, s.dias_esperados,
       coalesce(g.estado, 'pendiente') AS estado, g.inicio, g.fin, g.completado_por,
       CASE WHEN g.inicio IS NULL THEN NULL
            ELSE (coalesce(g.fin, now())::date - g.inicio::date) END AS dias
FROM paso s
LEFT JOIN progreso_paso g ON g.paso_id = s.id AND g.profe_id = :profe_id
WHERE s.ruta_id = :ruta_id AND (s.activo OR g.profe_id IS NOT NULL)
ORDER BY s.activo DESC, s.orden
"""

_TEXTO_EVENTO = {
    "login": "Entró en la app",
    "doc_subido": "Subió un documento",
    "ayuda": "Pidió ayuda",
    "alta": "Alta en el panel",
}


def _texto_evento(tipo: str, payload: dict, pasos: dict[int, str]) -> str:
    paso = pasos.get(payload.get("paso_id")) if isinstance(payload.get("paso_id"), int) else None
    if tipo == "paso_hecho":
        por = TEXTO_COMPLETADO_POR.get(payload.get("completado_por", ""), "")
        return f"Paso «{paso or '—'}» hecho" + (f" (marcado por {por})" if por else "")
    if tipo == "estado":
        de = TEXTO_ESTADO_PROFE.get(payload.get("de", ""), payload.get("de", ""))
        a = TEXTO_ESTADO_PROFE.get(payload.get("a", ""), payload.get("a", ""))
        return f"Estado cambiado: {de} → {a}"
    if tipo == "doc_revisado":
        return "Documento " + ("validado" if payload.get("estado") == "validado" else "rechazado")
    if tipo == "doc_subido" and payload.get("tipo"):
        return f"Subió un documento ({payload['tipo']})"
    if tipo == "ayuda" and paso:
        return f"Pidió ayuda en «{paso}»"
    return _TEXTO_EVENTO.get(tipo, tipo)


@router.get("/{profe_id}", response_model=FichaProfe)
def ficha_profe(profe_id: uuid.UUID, db: Db, _: Usuario) -> FichaProfe:
    profe = _profe_o_404(db, profe_id)
    filas = filas_profes(db, Filtros(profe_id=profe_id))
    if not filas:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa profe.")
    fila = filas[0]
    historico = historico_pasos(db)
    a = ajustes()

    pasos = []
    nombres_paso: dict[int, str] = {}
    for p in db.execute(text(_SQL_PASOS), {"profe_id": profe_id, "ruta_id": profe.ruta_id}).mappings():
        nombres_paso[p["paso_id"]] = p["nombre"]
        ref = referencia_paso(historico.get(p["paso_id"]), p["dias_esperados"], a.muestra_minima_historico)
        pasos.append(
            PasoProgreso(
                **p,
                referencia=Referencia(p50=ref.p50, p75=ref.p75, p90=ref.p90, fuente=ref.fuente) if ref else None,
            )
        )

    documentos = [
        DocumentoOut(**d)
        for d in db.execute(
            text(SQL_DOCUMENTOS.format(filtro="d.profe_id = :profe_id", sentido="DESC")),
            {"profe_id": profe_id, "limite": 200},
        ).mappings()
    ]

    historial: list[ElementoHistorial] = []
    for ev in db.scalars(select(Evento).where(Evento.profe_id == profe_id).order_by(Evento.ts.desc()).limit(200)):
        historial.append(
            ElementoHistorial(
                clase="evento", tipo=ev.tipo, texto=_texto_evento(ev.tipo, ev.payload, nombres_paso), ts=ev.ts
            )
        )
    for it in db.execute(
        text(
            """SELECT i.canal, i.resumen, i.ts, u.email AS autor
               FROM interaccion i LEFT JOIN usuario_equipo u ON u.id = i.usuario_id
               WHERE i.profe_id = :profe_id ORDER BY i.ts DESC LIMIT 200"""
        ),
        {"profe_id": profe_id},
    ).mappings():
        historial.append(
            ElementoHistorial(
                clase="interaccion",
                tipo=it["canal"],
                texto=f"{TEXTO_CANAL.get(it['canal'], it['canal'])}: {it['resumen'] or 'sin resumen'}",
                ts=it["ts"],
                autor=it["autor"] or "automático",
            )
        )
    historial.sort(key=lambda h: h.ts, reverse=True)

    d = profe.datos
    return FichaProfe(
        id=profe.id,
        codigo=profe.codigo,
        estado=profe.estado,
        fecha_alta=profe.fecha_alta,
        programa=fila.programa,
        ruta_id=fila.ruta_id,
        ruta=fila.ruta,
        pais=fila.pais,
        semaforo=fila.semaforo.value if fila.semaforo else None,
        dias_en_paso=fila.dias_en_paso,
        dias_sin_interaccion=fila.dias_sin_interaccion,
        ultima_interaccion=fila.ultima_interaccion,
        motivos=fila.motivos,
        duda_desde=fila.duda_desde,
        ciudad=fila.ciudad,
        ciudad_pais=fila.ciudad_pais,
        pasos=pasos,
        documentos=documentos,
        historial=historial[:200],
        datos_personales=DatosPersonales(
            nombre=d.nombre,
            email=d.email,
            telefono=d.telefono,
            formulario_inicial=d.formulario_inicial or {},
            notas_llamada=d.notas_llamada,
            ciudad_origen_id=d.ciudad_origen_id,
            ciudad_destino_id=d.ciudad_destino_id,
            en_destino=d.en_destino,
        ),
    )


@router.patch("/{profe_id}", response_model=Mensaje)
def editar_profe(profe_id: uuid.UUID, cambios: ProfePatch, db: Db, _: Usuario) -> Mensaje:
    profe = _profe_o_404(db, profe_id)
    datos: ProfeDatosPersonales = profe.datos
    ahora = datetime.now(UTC)
    valores = cambios.model_dump(exclude_unset=True)
    if "estado" in valores and valores["estado"] and valores["estado"] != profe.estado:
        db.add(
            Evento(
                profe_id=profe.id,
                tipo="estado",
                payload={"de": profe.estado, "a": valores["estado"]},
                ts=ahora,
            )
        )
        profe.estado = valores["estado"]
        if profe.estado == "llegada":
            datos.en_destino = True
    comprobar_ciudades(db, valores.get("ciudad_origen_id"), valores.get("ciudad_destino_id"))
    for campo in ("ciudad_origen_id", "ciudad_destino_id"):
        if campo in valores:
            setattr(datos, campo, valores[campo])
    if valores.get("en_destino") is not None:
        datos.en_destino = valores["en_destino"]
    for campo in ("nombre", "email", "telefono", "formulario_inicial", "notas_llamada"):
        if campo in valores:
            if campo in ("nombre", "email") and not valores[campo]:
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"El campo {campo} no puede quedar vacío.")
            setattr(datos, campo, str(valores[campo]) if campo == "email" else valores[campo])
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay otra profe con ese email.") from e
    return Mensaje(mensaje="Cambios guardados.")


@router.post("/{profe_id}/pasos/{paso_id}/hecho", response_model=Mensaje)
def marcar_paso_hecho(profe_id: uuid.UUID, paso_id: int, db: Db, _: Usuario) -> Mensaje:
    profe = _profe_o_404(db, profe_id)
    try:
        marcar_hecho(db, profe, paso_id, por="admin", ahora=datetime.now(UTC))
    except ErrorProgreso as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, str(e)) from e
    db.commit()
    return Mensaje(mensaje="Paso marcado como hecho.")


@router.post("/{profe_id}/interacciones", response_model=Mensaje, status_code=status.HTTP_201_CREATED)
def registrar_interaccion(profe_id: uuid.UUID, datos: InteraccionIn, db: Db, usuario: Usuario) -> Mensaje:
    _profe_o_404(db, profe_id)
    categoria = CATEGORIAS_INTERACCION.get(datos.categoria)
    if categoria is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Elige una categoría de la lista.")
    resumen = f"{categoria} · {datos.nota}" if datos.nota else categoria
    db.add(Interaccion(profe_id=profe_id, usuario_id=usuario.id, canal=datos.canal, resumen=resumen))
    db.commit()
    return Mensaje(mensaje="Interacción registrada.")


recordatorios = APIRouter(tags=["profes"])


@recordatorios.post("/recordatorios", response_model=RecordatoriosOut)
def enviar_recordatorios(datos: RecordatoriosIn, db: Db, usuario: Usuario) -> RecordatoriosOut:
    """Recordatorio a las profes activas sin interacción desde hace `dias_minimos` (o a las indicadas).

    En local el email es un mock que escribe en consola solo el código de la profe (sin PII).
    """
    filas = [f for f in filas_profes(db, Filtros(estado="activa")) if f.dias_sin_interaccion >= datos.dias_minimos]
    if datos.profe_ids is not None:
        elegidas = set(datos.profe_ids)
        filas = [f for f in filas if f.id in elegidas]
    for f in filas:
        email.enviar_recordatorio(f.codigo, f.dias_sin_interaccion)
        db.add(
            Interaccion(
                profe_id=f.id,
                usuario_id=usuario.id,
                canal="recordatorio",
                resumen=f"Recordatorio de inactividad ({f.dias_sin_interaccion} días)",
            )
        )
    db.commit()
    return RecordatoriosOut(enviados=len(filas), codigos=[f.codigo for f in filas])
