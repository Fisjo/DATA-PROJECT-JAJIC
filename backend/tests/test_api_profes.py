"""Lista por inactividad, ficha, acciones del admin, interacciones, recordatorios y CSV."""

from datetime import UTC, datetime, timedelta

from app.modelos import Evento, Interaccion, ProgresoPaso
from tests.conftest import crear_profe, pasos_de


def _codigos(client, cab, **params):
    r = client.get("/api/admin/profes", headers=cab, params={"por_pagina": 200, **params})
    assert r.status_code == 200, r.text
    return [p["codigo"] for p in r.json()["profes"]]


def test_orden_por_inactividad(client, cab, db, ruta):
    ahora = datetime.now(UTC)
    # F901: último acceso hace 30 días, sin nada más → la más inactiva.
    crear_profe(db, ruta, "F901", ultimo_acceso_hace=30)
    # F902: acceso hace 40 días, pero una interacción del equipo hace 5 → cuenta la interacción.
    f902 = crear_profe(db, ruta, "F902", ultimo_acceso_hace=40)
    db.add(Interaccion(profe_id=f902.id, canal="llamada", resumen="Seguimiento", ts=ahora - timedelta(days=5)))
    # F903: acceso hace 20 días, evento hace 10 → cuenta el evento.
    f903 = crear_profe(db, ruta, "F903", ultimo_acceso_hace=20)
    db.add(Evento(profe_id=f903.id, tipo="login", payload={}, ts=ahora - timedelta(days=10)))
    # F904: sin accesos ni actividad → cuenta la fecha de alta (hace 200 días).
    crear_profe(db, ruta, "F904", ultimo_acceso_hace=None)
    # F905: acceso hace 25 días; un recordatorio automático hace 1 día NO es actividad suya.
    f905 = crear_profe(db, ruta, "F905", ultimo_acceso_hace=25)
    db.add(Interaccion(profe_id=f905.id, canal="recordatorio", resumen="Recordatorio", ts=ahora - timedelta(days=1)))
    db.flush()

    assert _codigos(client, cab, ruta=ruta.id) == ["F904", "F901", "F905", "F903", "F902"]

    fila = client.get("/api/admin/profes", headers=cab, params={"ruta": ruta.id, "q": "F903"}).json()["profes"][0]
    assert fila["dias_sin_interaccion"] == 10
    assert fila["paso_orden"] == 1 and fila["total_pasos"] == 3
    assert fila["tracker"] == ["en_curso", "pendiente", "pendiente"]


def test_filtros_semaforo_y_paginacion(client, cab, db, ruta):
    crear_profe(db, ruta, "F911", paso_actual=1, dias_en_paso=5)  # p50=10 → normal
    crear_profe(db, ruta, "F912", paso_actual=1, dias_en_paso=16)  # > p75=15 → más lento
    crear_profe(db, ruta, "F913", paso_actual=2, dias_en_paso=50)  # > 2×20 → parado
    crear_profe(db, ruta, "F914", paso_actual=1, dias_en_paso=1, ultimo_acceso_hace=20)  # inactiva → parado
    crear_profe(db, ruta, "F915", paso_actual=1, dias_en_paso=99, estado="pausada")  # no activa → sin semáforo
    db.flush()

    assert set(_codigos(client, cab, ruta=ruta.id, semaforo="parado")) == {"F913", "F914"}
    assert _codigos(client, cab, ruta=ruta.id, semaforo="mas_lento") == ["F912"]
    assert _codigos(client, cab, ruta=ruta.id, semaforo="normal") == ["F911"]
    assert _codigos(client, cab, ruta=ruta.id, estado="pausada") == ["F915"]
    paso2 = pasos_de(db, ruta.id)[1]
    assert _codigos(client, cab, ruta=ruta.id, paso=paso2.id) == ["F913"]

    pagina = client.get("/api/admin/profes", headers=cab, params={"ruta": ruta.id, "por_pagina": 2, "pagina": 2}).json()
    assert pagina["total"] == 5 and len(pagina["profes"]) == 2


