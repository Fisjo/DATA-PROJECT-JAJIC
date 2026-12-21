"""Esquemas Pydantic de la API del panel (/api/admin). Los nombres siguen al ER del README §4."""

import uuid
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints

EstadoProfe = Literal["activa", "pausada", "llegada", "baja"]
EstadoSemaforo = Literal["normal", "mas_lento", "parado"]
EstadoPaso = Literal["pendiente", "en_curso", "hecho"]
Canal = Literal["whatsapp", "email", "llamada", "recordatorio"]
TipoRecurso = Literal["video", "enlace", "material"]

Texto = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
TextoLargo = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]


# ---------- Comunes ----------


class Mensaje(BaseModel):
    mensaje: str


class UsuarioEquipoOut(BaseModel):
    id: int
    email: str
    rol: str


class Referencia(BaseModel):
    p50: float
    p75: float
    p90: float
    fuente: Literal["historico", "dias_esperados"]


# ---------- Lista y ficha de profes ----------


class ProfeFila(BaseModel):
    id: uuid.UUID
    codigo: str
    nombre: str
    estado: EstadoProfe
    programa: str
    ruta_id: int
    ruta: str
    paso_id: int | None
    paso_orden: int | None
    paso_nombre: str | None
    total_pasos: int
    dias_en_paso: int | None
    ultima_interaccion: datetime
    dias_sin_interaccion: int
    semaforo: EstadoSemaforo | None
    tracker: list[EstadoPaso]


class PaginaProfes(BaseModel):
    total: int
    pagina: int
    por_pagina: int
    profes: list[ProfeFila]


class PasoProgreso(BaseModel):
    paso_id: int
    orden: int
    nombre: str
    activo: bool
    requiere_documento: bool
    estado: EstadoPaso
    inicio: datetime | None
    fin: datetime | None
    completado_por: str | None
    dias: int | None
    dias_esperados: int | None
    referencia: Referencia | None


class DocumentoOut(BaseModel):
    id: uuid.UUID
    profe_id: uuid.UUID
    codigo: str
    paso_id: int | None
    paso_nombre: str | None
    tipo: str
    tipo_descripcion: str | None
    nombre_fichero: str
    estado: Literal["subido", "validado", "rechazado"]
    motivo_rechazo: str | None
    subido_en: datetime


class ElementoHistorial(BaseModel):
    clase: Literal["evento", "interaccion"]
    tipo: str
    texto: str
    ts: datetime
    autor: str | None = None


class DatosPersonales(BaseModel):
    nombre: str
    email: str
    telefono: str | None
    formulario_inicial: dict[str, Any]
    notas_llamada: str | None


class FichaProfe(BaseModel):
    id: uuid.UUID
    codigo: str
    estado: EstadoProfe
    fecha_alta: date
    programa: str
    ruta_id: int
    ruta: str
    pais: str
    semaforo: EstadoSemaforo | None
    dias_en_paso: int | None
    dias_sin_interaccion: int
    ultima_interaccion: datetime
    pasos: list[PasoProgreso]
    documentos: list[DocumentoOut]
    historial: list[ElementoHistorial]
    datos_personales: DatosPersonales


class ProfePatch(BaseModel):
    estado: EstadoProfe | None = None
    nombre: Texto | None = None
    email: EmailStr | None = None
    telefono: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)] | None = None
    formulario_inicial: dict[str, Any] | None = None
    notas_llamada: TextoLargo | None = None


class InteraccionIn(BaseModel):
    canal: Literal["whatsapp", "email", "llamada"]
    categoria: str
    nota: Annotated[str, StringConstraints(strip_whitespace=True, max_length=280)] | None = None


class RecordatoriosIn(BaseModel):
    profe_ids: list[uuid.UUID] | None = None
    dias_minimos: int = Field(default=14, ge=1)


class RecordatoriosOut(BaseModel):
    enviados: int
    codigos: list[str]


# ---------- Alta de usuarios ----------


