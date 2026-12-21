"""Configuración por variables de entorno (o backend/.env). Nunca secretos en el código (R2)."""

from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Ajustes(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "postgresql+psycopg://profes:profes@localhost:5432/profes"

    s3_endpoint: str = "http://localhost:9000"
    s3_access_key: str = "profes"
    s3_secret_key: SecretStr = SecretStr("profes-secret")
    s3_bucket: str = "documentos"
    s3_region: str = "us-east-1"
    url_firmada_segundos: int = 300

    cors_origins: list[str] = ["http://localhost:5173"]
    max_fichero_mb: int = 10

    vimeo_token: SecretStr | None = None

    codigo_prefijo: str = "P"

    # Semáforo (README §2)
    dias_inactividad: int = 14
    muestra_minima_historico: int = 10

    @property
    def vimeo_activo(self) -> bool:
        return bool(self.vimeo_token and self.vimeo_token.get_secret_value().strip())


@lru_cache
def ajustes() -> Ajustes:
    return Ajustes()
