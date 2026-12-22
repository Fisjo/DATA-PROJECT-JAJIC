"""Progreso de la profe: la BBDD no admite dos pasos en curso a la vez."""

from datetime import UTC, datetime

import pytest
from sqlalchemy.exc import IntegrityError

from app.modelos import ProgresoPaso
from tests.conftest import crear_profe, pasos_de


def test_no_admite_dos_pasos_en_curso(db, ruta):
    profe = crear_profe(db, ruta, "F971")
    p2 = pasos_de(db, ruta.id)[1]
    g2 = db.get(ProgresoPaso, (profe.id, p2.id))
    g2.estado, g2.inicio = "en_curso", datetime.now(UTC)
    with pytest.raises(IntegrityError, match="progreso_paso_en_curso_uk"):
        db.flush()
