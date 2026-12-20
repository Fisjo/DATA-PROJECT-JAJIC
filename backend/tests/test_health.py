import logging

from fastapi.testclient import TestClient

from app.main import SinQueryString, app


def test_health():
    r = TestClient(app).get("/health")
    assert r.status_code == 200 and r.json() == {"estado": "ok"}


def test_admin_exige_login_de_demo():
    r = TestClient(app).get("/api/admin/profes")
    assert r.status_code == 401
    assert "usuario del equipo" in r.json()["detail"]


def test_log_de_acceso_sin_query_string():
    """La búsqueda por nombre no debe acabar en los logs (R1)."""
    registro = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        "",
        0,
        '%s - "%s %s HTTP/%s" %d',
        ("127.0.0.1:1", "GET", "/api/admin/profes?q=Nombre%20Inventado", "1.1", 200),
        None,
    )
    SinQueryString().filter(registro)
    assert "Nombre" not in registro.getMessage() and "/api/admin/profes" in registro.getMessage()
