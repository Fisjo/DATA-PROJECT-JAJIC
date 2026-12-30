"""Listas fijas del panel que NO son contenido de los cursos (esos salen de la BBDD, R5).

Las categorías de interacción limitan el texto libre que el equipo escribe sobre una profe
(privacidad, ver docs/preguntas-empresa.md): categoría fija + nota corta opcional.

`CAMPOS_PERFIL` son las preguntas del perfil de la profe (alta y ficha). Para añadir una pregunta basta
con una línea aquí: el panel la pinta sola. Las respuestas se guardan en
`profe_datos_personales.formulario_inicial`. No pedir datos de salud, economía ni nada que no haga falta.
"""

from app.esquemas import CampoPerfil, Opcion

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


def _campo(clave: str, texto: str, seccion: str, tipo: str, opciones: dict[str, str] | None = None, **extra):
    lista = [Opcion(clave=k, texto=v) for k, v in (opciones or {}).items()]
    return CampoPerfil(clave=clave, texto=texto, seccion=seccion, tipo=tipo, opciones=lista, **extra)


_INGLES = "Inglés"
_FORMACION = "Formación y experiencia"
_MUDANZA = "Su mudanza"
_APOYO = "Cómo acompañarla"

CAMPOS_PERFIL: list[CampoPerfil] = [
    _campo("nivel_ingles", "Nivel de inglés", _INGLES, "opcion", {n: n for n in ("A2", "B1", "B2", "C1", "C2")}),
    _campo(
        "ingles_acreditado",
        "¿Lo tiene acreditado?",
        _INGLES,
        "opcion",
        {"si": "Sí, título oficial", "examen": "Tiene fecha de examen", "no": "Todavía no"},
    ),
    _campo("titulacion", "Titulación", _FORMACION, "texto"),
    _campo("experiencia_anios", "Años de experiencia", _FORMACION, "numero"),
    _campo(
        "asignaturas",
        "Asignaturas",
        _FORMACION,
        "varias",
        {
            a: a
            for a in (
                "Inglés",
                "Español",
                "Lengua",
                "Matemáticas",
                "Física y Química",
                "Biología y Geología",
                "Historia",
                "Educación Física",
                "Música",
                "Arte",
            )
        },
        programas=["secundaria"],
    ),
    _campo(
        "experiencia_extranjero",
        "¿Ha vivido fuera antes?",
        _FORMACION,
        "opcion",
        {"si": "Sí", "no": "Sería la primera vez"},
    ),
    _campo("fecha_mudanza", "¿Cuándo quiere irse?", _MUDANZA, "fecha"),
    _campo(
        "viaja_con",
        "¿Con quién se muda?",
        _MUDANZA,
        "varias",
        {
            "sola": "Por su cuenta",
            "pareja": "En pareja",
            "familia": "Con hijos",
            "amistad": "Con amistades",
            "mascota": "Con mascota",
        },
    ),
    _campo(
        "alojamiento",
        "Alojamiento",
        _MUDANZA,
        "opcion",
        {"resuelto": "Ya lo tiene", "buscando": "Está buscando", "ayuda": "Necesita ayuda"},
    ),
    _campo(
        "canal_preferido",
        "Prefiere que le escribamos por",
        _APOYO,
        "opcion",
        {"whatsapp": "WhatsApp", "email": "Email", "llamada": "Llamada"},
    ),
    _campo(
        "disponibilidad",
        "Mejor momento para hablar",
        _APOYO,
        "opcion",
        {"manana": "Mañanas", "tarde": "Tardes", "finde": "Fines de semana"},
    ),
    _campo(
        "refuerzo",
        "Necesita más apoyo con",
        _APOYO,
        "varias",
        {
            "ingles": "Inglés",
            "papeles": "Papeles",
            "entrevistas": "Entrevistas",
            "vivienda": "Vivienda",
            "confianza": "Confianza",
        },
    ),
    _campo(
        "como_nos_conocio",
        "¿Cómo nos conoció?",
        _APOYO,
        "opcion",
        {
            "instagram": "Instagram",
            "tiktok": "TikTok",
            "recomendación": "Recomendación",
            "web": "Web",
            "otro": "Otro",
        },
    ),
]