class AltaProfe(BaseModel):
    tipo: Literal["profe"]
    nombre: Texto
    email: EmailStr
    telefono: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)] | None = None
    ruta_id: int
    formulario_inicial: dict[str, Any] = Field(default_factory=dict)
    notas_llamada: TextoLargo | None = None
    pasos_hechos: list[int] = Field(default_factory=list)


class AltaEquipo(BaseModel):
    tipo: Literal["equipo"]
    email: EmailStr
    rol: Literal["admin", "equipo"] = "equipo"


class Credenciales(BaseModel):
    estado: Literal["pendiente"]
    mensaje: str


class AltaOut(BaseModel):
    tipo: Literal["profe", "equipo"]
    id: str
    codigo: str | None = None
    credenciales: Credenciales


# ---------- Catálogo: programas, rutas, pasos y recursos ----------


class ProgramaIn(BaseModel):
    nombre: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, min_length=1, max_length=60)]


class ProgramaOut(BaseModel):
    id: int
    nombre: str


class RutaIn(BaseModel):
    programa_id: int
    pais: Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, min_length=2, max_length=2)] = "IE"
    nombre: Texto


class RutaPatch(BaseModel):
    nombre: Texto | None = None
    pais: Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, min_length=2, max_length=2)] | None = (
        None
    )
    activa: bool | None = None


class RutaOut(BaseModel):
    id: int
    programa_id: int
    programa: str
    pais: str
    nombre: str
    activa: bool
    total_pasos: int
    profes: int


class RecursoOut(BaseModel):
    id: int
    paso_id: int
    tipo: TipoRecurso
    titulo: str
    url: str | None
    embed: str | None = None
    es_fichero: bool


class PasoIn(BaseModel):
    nombre: Texto
    descripcion: TextoLargo | None = None
    dias_esperados: int | None = Field(default=None, ge=0, le=3650)
    requiere_documento: bool = False
    hito_codigo: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] | None = None


class PasoPatch(BaseModel):
    nombre: Texto | None = None
    descripcion: TextoLargo | None = None
    dias_esperados: int | None = Field(default=None, ge=0, le=3650)
    requiere_documento: bool | None = None
    hito_codigo: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] | None = None
    activo: bool | None = None


class PasoOut(BaseModel):
    id: int
    ruta_id: int
    orden: int
    nombre: str
    descripcion: str | None
    dias_esperados: int | None
    requiere_documento: bool
    hito_codigo: str | None
    activo: bool
    con_progreso: int
    recursos: list[RecursoOut]


class ReordenarIn(BaseModel):
    paso_ids: list[int]


class RecursoIn(BaseModel):
    tipo: Literal["video", "enlace"]
    titulo: Texto
    url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=8, max_length=500)]


class RecursoPatch(BaseModel):
    titulo: Texto | None = None
    url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=8, max_length=500)] | None = None


class UrlFirmada(BaseModel):
    url: str
    expira_en_segundos: int


# ---------- Documentos, resumen y métricas ----------


class DocumentoPatch(BaseModel):
    estado: Literal["validado", "rechazado"]
    motivo: Annotated[str, StringConstraints(strip_whitespace=True, max_length=280)] | None = None


class Contador(BaseModel):
    clave: str
    texto: str
    total: int


class PasoContador(BaseModel):
    ruta: str
    orden: int
    paso: str
    total: int


class Resumen(BaseModel):
    profes_activas: int
    inactivas: int
    documentos_pendientes: int
    altas_mes: int
    por_programa: list[Contador]
    por_paso: list[PasoContador]
    semaforo: list[Contador]


class DuracionPaso(BaseModel):
    paso_id: int
    orden: int
    paso: str
    dias_esperados: int | None
    muestra: int
    mediana: float | None
    p90: float | None


class DuracionesRuta(BaseModel):
    ruta_id: int
    ruta: str
    programa: str
    pasos: list[DuracionPaso]


class Opcion(BaseModel):
    clave: str
    texto: str


class ConfigPanel(BaseModel):
    vimeo_subida: bool
    max_fichero_mb: int
    categorias_interaccion: list[Opcion]
    dias_inactividad: int
