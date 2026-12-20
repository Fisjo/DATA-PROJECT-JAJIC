"""Bandeja de documentos: validar cierra el paso; rechazar exige motivo."""

import uuid

from app.modelos import Documento, ProgresoPaso, TipoDocumento
from tests.conftest import crear_profe, pasos_de


def _documento(db, profe, paso_id):
    tipo = db.query(TipoDocumento).first() or TipoDocumento(nombre=f"tipo-{uuid.uuid4().hex[:6]}")
    db.add(tipo)
    db.flush()
    doc = Documento(
        profe_id=profe.id,
        paso_id=paso_id,
        tipo_documento_id=tipo.id,
        storage_path=f"profes/{profe.codigo}/test/{uuid.uuid4()}.pdf",
        nombre_fichero="ficticio.pdf",
        estado="subido",
    )
    db.add(doc)
    db.flush()
    return doc


def test_validar_documento_completa_el_paso(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F981")
    p1, p2, _ = pasos_de(db, ruta.id)
    doc = _documento(db, profe, p1.id)
    pendientes = client.get("/api/admin/documentos", headers=cab).json()
    assert str(doc.id) in [d["id"] for d in pendientes]

    r = client.patch(f"/api/admin/documentos/{doc.id}", headers=cab, json={"estado": "validado"})
    assert r.status_code == 200, r.text
    g1 = db.get(ProgresoPaso, (profe.id, p1.id))
    db.refresh(g1)
    assert (g1.estado, g1.completado_por) == ("hecho", "documento")
    g2 = db.get(ProgresoPaso, (profe.id, p2.id))
    db.refresh(g2)
    assert g2.estado == "en_curso"
    assert client.patch(f"/api/admin/documentos/{doc.id}", headers=cab, json={"estado": "rechazado"}).status_code == 409


def test_rechazar_exige_motivo(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F982")
    doc = _documento(db, profe, None)
    url = f"/api/admin/documentos/{doc.id}"
    assert client.patch(url, headers=cab, json={"estado": "rechazado"}).status_code == 422
    assert client.patch(url, headers=cab, json={"estado": "rechazado", "motivo": "Ilegible"}).status_code == 200
    db.refresh(doc)
    assert doc.metadatos["motivo_rechazo"] == "Ilegible"


def test_url_firmada(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F983")
    doc = _documento(db, profe, None)
    r = client.get(f"/api/admin/documentos/{doc.id}/url", headers=cab)
    assert r.status_code == 200 and r.json()["url"].startswith("memoria://profes/F983/")
