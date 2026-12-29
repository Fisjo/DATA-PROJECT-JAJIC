"""Alta de profe y de equipo: PII solo en su tabla, progreso inicial y evento sin PII. Sin credenciales."""

import json
import re

from sqlalchemy import inspect, text

from app.modelos import Evento, Profe, ProfeDatosPersonales, ProgresoPaso
from tests.conftest import pasos_de

DATOS = {
    "tipo": "profe",
    "nombre": "Nombre Inventado",
    "email": "inventada.alta@example.com",
    "telefono": "+34 600 000 000",
    "formulario_inicial": {"nivel_ingles": "C1", "ciudad": "Ciudad ficticia"},
    "notas_llamada": "Llamada de prueba",
}


def test_alta_profe(client, cab, db, ruta):
    p1, p2, p3 = pasos_de(db, ruta.id)
    r = client.post("/api/admin/usuarios", headers=cab, json={**DATOS, "ruta_id": ruta.id, "pasos_hechos": [p1.id]})
    assert r.status_code == 201, r.text
    cuerpo = r.json()
    assert re.fullmatch(r"P\d{4,}", cuerpo["codigo"])
    assert cuerpo["credenciales"]["estado"] == "pendiente"

    profe = db.get(Profe, cuerpo["id"])
    assert profe.estado == "activa" and profe.ruta_id == ruta.id
    datos = db.get(ProfeDatosPersonales, profe.id)
    assert datos.nombre == DATOS["nombre"] and datos.formulario_inicial["nivel_ingles"] == "C1"

    estados = {
        g.paso_id: (g.estado, g.completado_por)
        for g in db.query(ProgresoPaso).filter(ProgresoPaso.profe_id == profe.id)
    }
    assert estados == {p1.id: ("hecho", "admin"), p2.id: ("en_curso", None), p3.id: ("pendiente", None)}

    ev = db.query(Evento).filter(Evento.profe_id == profe.id).one()
    assert ev.tipo == "alta"
    texto_evento = json.dumps(ev.payload)
    for valor in ("Nombre Inventado", "inventada.alta", "600 000", "Ciudad ficticia", "Llamada"):
        assert valor not in texto_evento


def test_alta_sin_preconfigurar_empieza_en_el_primer_paso(client, cab, db, ruta):
    p1, *_ = pasos_de(db, ruta.id)
    r = client.post("/api/admin/usuarios", headers=cab, json={**DATOS, "email": "otra@example.com", "ruta_id": ruta.id})
    assert r.status_code == 201
    g = db.get(ProgresoPaso, (r.json()["id"], p1.id))
    assert g.estado == "en_curso"


def test_codigos_secuenciales_y_email_unico(client, cab, ruta):
    a = client.post("/api/admin/usuarios", headers=cab, json={**DATOS, "email": "a1@example.com", "ruta_id": ruta.id})
    b = client.post("/api/admin/usuarios", headers=cab, json={**DATOS, "email": "a2@example.com", "ruta_id": ruta.id})
    assert int(b.json()["codigo"][1:]) > int(a.json()["codigo"][1:])
    otra = client.post(
        "/api/admin/usuarios", headers=cab, json={**DATOS, "email": "A1@example.com", "ruta_id": ruta.id}
    )
    assert otra.status_code == 409


def test_paso_de_otra_ruta_no_se_admite(client, cab, ruta):
    r = client.post("/api/admin/usuarios", headers=cab, json={**DATOS, "ruta_id": ruta.id, "pasos_hechos": [-1]})
    assert r.status_code == 422


def test_pii_solo_en_profe_datos_personales(db):
    """Ninguna otra tabla tiene columnas de datos personales ni de credenciales."""
    prohibidas = {"nombre", "email", "telefono", "password", "contrasena", "hash", "credencial", "notas_llamada"}
    insp = inspect(db.get_bind())
    for tabla in insp.get_table_names():
        columnas = {c["name"] for c in insp.get_columns(tabla)}
        if tabla == "profe_datos_personales":
            assert not columnas & {"password", "contrasena", "hash", "credencial"}
            continue
        if tabla == "usuario_equipo":
            assert columnas & prohibidas <= {"email"}  # email del equipo, no de las profes
            continue
        if tabla in {"programa", "ruta", "paso", "tipo_documento", "responsable"}:
            continue  # "nombre" del catálogo, no de personas
        assert not columnas & prohibidas, tabla
    sql = """SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND (column_name ILIKE '%password%' OR column_name ILIKE '%credencial%')"""
    assert not db.execute(text(sql)).first()


def test_alta_equipo_solo_admin(client, cab, equipo):
    cab_equipo = {"X-Demo-Usuario": str(equipo["equipo"].id)}
    cuerpo = {"tipo": "equipo", "email": "nueva.persona@example.com", "rol": "equipo"}
    assert client.post("/api/admin/usuarios", headers=cab_equipo, json=cuerpo).status_code == 403
    r = client.post("/api/admin/usuarios", headers=cab, json=cuerpo)
    assert r.status_code == 201 and r.json()["credenciales"]["estado"] == "pendiente"
