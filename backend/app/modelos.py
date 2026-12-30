"""Mapeo SQLAlchemy de las tablas que ya existen en db/00_schema.sql.

El esquema NO se crea desde aquí (no hay create_all ni Alembic hasta que se decida F1.6):
la fuente de verdad es db/00_schema.sql. Si cambia una tabla, se cambia allí y aquí.
Los datos personales de la profe solo están en ProfeDatosPersonales (R1).
"""

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import BigInteger, Boolean, Date, DateTime, Float, ForeignKey, Integer, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Programa(Base):
    __tablename__ = "programa"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(Text)


class Ruta(Base):
    __tablename__ = "ruta"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    programa_id: Mapped[int] = mapped_column(ForeignKey("programa.id"))
    pais: Mapped[str] = mapped_column(Text, default="IE")
    nombre: Mapped[str] = mapped_column(Text)
    activa: Mapped[bool] = mapped_column(Boolean, default=True)

    programa: Mapped[Programa] = relationship()


class Paso(Base):
    __tablename__ = "paso"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ruta_id: Mapped[int] = mapped_column(ForeignKey("ruta.id"))
    orden: Mapped[int] = mapped_column(Integer)
    nombre: Mapped[str] = mapped_column(Text)
    descripcion: Mapped[str | None] = mapped_column(Text)
    dias_esperados: Mapped[int | None] = mapped_column(Integer)
    requiere_documento: Mapped[bool] = mapped_column(Boolean, default=False)
    hito_codigo: Mapped[str | None] = mapped_column(Text)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)


class Recurso(Base):
    __tablename__ = "recurso"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    paso_id: Mapped[int] = mapped_column(ForeignKey("paso.id"))
    tipo: Mapped[str] = mapped_column(Text)
    titulo: Mapped[str] = mapped_column(Text)
    url: Mapped[str | None] = mapped_column(Text)
    storage_path: Mapped[str | None] = mapped_column(Text)


class UsuarioEquipo(Base):
    __tablename__ = "usuario_equipo"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(Text)
    rol: Mapped[str] = mapped_column(Text, default="admin")


class Profe(Base):
    __tablename__ = "profe"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    codigo: Mapped[str] = mapped_column(Text)
    ruta_id: Mapped[int] = mapped_column(ForeignKey("ruta.id"))
    estado: Mapped[str] = mapped_column(Text, default="activa")
    fecha_alta: Mapped[date] = mapped_column(Date, default=date.today)
    ultimo_acceso: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    ruta: Mapped[Ruta] = relationship()
    datos: Mapped["ProfeDatosPersonales"] = relationship(back_populates="profe", uselist=False)


class Ciudad(Base):
    __tablename__ = "ciudad"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(Text)
    pais: Mapped[str] = mapped_column(Text)
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)


class ProfeDatosPersonales(Base):
    """Única tabla con datos personales de la profe (R1)."""

    __tablename__ = "profe_datos_personales"
    profe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profe.id"), primary_key=True)
    nombre: Mapped[str] = mapped_column(Text)
    email: Mapped[str] = mapped_column(Text)
    telefono: Mapped[str | None] = mapped_column(Text)
    formulario_inicial: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    notas_llamada: Mapped[str | None] = mapped_column(Text)
    ciudad_origen_id: Mapped[int | None] = mapped_column(ForeignKey("ciudad.id"))
    ciudad_destino_id: Mapped[int | None] = mapped_column(ForeignKey("ciudad.id"))
    en_destino: Mapped[bool] = mapped_column(Boolean, default=False)

    profe: Mapped[Profe] = relationship(back_populates="datos")

    def __repr__(self) -> str:  # nunca imprimir PII por accidente en logs o trazas
        return f"<ProfeDatosPersonales profe_id={self.profe_id}>"


class ProgresoPaso(Base):
    __tablename__ = "progreso_paso"
    profe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profe.id"), primary_key=True)
    paso_id: Mapped[int] = mapped_column(ForeignKey("paso.id"), primary_key=True)
    estado: Mapped[str] = mapped_column(Text, default="pendiente")
    inicio: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    fin: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completado_por: Mapped[str | None] = mapped_column(Text)


class TipoDocumento(Base):
    __tablename__ = "tipo_documento"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(Text)
    descripcion: Mapped[str | None] = mapped_column(Text)


class Documento(Base):
    __tablename__ = "documento"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    profe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profe.id"))
    paso_id: Mapped[int | None] = mapped_column(ForeignKey("paso.id"))
    tipo_documento_id: Mapped[int] = mapped_column(ForeignKey("tipo_documento.id"))
    storage_path: Mapped[str] = mapped_column(Text)
    nombre_fichero: Mapped[str] = mapped_column(Text)
    metadatos: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    estado: Mapped[str] = mapped_column(Text, default="subido")
    subido_en: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Evento(Base):
    """Log de lo que pasa. El payload NUNCA lleva datos personales (R1)."""

    __tablename__ = "evento"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    profe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profe.id"))
    tipo: Mapped[str] = mapped_column(Text)
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Interaccion(Base):
    __tablename__ = "interaccion"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    profe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profe.id"))
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuario_equipo.id"))
    canal: Mapped[str] = mapped_column(Text)
    resumen: Mapped[str | None] = mapped_column(Text)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
