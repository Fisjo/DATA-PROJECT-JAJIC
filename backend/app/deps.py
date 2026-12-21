"""Dependencias comunes: sesión de BBDD y login de demo del equipo.

PROVISIONAL hasta F4.1 (Firebase Auth): el panel elige un `usuario_equipo` en /admin/login y
lo envía en la cabecera `X-Demo-Usuario` (su id). No es seguridad real: solo sirve en local y demo.
"""

from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.modelos import UsuarioEquipo

Db = Annotated[Session, Depends(get_db)]


def usuario_actual(db: Db, x_demo_usuario: Annotated[str | None, Header()] = None) -> UsuarioEquipo:
    if not x_demo_usuario or not x_demo_usuario.isdigit():
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Elige un usuario del equipo para entrar al panel.")
    usuario = db.get(UsuarioEquipo, int(x_demo_usuario))
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Ese usuario del equipo no existe.")
    return usuario


Usuario = Annotated[UsuarioEquipo, Depends(usuario_actual)]


def solo_admin(usuario: Usuario) -> UsuarioEquipo:
    if usuario.rol != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo un usuario con rol admin puede hacer esto.")
    return usuario


Admin = Annotated[UsuarioEquipo, Depends(solo_admin)]
