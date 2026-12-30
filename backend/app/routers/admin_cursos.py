"""Editor de cursos: programas → rutas → pasos → recursos. Todo sale de la BBDD (R5).

Un paso con progreso nunca se borra: se archiva (`activo = false`). Los pasos activos de una ruta
tienen siempre órdenes 1..n sin huecos ni duplicados (el esquema no lo impide; lo cuida la API).
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from app.catalogos import CAMPOS_PERFIL, CATEGORIAS_INTERACCION
from app.config import ajustes
from app.deps import Db, Usuario
from app.esquemas import (
    CiudadOut,
    ConfigPanel,
    CursoIn,
    Mensaje,
    Opcion,
    PasoIn,
    PasoOut,
    PasoPatch,
    ProgramaIn,
    ProgramaOut,
    RecursoIn,
    RecursoOut,
    RecursoPatch,
    ReordenarIn,
    RutaIn,
    RutaOut,
    RutaPatch,
    UrlFirmada,
)
from app.modelos import Ciudad, Documento, Paso, Programa, ProgresoPaso, Recurso, Ruta, TipoDocumento
from app.servicios.ficheros import FicheroNoValido, nombre_seguro, validar_fichero
from app.servicios.storage import Storage, get_storage
from app.servicios.vimeo import ErrorVimeo, UrlVimeoNoValida, es_video, subir_a_vimeo, validar_url_vimeo

router = APIRouter(tags=["cursos"])
StorageDep = Annotated[Storage, Depends(get_storage)]


@router.get("/config", response_model=ConfigPanel)
def config_panel(db: Db, _: Usuario) -> ConfigPanel:
    a = ajustes()
    return ConfigPanel(
        vimeo_subida=a.vimeo_activo,
        max_fichero_mb=a.max_fichero_mb,
        categorias_interaccion=[Opcion(clave=k, texto=v) for k, v in CATEGORIAS_INTERACCION.items()],
        dias_inactividad=a.dias_inactividad,
        campos_perfil=CAMPOS_PERFIL,
        papeles=[
            Opcion(clave=t.nombre, texto=t.descripcion or t.nombre)
            for t in db.scalars(select(TipoDocumento).where(TipoDocumento.nombre != "otro").order_by(TipoDocumento.id))
        ],
    )


@router.get("/ciudades", response_model=list[CiudadOut])
def listar_ciudades(db: Db, _: Usuario) -> list[CiudadOut]:
    return [
        CiudadOut(id=c.id, nombre=c.nombre, pais=c.pais, lat=c.lat, lon=c.lon)
        for c in db.scalars(select(Ciudad).order_by(Ciudad.pais, Ciudad.nombre))
    ]


# ---------- Programas ----------


@router.get("/programas", response_model=list[ProgramaOut])
def listar_programas(db: Db, _: Usuario) -> list[ProgramaOut]:
    return [ProgramaOut(id=p.id, nombre=p.nombre) for p in db.scalars(select(Programa).order_by(Programa.id))]


@router.post("/programas", response_model=ProgramaOut, status_code=status.HTTP_201_CREATED)
def crear_programa(datos: ProgramaIn, db: Db, _: Usuario) -> ProgramaOut:
    p = Programa(nombre=datos.nombre)
    db.add(p)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un programa con ese nombre.") from e
    return ProgramaOut(id=p.id, nombre=p.nombre)


@router.patch("/programas/{programa_id}", response_model=ProgramaOut)
def editar_programa(programa_id: int, datos: ProgramaIn, db: Db, _: Usuario) -> ProgramaOut:
    p = db.get(Programa, programa_id)
    if p is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe ese programa.")
    p.nombre = datos.nombre
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un programa con ese nombre.") from e
    return ProgramaOut(id=p.id, nombre=p.nombre)


# ---------- Rutas ----------

_SQL_RUTAS = """
SELECT r.id, r.programa_id, pr.nombre AS programa, r.pais, r.nombre, r.activa,
       (SELECT count(*) FROM paso s WHERE s.ruta_id = r.id AND s.activo)::int AS total_pasos,
       (SELECT count(*) FROM profe p WHERE p.ruta_id = r.id)::int AS profes
