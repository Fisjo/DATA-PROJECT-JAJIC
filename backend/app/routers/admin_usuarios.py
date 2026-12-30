"""Alta de usuarios desde el panel: profes (con su ruta y punto de partida) o miembros del equipo.

Credenciales FUERA DE ALCANCE: no se crean ni se guardan (ver servicios/credenciales.py y plan.md F4.9).
No se registra el cuerpo de la petición en ningún log: lleva datos personales (R1).
"""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Body, HTTPException, status
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from app.config import ajustes
from app.deps import Db, Usuario
from app.esquemas import AltaEquipo, AltaOut, AltaProfe, Credenciales, UsuarioEquipoOut
from app.modelos import Evento, Profe, ProfeDatosPersonales, ProgresoPaso, Ruta, UsuarioEquipo
from app.servicios.ciudades import comprobar_ciudades
from app.servicios.credenciales import PENDIENTE
from app.servicios.progreso import pasos_activos

router = APIRouter(tags=["usuarios"])


def siguiente_codigo(db: Db) -> str:
    """Código seudonimizado y secuencial (P0001, P0002…). La secuencia nunca repite un número."""
    numero = db.execute(text("SELECT nextval('profe_codigo_seq')")).scalar_one()
    return f"{ajustes().codigo_prefijo}{numero:04d}"


def alta_profe(db: Db, datos: AltaProfe, ahora: datetime) -> Profe:
    """Todo en una transacción: profe + datos personales + progreso inicial + evento sin PII."""
    ruta = db.get(Ruta, datos.ruta_id)
    if ruta is None or not ruta.activa:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Elige una ruta activa.")
    pasos = pasos_activos(db, ruta.id)
    if not pasos:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "La ruta elegida no tiene pasos.")
    ids_ruta = {p.id for p in pasos}
    hechos = set(datos.pasos_hechos)
    if not hechos <= ids_ruta:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Algún paso marcado no es de esa ruta.")
    if db.scalar(select(func.count()).where(func.lower(ProfeDatosPersonales.email) == str(datos.email).lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay una profe con ese email.")

    comprobar_ciudades(db, datos.ciudad_origen_id, datos.ciudad_destino_id)

    profe = Profe(codigo=siguiente_codigo(db), ruta_id=ruta.id, estado="activa", fecha_alta=ahora.date())
    db.add(profe)
    db.flush()
    db.add(
        ProfeDatosPersonales(
            profe_id=profe.id,
            nombre=datos.nombre,
            email=str(datos.email),
            telefono=datos.telefono or None,
            formulario_inicial=datos.formulario_inicial,
            notas_llamada=datos.notas_llamada or None,
            ciudad_origen_id=datos.ciudad_origen_id,
            ciudad_destino_id=datos.ciudad_destino_id,
            en_destino=datos.en_destino,
        )
    )
    en_curso_asignado = False
    for paso in pasos:
        if paso.id in hechos:
            g = ProgresoPaso(
                profe_id=profe.id,
                paso_id=paso.id,
                estado="hecho",
                inicio=ahora,
                fin=ahora,
                completado_por="admin",
            )
        elif not en_curso_asignado:
            g = ProgresoPaso(profe_id=profe.id, paso_id=paso.id, estado="en_curso", inicio=ahora)
            en_curso_asignado = True
        else:
            g = ProgresoPaso(profe_id=profe.id, paso_id=paso.id, estado="pendiente")
        db.add(g)
    # Solo ids: ni nombre, ni email, ni teléfono (R1).
    db.add(
        Evento(
            profe_id=profe.id,
            tipo="alta",
            payload={"ruta_id": ruta.id, "pasos_preconfigurados": sorted(hechos)},
            ts=ahora,
        )
    )
    return profe


@router.post("/usuarios", response_model=AltaOut, status_code=status.HTTP_201_CREATED)
def crear_usuario(
    datos: Annotated[AltaProfe | AltaEquipo, Body(discriminator="tipo")],
    db: Db,
    usuario: Usuario,
) -> AltaOut:
    credenciales = Credenciales(estado=PENDIENTE.estado, mensaje=PENDIENTE.mensaje)
    if isinstance(datos, AltaEquipo):
        if usuario.rol != "admin":
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo un admin puede dar de alta a alguien del equipo.")
        nuevo = UsuarioEquipo(email=str(datos.email).lower(), rol=datos.rol)
        db.add(nuevo)
        try:
            db.commit()
        except IntegrityError as e:
            db.rollback()
            raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay alguien del equipo con ese email.") from e
        return AltaOut(tipo="equipo", id=str(nuevo.id), credenciales=credenciales)

    try:
        profe = alta_profe(db, datos, datetime.now(UTC))
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya hay una profe con ese email.") from e
    return AltaOut(tipo="profe", id=str(profe.id), codigo=profe.codigo, credenciales=credenciales)


demo = APIRouter(prefix="/api/demo", tags=["demo"])


@demo.get("/usuarios-equipo", response_model=list[UsuarioEquipoOut])
def usuarios_demo(db: Db) -> list[UsuarioEquipoOut]:
    """Selector del login de demo del panel (provisional hasta F4.1). Solo el equipo, nunca profes."""
    return [
        UsuarioEquipoOut(id=u.id, email=u.email, rol=u.rol)
        for u in db.scalars(select(UsuarioEquipo).order_by(UsuarioEquipo.rol, UsuarioEquipo.id))
    ]


@router.get("/yo", response_model=UsuarioEquipoOut)
def yo(usuario: Usuario) -> UsuarioEquipoOut:
    return UsuarioEquipoOut(id=usuario.id, email=usuario.email, rol=usuario.rol)
