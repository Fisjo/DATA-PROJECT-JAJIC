"""Pruebas generales de seguridad y privacidad: valen también para las rutas que se añadan más adelante."""

import csv
import io
import logging

import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import crear_profe
from tests.test_alta import DATOS

RUTAS_ADMIN = [
    (metodo.upper(), ruta)
    for ruta, metodos in app.openapi()["paths"].items()
    if ruta.startswith("/api/admin")
    for metodo in metodos
]


def test_hay_rutas_que_comprobar():
    assert len(RUTAS_ADMIN) > 10


@pytest.mark.parametrize(("metodo", "ruta"), RUTAS_ADMIN)
@pytest.mark.parametrize("cabecera", [{}, {"X-Demo-Usuario": "1 OR 1=1"}, {"X-Demo-Usuario": "999999999"}])
def test_ninguna_ruta_del_panel_responde_sin_usuario(client: TestClient, metodo: str, ruta: str, cabecera):
    r = client.request(metodo, ruta, headers=cabecera)
    assert r.status_code == 401, f"{metodo} {ruta} → {r.status_code}"


def test_el_alta_no_deja_datos_personales_en_los_logs(client, cab, ruta, caplog):
    caplog.set_level(logging.DEBUG)
    r = client.post("/api/admin/usuarios", headers=cab, json={**DATOS, "ruta_id": ruta.id})
    assert r.status_code == 201
    for clave in ("nombre", "email", "telefono", "notas_llamada"):
        assert DATOS[clave] not in caplog.text, f"{clave} aparece en los logs"


def test_un_error_de_validacion_no_devuelve_lo_enviado(client, cab, ruta):
    mal = {**DATOS, "email": "esto-no-es-un-email", "ruta_id": ruta.id}
    r = client.post("/api/admin/usuarios", headers=cab, json=mal)
    assert r.status_code == 422
    assert "esto-no-es-un-email" not in r.text and DATOS["nombre"] not in r.text


def test_el_csv_no_lleva_datos_personales(client, cab, db, ruta):
    crear_profe(db, ruta, "F981")
    r = client.get("/api/admin/profes/export.csv", headers=cab, params={"ruta": ruta.id})
    filas = list(csv.DictReader(io.StringIO(r.text.lstrip("\ufeff"))))
    assert [f["codigo"] for f in filas] == ["F981"]
    assert not {"nombre", "email", "telefono"} & set(filas[0])
    assert "Persona Inventada" not in r.text and "@" not in r.text


def test_la_busqueda_no_admite_inyeccion_sql(client, cab, db, ruta):
    crear_profe(db, ruta, "F982")
    for q in ("' OR '1'='1", "'; DROP TABLE profe; --", "%' UNION SELECT email FROM usuario_equipo --"):
        r = client.get("/api/admin/profes", headers=cab, params={"q": q, "ruta": ruta.id})
        assert r.status_code == 200 and r.json()["total"] == 0


def test_cors_no_acepta_cualquier_origen():
    r = TestClient(app).get("/health", headers={"Origin": "https://malo.example.com"})
    assert "access-control-allow-origin" not in r.headers