FROM ruta r JOIN programa pr ON pr.id = r.programa_id
WHERE {filtro}
ORDER BY r.programa_id, r.pais, r.nombre
"""


def _ruta_out(db: Db, ruta_id: int) -> RutaOut:
    fila = db.execute(text(_SQL_RUTAS.format(filtro="r.id = :id")), {"id": ruta_id}).mappings().first()
    if fila is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa ruta.")
    return RutaOut(**fila)


@router.get("/rutas", response_model=list[RutaOut])
def listar_rutas(db: Db, _: Usuario) -> list[RutaOut]:
    return [RutaOut(**f) for f in db.execute(text(_SQL_RUTAS.format(filtro="true"))).mappings()]


@router.get("/rutas/{ruta_id}", response_model=RutaOut)
def ver_ruta(ruta_id: int, db: Db, _: Usuario) -> RutaOut:
    return _ruta_out(db, ruta_id)


@router.post("/rutas", response_model=RutaOut, status_code=status.HTTP_201_CREATED)
def crear_ruta(datos: RutaIn, db: Db, _: Usuario) -> RutaOut:
    """Una ruta nueva (p. ej. para otro país) sin tocar código."""
    if db.get(Programa, datos.programa_id) is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Elige un programa que exista.")
    r = Ruta(programa_id=datos.programa_id, pais=datos.pais, nombre=datos.nombre, activa=True)
    db.add(r)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay una ruta con ese nombre en ese programa y país.") from e
    return _ruta_out(db, r.id)


@router.post("/cursos", response_model=RutaOut, status_code=status.HTTP_201_CREATED)
def crear_curso(datos: CursoIn, db: Db, _: Usuario) -> RutaOut:
    """Crea el curso entero en una transacción: programa (si es nuevo), ruta, pasos y recursos copiados."""
    if (datos.programa_id is None) == (datos.programa_nuevo is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Elige un programa o escribe uno nuevo.")
    hitos = [p.hito_codigo for p in datos.pasos if p.hito_codigo]
    if len(hitos) != len(set(hitos)):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Hay dos pasos con el mismo hito.")
    if datos.programa_nuevo is not None:
        programa = db.scalar(select(Programa).where(Programa.nombre == datos.programa_nuevo))
        if programa is None:
            programa = Programa(nombre=datos.programa_nuevo)
            db.add(programa)
            db.flush()
    else:
        programa = db.get(Programa, datos.programa_id)
        if programa is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Elige un programa que exista.")

    repetida = select(func.count()).where(
        Ruta.programa_id == programa.id, Ruta.pais == datos.pais, Ruta.nombre == datos.nombre
    )
    if db.scalar(repetida):
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay un curso con ese nombre en ese programa y país.")
    ruta = Ruta(programa_id=programa.id, pais=datos.pais, nombre=datos.nombre, activa=True)
    db.add(ruta)
    db.flush()
    for orden, p in enumerate(datos.pasos, start=1):
        paso = Paso(ruta_id=ruta.id, orden=orden, activo=True, **p.model_dump(exclude={"copiar_recursos_de"}))
        paso.hito_codigo = paso.hito_codigo or None
        db.add(paso)
        db.flush()
        if p.copiar_recursos_de is not None:
            # Los ficheros (storage_path) son de su paso: solo se copian vídeos y enlaces.
            origen = select(Recurso).where(Recurso.paso_id == p.copiar_recursos_de, Recurso.url.is_not(None))
            for r in db.scalars(origen.order_by(Recurso.id)).all():
                db.add(Recurso(paso_id=paso.id, tipo=r.tipo, titulo=r.titulo, url=r.url))
    db.commit()
    return _ruta_out(db, ruta.id)


@router.patch("/rutas/{ruta_id}", response_model=RutaOut)
def editar_ruta(ruta_id: int, datos: RutaPatch, db: Db, _: Usuario) -> RutaOut:
    r = db.get(Ruta, ruta_id)
    if r is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa ruta.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        if valor is not None:
            setattr(r, campo, valor)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay una ruta con ese nombre en ese programa y país.") from e
    return _ruta_out(db, ruta_id)


# ---------- Pasos ----------


def _recurso_out(r: Recurso) -> RecursoOut:
    embed = None
    if r.tipo == "video" and r.url:
        try:
            embed = validar_url_vimeo(r.url).embed
        except UrlVimeoNoValida:
            embed = None
    return RecursoOut(
        id=r.id,
        paso_id=r.paso_id,
        tipo=r.tipo,
        titulo=r.titulo,
        url=r.url,
        embed=embed,
        es_fichero=r.storage_path is not None,
    )


def pasos_de_ruta(db: Db, ruta_id: int) -> list[PasoOut]:
    pasos = list(db.scalars(select(Paso).where(Paso.ruta_id == ruta_id).order_by(Paso.activo.desc(), Paso.orden)))
    ids = [p.id for p in pasos]
    recursos: dict[int, list[RecursoOut]] = {i: [] for i in ids}
    for r in db.scalars(select(Recurso).where(Recurso.paso_id.in_(ids)).order_by(Recurso.id)):
        recursos[r.paso_id].append(_recurso_out(r))
    con_progreso = dict(
        db.execute(
            select(ProgresoPaso.paso_id, func.count())
            .where(ProgresoPaso.paso_id.in_(ids), ProgresoPaso.estado != "pendiente")
            .group_by(ProgresoPaso.paso_id)
        ).all()
    )
    return [
        PasoOut(
            id=p.id,
            ruta_id=p.ruta_id,
            orden=p.orden,
            nombre=p.nombre,
            descripcion=p.descripcion,
            dias_esperados=p.dias_esperados,
            requiere_documento=p.requiere_documento,
            hito_codigo=p.hito_codigo,
            activo=p.activo,
            con_progreso=con_progreso.get(p.id, 0),
            recursos=recursos[p.id],
        )
        for p in pasos
    ]


def normalizar_orden(db: Db, ruta_id: int, ids_activos: list[int] | None = None) -> None:
    """Activos 1..n (en el orden dado o el actual) y archivados detrás: sin duplicados."""
    activos = list(db.scalars(select(Paso).where(Paso.ruta_id == ruta_id, Paso.activo).order_by(Paso.orden, Paso.id)))
    if ids_activos is not None:
        por_id = {p.id: p for p in activos}
        activos = [por_id[i] for i in ids_activos]
    archivados = list(
        db.scalars(select(Paso).where(Paso.ruta_id == ruta_id, ~Paso.activo).order_by(Paso.orden, Paso.id))
    )
    for n, p in enumerate([*activos, *archivados], start=1):
        p.orden = n
    db.flush()


def _paso_o_404(db: Db, paso_id: int) -> Paso:
    paso = db.get(Paso, paso_id)
    if paso is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe ese paso.")
    return paso


def _commit_paso(db: Db) -> None:
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay otro paso activo con ese hito en la ruta.") from e


@router.get("/rutas/{ruta_id}/pasos", response_model=list[PasoOut])
def listar_pasos(ruta_id: int, db: Db, _: Usuario) -> list[PasoOut]:
    if db.get(Ruta, ruta_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa ruta.")
    return pasos_de_ruta(db, ruta_id)


@router.post("/rutas/{ruta_id}/pasos", response_model=PasoOut, status_code=status.HTTP_201_CREATED)
def crear_paso(ruta_id: int, datos: PasoIn, db: Db, _: Usuario) -> PasoOut:
    if db.get(Ruta, ruta_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa ruta.")
    activos = db.scalar(select(func.count()).where(Paso.ruta_id == ruta_id, Paso.activo)) or 0
    paso = Paso(ruta_id=ruta_id, orden=activos + 1, activo=True, **datos.model_dump())
    paso.hito_codigo = paso.hito_codigo or None
    db.add(paso)
    db.flush()
    normalizar_orden(db, ruta_id)
    _commit_paso(db)
    return next(p for p in pasos_de_ruta(db, ruta_id) if p.id == paso.id)


@router.post("/rutas/{ruta_id}/pasos/reordenar", response_model=list[PasoOut])
def reordenar_pasos(ruta_id: int, datos: ReordenarIn, db: Db, _: Usuario) -> list[PasoOut]:
    """Recibe TODOS los pasos activos de la ruta en el orden nuevo."""
    activos = set(db.scalars(select(Paso.id).where(Paso.ruta_id == ruta_id, Paso.activo)))
    if len(datos.paso_ids) != len(set(datos.paso_ids)) or set(datos.paso_ids) != activos:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "El orden nuevo tiene que incluir todos los pasos activos de la ruta, una vez cada uno.",
        )
    normalizar_orden(db, ruta_id, datos.paso_ids)
    db.commit()
    return pasos_de_ruta(db, ruta_id)


@router.patch("/pasos/{paso_id}", response_model=PasoOut)
def editar_paso(paso_id: int, datos: PasoPatch, db: Db, _: Usuario) -> PasoOut:
    """Edita un paso o lo archiva/recupera con `activo`."""
    paso = _paso_o_404(db, paso_id)
    valores = datos.model_dump(exclude_unset=True)
    for campo in ("nombre", "requiere_documento", "activo"):
        if valores.get(campo) is not None:
            setattr(paso, campo, valores[campo])
    for campo in ("descripcion", "dias_esperados", "hito_codigo"):
        if campo in valores:
            setattr(paso, campo, valores[campo] if valores[campo] != "" else None)
    if "activo" in valores:
        if valores["activo"]:
            # Al recuperarlo va al final de los activos.
            paso.orden = 10_000
        db.flush()
        normalizar_orden(db, paso.ruta_id)
    _commit_paso(db)
    return next(p for p in pasos_de_ruta(db, paso.ruta_id) if p.id == paso.id)


@router.delete("/pasos/{paso_id}", response_model=Mensaje)
def borrar_paso(paso_id: int, db: Db, _: Usuario, storage: StorageDep) -> Mensaje:
    """Solo si nadie lo ha usado: sin progreso ni documentos. Si no, hay que archivarlo."""
    paso = _paso_o_404(db, paso_id)
    usado = db.scalar(select(func.count()).where(ProgresoPaso.paso_id == paso_id)) or db.scalar(
        select(func.count()).where(Documento.paso_id == paso_id)
    )
    if usado:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Este paso tiene progreso de alguna profe: archívalo en vez de borrarlo.",
        )
    rutas_fichero = [
        r.storage_path for r in db.scalars(select(Recurso).where(Recurso.paso_id == paso_id)) if r.storage_path
    ]
    db.execute(Recurso.__table__.delete().where(Recurso.paso_id == paso_id))
    ruta_id = paso.ruta_id
    db.delete(paso)
    db.flush()
    normalizar_orden(db, ruta_id)
    db.commit()
    for ruta in rutas_fichero:
        storage.borrar(ruta)
    return Mensaje(mensaje="Paso borrado.")


# ---------- Recursos ----------


def _validar_recurso(tipo: str, url: str) -> str:
    if tipo == "video":
        try:
            return validar_url_vimeo(url).url
        except UrlVimeoNoValida as e:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    if not url.startswith(("https://", "http://")):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "El enlace tiene que empezar por https://")
    return url


@router.get("/pasos/{paso_id}/recursos", response_model=list[RecursoOut])
def listar_recursos(paso_id: int, db: Db, _: Usuario) -> list[RecursoOut]:
    _paso_o_404(db, paso_id)
    return [_recurso_out(r) for r in db.scalars(select(Recurso).where(Recurso.paso_id == paso_id).order_by(Recurso.id))]


@router.post("/pasos/{paso_id}/recursos", response_model=RecursoOut, status_code=status.HTTP_201_CREATED)
def crear_recurso(paso_id: int, datos: RecursoIn, db: Db, _: Usuario) -> RecursoOut:
    """Vídeo (URL de Vimeo) o enlace. Los materiales con fichero van por POST /recursos/fichero."""
    _paso_o_404(db, paso_id)
    r = Recurso(paso_id=paso_id, tipo=datos.tipo, titulo=datos.titulo, url=_validar_recurso(datos.tipo, datos.url))
    db.add(r)
    db.commit()
    return _recurso_out(r)


def _recurso_o_404(db: Db, recurso_id: int) -> Recurso:
    r = db.get(Recurso, recurso_id)
    if r is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe ese recurso.")
    return r


@router.patch("/recursos/{recurso_id}", response_model=RecursoOut)
def editar_recurso(recurso_id: int, datos: RecursoPatch, db: Db, _: Usuario) -> RecursoOut:
    r = _recurso_o_404(db, recurso_id)
    if datos.titulo:
        r.titulo = datos.titulo
    if datos.url:
        if r.storage_path:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Este material es un fichero: súbelo de nuevo.")
        r.url = _validar_recurso(r.tipo, datos.url)
    db.commit()
    return _recurso_out(r)


@router.delete("/recursos/{recurso_id}", response_model=Mensaje)
def borrar_recurso(recurso_id: int, db: Db, _: Usuario, storage: StorageDep) -> Mensaje:
    r = _recurso_o_404(db, recurso_id)
    ruta = r.storage_path
    db.delete(r)
    db.commit()
    if ruta:
        storage.borrar(ruta)
    return Mensaje(mensaje="Recurso borrado.")


@router.get("/recursos/{recurso_id}/url", response_model=UrlFirmada)
def url_recurso(recurso_id: int, db: Db, _: Usuario, storage: StorageDep) -> UrlFirmada:
    r = _recurso_o_404(db, recurso_id)
    if not r.storage_path:
        return UrlFirmada(url=r.url or "", expira_en_segundos=0)
    segundos = ajustes().url_firmada_segundos
    return UrlFirmada(url=storage.url_firmada(r.storage_path, segundos), expira_en_segundos=segundos)


async def _leer(fichero: UploadFile, max_bytes: int) -> bytes:
    contenido = await fichero.read(max_bytes + 1)
    if len(contenido) > max_bytes:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"El fichero supera el tamaño máximo de {max_bytes // (1024 * 1024)} MB.",
        )
    return contenido


@router.post("/recursos/fichero", response_model=RecursoOut, status_code=status.HTTP_201_CREATED)
async def subir_material(
    db: Db,
    _: Usuario,
    storage: StorageDep,
    paso_id: Annotated[int, Form()],
    titulo: Annotated[str, Form(min_length=1, max_length=200)],
    fichero: Annotated[UploadFile, File()],
) -> RecursoOut:
    """Material (PDF, imagen o DOCX) al bucket mediante `Storage`. Tipo y tamaño se validan aquí."""
    _paso_o_404(db, paso_id)
    max_bytes = ajustes().max_fichero_mb * 1024 * 1024
    contenido = await _leer(fichero, max_bytes)
    try:
        tipo = validar_fichero(fichero.filename or "", contenido, max_bytes)
    except FicheroNoValido as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    ruta = f"recursos/paso-{paso_id}/{uuid.uuid4()}-{nombre_seguro(fichero.filename or 'material')}"
    storage.guardar(ruta, contenido, tipo.content_type)
    r = Recurso(paso_id=paso_id, tipo="material", titulo=titulo.strip(), url=None, storage_path=ruta)
    db.add(r)
    try:
        db.commit()
    except Exception:
        db.rollback()
        storage.borrar(ruta)
        raise
    return _recurso_out(r)


@router.post("/recursos/vimeo", response_model=RecursoOut, status_code=status.HTTP_201_CREATED)
async def subir_video_vimeo(
    db: Db,
    _: Usuario,
    paso_id: Annotated[int, Form()],
    titulo: Annotated[str, Form(min_length=1, max_length=200)],
    fichero: Annotated[UploadFile, File()],
) -> RecursoOut:
    """Subida directa a Vimeo: solo si existe VIMEO_TOKEN en el entorno."""
    a = ajustes()
    if not a.vimeo_activo or a.vimeo_token is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "La subida a Vimeo no está configurada (falta VIMEO_TOKEN). Pega la URL del vídeo.",
        )
    _paso_o_404(db, paso_id)
    contenido = await fichero.read()
    if not es_video(contenido):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "El fichero no parece un vídeo (MP4, MOV o WEBM).")
    try:
        video = subir_a_vimeo(a.vimeo_token.get_secret_value(), titulo.strip(), contenido)
    except ErrorVimeo as e:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(e)) from e
    r = Recurso(paso_id=paso_id, tipo="video", titulo=titulo.strip(), url=video.url)
    db.add(r)
    db.commit()
    return _recurso_out(r)
