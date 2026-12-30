"""Editor de cursos: crear, reordenar y archivar pasos; recursos de Vimeo y materiales."""

from sqlalchemy import func, select

from app.modelos import Paso, Recurso
from tests.conftest import crear_profe, pasos_de
from tests.test_validaciones import PDF, PNG


def _ordenes(db, ruta_id):
    return [(p.nombre, p.orden, p.activo) for p in pasos_de(db, ruta_id)]


def test_crear_y_reordenar_pasos(client, cab, db, ruta):
    r = client.post(
        f"/api/admin/rutas/{ruta.id}/pasos", headers=cab, json={"nombre": "Paso nuevo", "dias_esperados": 5}
    )
    assert r.status_code == 201 and r.json()["orden"] == 4
    ids = [p.id for p in pasos_de(db, ruta.id)]
    nuevo = [ids[3], ids[0], ids[1], ids[2]]
    r = client.post(f"/api/admin/rutas/{ruta.id}/pasos/reordenar", headers=cab, json={"paso_ids": nuevo})
    assert r.status_code == 200, r.text
    assert [p["id"] for p in r.json()] == nuevo and [p["orden"] for p in r.json()] == [1, 2, 3, 4]


def test_reordenar_exige_todos_los_pasos_sin_repetir(client, cab, db, ruta):
    ids = [p.id for p in pasos_de(db, ruta.id)]
    url = f"/api/admin/rutas/{ruta.id}/pasos/reordenar"
    assert client.post(url, headers=cab, json={"paso_ids": ids[:2]}).status_code == 422
    assert client.post(url, headers=cab, json={"paso_ids": [ids[0], ids[0], ids[1]]}).status_code == 422


def test_archivar_paso_con_progreso_no_lo_borra(client, cab, db, ruta):
    crear_profe(db, ruta, "F971", paso_actual=2)
    p1 = pasos_de(db, ruta.id)[0]
    assert client.delete(f"/api/admin/pasos/{p1.id}", headers=cab).status_code == 409
    r = client.patch(f"/api/admin/pasos/{p1.id}", headers=cab, json={"activo": False})
    assert r.status_code == 200 and r.json()["activo"] is False
    assert db.get(Paso, p1.id) is not None
    # Activos 1..n y el archivado detrás: ningún orden repetido.
    assert _ordenes(db, ruta.id) == [("Paso 2", 1, True), ("Paso 3", 2, True), ("Paso 1", 3, False)]
    duplicados = db.execute(
        select(Paso.orden).where(Paso.ruta_id == ruta.id).group_by(Paso.orden).having(func.count() > 1)
    ).all()
    assert duplicados == []


def test_borrar_paso_sin_uso(client, cab, db, ruta):
    p3 = pasos_de(db, ruta.id)[2]
    assert client.delete(f"/api/admin/pasos/{p3.id}", headers=cab).status_code == 200
    assert db.get(Paso, p3.id) is None


def test_recurso_vimeo_valida_la_url(client, cab, db, ruta):
    p1 = pasos_de(db, ruta.id)[0]
    url = f"/api/admin/pasos/{p1.id}/recursos"
    malo = client.post(
        url, headers=cab, json={"tipo": "video", "titulo": "Vídeo", "url": "https://youtube.com/watch?v=x"}
    )
    assert malo.status_code == 422 and "vimeo" in malo.json()["detail"].lower()
    ok = client.post(url, headers=cab, json={"tipo": "video", "titulo": "Vídeo", "url": "https://vimeo.com/76979871"})
    assert ok.status_code == 201
    assert ok.json()["embed"] == "https://player.vimeo.com/video/76979871"


def test_subir_material_valida_tipo_y_tamano(client, cab, db, ruta, storage):
    p1 = pasos_de(db, ruta.id)[0]
    datos = {"paso_id": str(p1.id), "titulo": "Guía"}
    ok = client.post("/api/admin/recursos/fichero", headers=cab, data=datos, files={"fichero": ("guia.pdf", PDF)})
    assert ok.status_code == 201, ok.text
    recurso = db.get(Recurso, ok.json()["id"])
    assert recurso.tipo == "material" and recurso.storage_path in storage.ficheros

    falso = client.post("/api/admin/recursos/fichero", headers=cab, data=datos, files={"fichero": ("guia.pdf", PNG)})
    assert falso.status_code == 422
    exe = client.post("/api/admin/recursos/fichero", headers=cab, data=datos, files={"fichero": ("x.exe", b"MZ")})
    assert exe.status_code == 422
    enorme = PDF + b"0" * (10 * 1024 * 1024)
    grande = client.post("/api/admin/recursos/fichero", headers=cab, data=datos, files={"fichero": ("g.pdf", enorme)})
    assert grande.status_code == 413


def test_subida_a_vimeo_sin_token(client, cab, db, ruta):
    p1 = pasos_de(db, ruta.id)[0]
    r = client.post(
        "/api/admin/recursos/vimeo",
        headers=cab,
        data={"paso_id": str(p1.id), "titulo": "Vídeo"},
        files={"fichero": ("v.mp4", b"\x00\x00\x00\x18ftypmp42")},
    )
    assert r.status_code == 503 and "VIMEO_TOKEN" in r.json()["detail"]


def test_ruta_para_otro_pais(client, cab, ruta):
    r = client.post(
        "/api/admin/rutas", headers=cab, json={"programa_id": ruta.programa_id, "pais": "gb", "nombre": "Ruta UK"}
    )
    assert r.status_code == 201 and r.json()["pais"] == "GB"


def test_crear_curso_completo_copiando_recursos(client, cab, db, ruta):
    p1 = pasos_de(db, ruta.id)[0]
    db.add_all(
        [
            Recurso(paso_id=p1.id, tipo="enlace", titulo="Guía", url="https://example.com/guia"),
            Recurso(paso_id=p1.id, tipo="material", titulo="Fichero", storage_path="recursos/test.pdf"),
        ]
    )
    db.flush()
    cuerpo = {
        "programa_nuevo": "Programa Test Curso",
        "pais": "fi",
        "nombre": "Curso test",
        "pasos": [{"nombre": "Uno", "dias_esperados": 5, "copiar_recursos_de": p1.id}, {"nombre": "Dos"}],
    }
    r = client.post("/api/admin/cursos", headers=cab, json=cuerpo)
    assert r.status_code == 201, r.text
    curso = r.json()
    assert (curso["programa"], curso["pais"], curso["total_pasos"]) == ("programa test curso", "FI", 2)
    pasos = client.get(f"/api/admin/rutas/{curso['id']}/pasos", headers=cab).json()
    assert [(p["orden"], p["nombre"]) for p in pasos] == [(1, "Uno"), (2, "Dos")]
    # El enlace se copia; el fichero subido, no.
    assert [x["titulo"] for x in pasos[0]["recursos"]] == ["Guía"]
    assert client.post("/api/admin/cursos", headers=cab, json=cuerpo).status_code == 409


def test_crear_curso_valida_programa_y_pasos(client, cab, ruta):
    base = {"pais": "IE", "nombre": "Otro", "pasos": [{"nombre": "Uno"}]}
    assert client.post("/api/admin/cursos", headers=cab, json=base).status_code == 422
    ambos = {**base, "programa_id": ruta.programa_id, "programa_nuevo": "x"}
    assert client.post("/api/admin/cursos", headers=cab, json=ambos).status_code == 422
    vacio = {**base, "programa_id": ruta.programa_id, "pasos": []}
    assert client.post("/api/admin/cursos", headers=cab, json=vacio).status_code == 422