def test_marcar_paso_hecho_abre_el_siguiente(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F921")
    p1, p2, _ = pasos_de(db, ruta.id)
    r = client.post(f"/api/admin/profes/{profe.id}/pasos/{p1.id}/hecho", headers=cab)
    assert r.status_code == 200, r.text
    g1 = db.get(ProgresoPaso, (profe.id, p1.id))
    g2 = db.get(ProgresoPaso, (profe.id, p2.id))
    db.refresh(g1)
    db.refresh(g2)
    assert (g1.estado, g1.completado_por) == ("hecho", "admin") and g1.fin is not None
    assert g2.estado == "en_curso" and g2.inicio is not None
    ev = db.query(Evento).filter(Evento.profe_id == profe.id, Evento.tipo == "paso_hecho").one()
    assert ev.payload == {"paso_id": p1.id, "completado_por": "admin"}
    # Dos veces el mismo paso → conflicto.
    assert client.post(f"/api/admin/profes/{profe.id}/pasos/{p1.id}/hecho", headers=cab).status_code == 409


def test_ficha_y_cambio_de_estado(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F931", paso_actual=2)
    r = client.patch(f"/api/admin/profes/{profe.id}", headers=cab, json={"estado": "pausada", "notas_llamada": "Ok"})
    assert r.status_code == 200, r.text
    ficha = client.get(f"/api/admin/profes/{profe.id}", headers=cab).json()
    assert ficha["estado"] == "pausada" and ficha["semaforo"] is None
    assert [p["estado"] for p in ficha["pasos"]] == ["hecho", "en_curso", "pendiente"]
    assert ficha["datos_personales"]["notas_llamada"] == "Ok"
    ev = next(h for h in ficha["historial"] if h["tipo"] == "estado")
    assert "Activa → Pausada" in ev["texto"]
    # El evento de cambio de estado no lleva datos personales.
    evento = db.query(Evento).filter(Evento.profe_id == profe.id, Evento.tipo == "estado").one()
    assert evento.payload == {"de": "activa", "a": "pausada"}


def test_interaccion_con_categoria_fija(client, cab, db, ruta):
    profe = crear_profe(db, ruta, "F941")
    url = f"/api/admin/profes/{profe.id}/interacciones"
    assert client.post(url, headers=cab, json={"canal": "whatsapp", "categoria": "inventada"}).status_code == 422
    r = client.post(
        url, headers=cab, json={"canal": "llamada", "categoria": "duda_oferta", "nota": "Le llamo el lunes"}
    )
    assert r.status_code == 201
    it = db.query(Interaccion).filter(Interaccion.profe_id == profe.id).one()
    assert it.resumen == "Duda sobre oferta · Le llamo el lunes"


def test_recordatorios_a_inactivas_sin_pii_en_logs(client, cab, db, ruta, caplog):
    inactiva = crear_profe(db, ruta, "F951", ultimo_acceso_hace=20)
    crear_profe(db, ruta, "F952", ultimo_acceso_hace=1)
    db.flush()
    caplog.set_level("INFO", logger="profes.email")
    r = client.post("/api/admin/recordatorios", headers=cab, json={"profe_ids": [str(inactiva.id)]})
    assert r.status_code == 200 and r.json()["codigos"] == ["F951"]
    assert (
        db.query(Interaccion).filter(Interaccion.profe_id == inactiva.id, Interaccion.canal == "recordatorio").count()
    )
    assert "F951" in caplog.text
    assert "@example.com" not in caplog.text and "Persona Inventada" not in caplog.text


def test_export_csv_seudonimizado(client, cab, db, ruta):
    crear_profe(db, ruta, "F961")
    db.flush()
    r = client.get("/api/admin/profes/export.csv", headers=cab, params={"ruta": ruta.id})
    assert r.status_code == 200
    contenido = r.text
    assert contenido.lstrip("\ufeff").startswith("codigo,programa,estado")
    assert "F961" in contenido
    assert "@example.com" not in contenido and "Persona Inventada" not in contenido
