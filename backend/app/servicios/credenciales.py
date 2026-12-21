"""Punto de extensión para las credenciales de acceso de las profes.

FUERA DE ALCANCE por ahora: cómo se guardan el usuario y la contraseña aún no está decidido
(lo lleva otro compañero del equipo; encaja con F4.1, Firebase Auth / Identity Platform).
No se guardan contraseñas de ninguna forma ni hay columnas o tablas de credenciales.

Esta función NO se llama desde la transacción del alta: el panel la mostrará como "pendiente"
hasta que exista la implementación real (plan.md F4.9).
"""

import uuid
from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class EstadoCredenciales:
    estado: Literal["pendiente"]
    mensaje: str


PENDIENTE = EstadoCredenciales(
    estado="pendiente",
    mensaje="Las credenciales de acceso se generarán cuando el equipo decida cómo se guardan (Firebase Auth).",
)


def generar_credenciales(profe_id: uuid.UUID) -> EstadoCredenciales:
    """Sin implementación real todavía: devuelve siempre 'pendiente'."""
    return PENDIENTE
