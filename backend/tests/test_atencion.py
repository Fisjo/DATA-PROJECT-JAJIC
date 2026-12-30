"""Quién necesita atención, dónde está cada profe y el viaje por etapas del resumen."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app.modelos import Ciudad, Documento, Evento, Interaccion, ProfeDatosPersonales, TipoDocumento
from tests.conftest import crear_profe, pasos_de


def _pedir_ayuda(db, profe, hace_dias):
    ts = datetime.now(UTC) - timedelta(days=hace_dias)
    db.add(Evento(profe_id=profe.id, tipo="ayuda", payload={}, ts=ts))


def _subir(db, profe, estado="subido"):
    tipo = TipoDocumento(nombre=f"tipo-{profe.codigo}-{estado}")
    db.add(tipo)
    db.flush()
    db.add(
        Documento(
            profe_id=profe.id,
            tipo_documento_id=tipo.id,
            storage_path=f"test/{profe.codigo}/{estado}.pdf",
            nombre_fichero="documento.pdf",
            estado=estado,
        )
    )


def _lista(client, cab, ruta, **params):
    r = client.get("/api/admin/profes", headers=cab, params={"ruta": ruta.id, "orden": "atencion", **params})
    assert r.status_code == 200, r.text
    return r.json()["profes"]


def test_orden_y_motivos_de_atencion(client, cab, db, ruta):
    crear_profe(db, ruta, "F901")  # todo bien
    crear_profe(db, ruta, "F902", dias_en_paso=50)  # p90 = 20 → retraso
    crear_profe(db, ruta, "F903", dias_en_paso=1, ultimo_acceso_hace=20)  # inactiva
    f904 = crear_profe(db, ruta, "F904")
    _subir(db, f904)
    _subir(db, f904, "validado")  # los revisados no cuentan
    f905 = crear_profe(db, ruta, "F905")
    _pedir_ayuda(db, f905, 2)
    f906 = crear_profe(db, ruta, "F906", estado="baja")
    _pedir_ayuda(db, f906, 5)  # una baja no necesita atención
    db.flush()

    motivos = {p["codigo"]: p["motivos"] for p in _lista(client, cab, ruta)}
    assert motivos == {
        "F905": ["duda"],
        "F904": ["documentos"],
        "F903": ["inactiva"],
        "F902": ["retraso"],
        "F901": [],
        "F906": [],
    }
    orden = [p["codigo"] for p in _lista(client, cab, ruta)]
    assert orden[:2] == ["F905", "F904"] and set(orden[2:4]) == {"F902", "F903"}
    assert {p["codigo"] for p in _lista(client, cab, ruta, atencion="retraso")} == {"F902", "F903"}
    assert len(_lista(client, cab, ruta, atencion="todas")) == 4
    assert next(p for p in _lista(client, cab, ruta) if p["codigo"] == "F904")["docs_pendientes"] == 1


def test_responder_cierra_la_duda_pero_un_recordatorio_no(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F911")
    _pedir_ayuda(db, profe, 3)
    db.add(Interaccion(profe_id=profe.id, canal="recordatorio", ts=datetime.now(UTC) - timedelta(days=1)))
    db.flush()
    assert len(_lista(client, cab, ruta, atencion="duda")) == 1
    r = client.post(
        f"/api/admin/profes/{profe.id}/interacciones",
        headers=cab,
        json={"canal": "whatsapp", "categoria": "duda_paso"},
    )
    assert r.status_code == 201
    assert _lista(client, cab, ruta, atencion="duda") == []


def _ciudades(db):
    origen = Ciudad(nombre="Origen test", pais="ES", lat=40, lon=-3)
    destino = Ciudad(nombre="Destino test", pais="IE", lat=53, lon=-6)
    db.add_all([origen, destino])
    db.flush()
    return origen, destino


def test_ciudad_actual_cambia_al_llegar(client, cab, db, ruta):
    origen, destino = _ciudades(db)
    profe = crear_profe(db, ruta, "F921")
    url = f"/api/admin/profes/{profe.id}"
    cuerpo = {"ciudad_origen_id": origen.id, "ciudad_destino_id": destino.id}
    assert client.patch(url, headers=cab, json=cuerpo).status_code == 200
    assert client.get(url, headers=cab).json()["ciudad"] == "Origen test"
    assert client.patch(url, headers=cab, json={"ciudad_origen_id": -1}).status_code == 422

    assert client.patch(url, headers=cab, json={"estado": "llegada"}).status_code == 200
    assert client.get(url, headers=cab).json()["ciudad"] == "Destino test"
    assert [p["codigo"] for p in _lista(client, cab, ruta, ciudad=destino.id)] == ["F921"]
    csv = client.get("/api/admin/profes/export.csv", headers=cab, params={"ruta": ruta.id}).text
    assert "Destino test" not in csv  # la ciudad es un dato personal (R1)


def test_marcar_el_paso_de_llegada_la_situa_en_destino(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F922")
    p1 = pasos_de(db, ruta.id)[0]
    p1.hito_codigo = "llega_a_irlanda"
    db.flush()
    assert client.post(f"/api/admin/profes/{profe.id}/pasos/{p1.id}/hecho", headers=cab).status_code == 200
    assert db.scalar(select(ProfeDatosPersonales.en_destino).where(ProfeDatosPersonales.profe_id == profe.id))


def test_resumen_cuadra_con_la_lista(client, cab, db, ruta):
    crear_profe(db, ruta, "F931", paso_actual=1)
    crear_profe(db, ruta, "F932", paso_actual=1, dias_en_paso=16)  # > p75 → más lento
    crear_profe(db, ruta, "F933", paso_actual=2, dias_en_paso=99)  # parado
    crear_profe(db, ruta, "F934", paso_actual=3, estado="llegada")
    crear_profe(db, ruta, "F935", estado="baja")
    db.flush()
    r = client.get("/api/admin/resumen", headers=cab)
    assert r.status_code == 200, r.text
    datos = r.json()
    viaje = next(v for v in datos["viajes"] if v["ruta_id"] == ruta.id)
    assert (viaje["en_viaje"], viaje["llegadas"]) == (3, 1)
    assert [(e["total"], e["normal"], e["mas_lento"], e["parado"]) for e in viaje["etapas"]] == [
        (2, 1, 1, 0),
        (1, 0, 0, 1),
        (0, 0, 0, 0),
    ]
    assert datos["profes_activas"] == sum(c["total"] for c in datos["semaforo"]) + sum(
        1
        for p in client.get("/api/admin/profes", headers=cab, params={"estado": "activa", "por_pagina": 200}).json()[
            "profes"
        ]
        if p["semaforo"] is None
    )
    total = client.get("/api/admin/profes", headers=cab, params={"atencion": "todas"}).json()["total"]
    assert datos["atencion"]["total"] == total


def test_config_trae_las_preguntas_del_perfil(client, cab):
    c = client.get("/api/admin/config", headers=cab).json()
    claves = [x["clave"] for x in c["campos_perfil"]]
    assert "nivel_ingles" in claves and len(claves) == len(set(claves))
    assert all(x["opciones"] for x in c["campos_perfil"] if x["tipo"] in ("opcion", "varias"))
