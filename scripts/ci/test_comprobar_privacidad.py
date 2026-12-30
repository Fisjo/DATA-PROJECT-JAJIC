"""Tests del detector. Los valores «malos» van por trozos para que el detector no salte con este fichero."""

import subprocess
import sys
from pathlib import Path

import pytest
from comprobar_privacidad import revisar_linea, revisar_ruta

SCRIPT = Path(__file__).with_name("comprobar_privacidad.py")
EMAIL_REAL = "ana.garcia" + "@" + "gmail.com"


@pytest.mark.parametrize(
    "linea",
    [
        f"email: {EMAIL_REAL}",
        "INSERT ('" + "ana@example.com" + ".es.gmail.com')",
        "Profe" + " 1234 tardó 20 días",
        "profe" + "_0042",
        "dni 1234" + "5678Z",
        "nie X123" + "4567L",
        "ES91 2100 0418" + " 4502 0005 1332",
        "+34 612" + " 345 678",
        "tel: 612" + "345678",
        "+353 85" + " 123 4567",
    ],
)
def test_detecta(linea):
    assert revisar_linea(linea)


@pytest.mark.parametrize(
    "linea",
    [
        "inventada@example.com",
        "+34 600 000 123",
        "'+34 600 000 ' || lpad(i::text, 3, '0')",
        "F001 y P0001",
        "300 profes 2026",
        "12345678A",  # letra de control incorrecta
        "sha256:6123456789abcdef6123456789",
        "@axe-core/playwright@^4.14.1",
        "uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1",
        "postgresql+psycopg://profes:profes@localhost:5432/profes",
    ],
)
def test_no_molesta(linea):
    assert revisar_linea(linea) == []


@pytest.mark.parametrize(
    "ruta",
    [
        "export.csv",
        "data/DatosDataProject.csv",
        "data/notas.md",
        ".env",
        "backend/.env.local",
        "infra/clave.pem",
        "docs/cv.pdf",
    ],
)
def test_ficheros_prohibidos(ruta):
    assert revisar_ruta(ruta)


@pytest.mark.parametrize("ruta", ["backend/.env.example", "db/00_schema.sql", "backend/app/data.py"])
def test_ficheros_permitidos(ruta):
    assert revisar_ruta(ruta) is None


def test_un_dato_borrado_despues_se_encuentra_en_los_commits_y_no_se_imprime(tmp_path):
    def git(*args):
        identidad = ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false"]
        subprocess.run(["git", *identidad, *args], cwd=tmp_path, check=True, capture_output=True)

    def revisar(*args):
        return subprocess.run(
            [sys.executable, SCRIPT, *args], cwd=tmp_path, capture_output=True, text=True, encoding="utf-8"
        )

    git("init", "-b", "main")
    (tmp_path / "a.txt").write_text("hola\n")
    git("add", ".")
    git("commit", "-m", "inicio")
    git("switch", "-c", "rama")
    (tmp_path / "a.txt").write_text(f"hola\n{EMAIL_REAL}\n")
    git("commit", "-am", "con dato")
    assert revisar().returncode == 1
    (tmp_path / "a.txt").write_text("hola\n")
    git("commit", "-am", "sin dato")

    assert revisar().returncode == 0
    r = revisar("--desde", "main")
    assert r.returncode == 1 and "a.txt" in r.stdout
    assert "ana.garcia" not in r.stdout + r.stderr
