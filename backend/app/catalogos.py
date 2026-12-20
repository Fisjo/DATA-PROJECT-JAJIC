"""Listas fijas del panel que NO son contenido de los cursos (esos salen de la BBDD, R5).

Las categorías de interacción limitan el texto libre que el equipo escribe sobre una profe
(privacidad, ver docs/preguntas-empresa.md): categoría fija + nota corta opcional.
"""

CATEGORIAS_INTERACCION: dict[str, str] = {
    "documentos_pendientes": "Documentos pendientes",
    "duda_paso": "Duda sobre el paso actual",
    "duda_oferta": "Duda sobre oferta",
    "seguimiento": "Seguimiento",
    "animo": "Ánimo y acompañamiento",
    "otro": "Otro",
}

TEXTO_ESTADO_PROFE = {"activa": "Activa", "pausada": "Pausada", "llegada": "Llegada", "baja": "Baja"}

TEXTO_COMPLETADO_POR = {"profe": "la profe", "admin": "el equipo", "documento": "un documento validado"}

TEXTO_SEMAFORO = {
    "normal": "Dentro de lo normal",
    "mas_lento": "Va un poco más lento",
    "parado": "Más largo de lo habitual",
}

TEXTO_CANAL = {"whatsapp": "WhatsApp", "email": "Email", "llamada": "Llamada", "recordatorio": "Recordatorio"}
