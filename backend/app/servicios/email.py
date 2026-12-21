"""Envío de emails. En local es un mock que escribe en consola SIN datos personales (R1)."""

import logging

log = logging.getLogger("profes.email")


def enviar_recordatorio(codigo_profe: str, dias_sin_actividad: int) -> None:
    # Solo el código seudonimizado: ni nombre ni email en los logs.
    log.info("[email mock] recordatorio de inactividad a la profe %s (%s días)", codigo_profe, dias_sin_actividad)
