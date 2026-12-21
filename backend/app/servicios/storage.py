"""Interfaz `Storage` para los ficheros (documentos de las profes y materiales de los cursos).

En local se usa RustFS (API S3, db/docker-compose.yml); en GCP será Cloud Storage (F3.3)
con la misma interfaz. Los buckets son privados: se accede con URLs firmadas temporales.
"""

from functools import lru_cache
from typing import Protocol

from app.config import ajustes


class Storage(Protocol):
    def guardar(self, ruta: str, contenido: bytes, content_type: str) -> None: ...

    def url_firmada(self, ruta: str, segundos: int, nombre_descarga: str | None = None) -> str: ...

    def borrar(self, ruta: str) -> None: ...


class StorageS3:
    """Bucket compatible con S3 (RustFS en local)."""

    def __init__(self) -> None:
        import boto3
        from botocore.config import Config

        a = ajustes()
        self.bucket = a.s3_bucket
        self.cliente = boto3.client(
            "s3",
            endpoint_url=a.s3_endpoint,
            aws_access_key_id=a.s3_access_key,
            aws_secret_access_key=a.s3_secret_key.get_secret_value(),
            region_name=a.s3_region,
            config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
        )

    def guardar(self, ruta: str, contenido: bytes, content_type: str) -> None:
        self.cliente.put_object(Bucket=self.bucket, Key=ruta, Body=contenido, ContentType=content_type)

    def url_firmada(self, ruta: str, segundos: int, nombre_descarga: str | None = None) -> str:
        params = {"Bucket": self.bucket, "Key": ruta}
        if nombre_descarga:
            params["ResponseContentDisposition"] = f'inline; filename="{nombre_descarga}"'
        return self.cliente.generate_presigned_url("get_object", Params=params, ExpiresIn=segundos)

    def borrar(self, ruta: str) -> None:
        self.cliente.delete_object(Bucket=self.bucket, Key=ruta)


class StorageMemoria:
    """Implementación en memoria para los tests."""

    def __init__(self) -> None:
        self.ficheros: dict[str, tuple[bytes, str]] = {}

    def guardar(self, ruta: str, contenido: bytes, content_type: str) -> None:
        self.ficheros[ruta] = (contenido, content_type)

    def url_firmada(self, ruta: str, segundos: int, nombre_descarga: str | None = None) -> str:
        return f"memoria://{ruta}?expira={segundos}"

    def borrar(self, ruta: str) -> None:
        self.ficheros.pop(ruta, None)


@lru_cache
def _storage_s3() -> StorageS3:
    return StorageS3()


def get_storage() -> Storage:
    return _storage_s3()
