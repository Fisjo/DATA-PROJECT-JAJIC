"""Validación de los ficheros que se suben desde el panel: tipo real (por su firma) y tamaño.

La extensión y el `content-type` del navegador no bastan: se comprueban los primeros bytes.
"""

from dataclasses import dataclass


class FicheroNoValido(ValueError):
    """Error con un mensaje en español para devolver tal cual al panel."""


@dataclass(frozen=True)
class TipoFichero:
    extension: str
    content_type: str


_PDF = TipoFichero("pdf", "application/pdf")
_PNG = TipoFichero("png", "image/png")
_JPG = TipoFichero("jpg", "image/jpeg")
_WEBP = TipoFichero("webp", "image/webp")
_DOCX = TipoFichero("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")

_EXTENSIONES = {
    "pdf": _PDF,
    "png": _PNG,
    "jpg": _JPG,
    "jpeg": _JPG,
    "webp": _WEBP,
    "docx": _DOCX,
}


def _por_firma(contenido: bytes) -> TipoFichero | None:
    if contenido.startswith(b"%PDF-"):
        return _PDF
    if contenido.startswith(b"\x89PNG\r\n\x1a\n"):
        return _PNG
    if contenido.startswith(b"\xff\xd8\xff"):
        return _JPG
    if contenido[:4] == b"RIFF" and contenido[8:12] == b"WEBP":
        return _WEBP
    if contenido.startswith(b"PK\x03\x04") and b"word/" in contenido[:4096]:
        return _DOCX
    return None


def validar_fichero(nombre: str, contenido: bytes, max_bytes: int) -> TipoFichero:
    """Devuelve el tipo del fichero o lanza FicheroNoValido. Admite PDF, imagen (PNG, JPG, WEBP) y DOCX."""
    if not contenido:
        raise FicheroNoValido("El fichero está vacío.")
    if len(contenido) > max_bytes:
        raise FicheroNoValido(f"El fichero supera el tamaño máximo de {max_bytes // (1024 * 1024)} MB.")
    extension = nombre.rsplit(".", 1)[-1].lower() if "." in nombre else ""
    esperado = _EXTENSIONES.get(extension)
    if esperado is None:
        raise FicheroNoValido("Tipo de fichero no admitido: sube un PDF, una imagen (PNG, JPG, WEBP) o un DOCX.")
    real = _por_firma(contenido)
    if real is None or real != esperado:
        raise FicheroNoValido("El contenido del fichero no coincide con su extensión.")
    return real


def nombre_seguro(nombre: str) -> str:
    """Nombre de fichero apto para una ruta del bucket (sin carpetas ni caracteres raros)."""
    base = nombre.replace("\\", "/").rsplit("/", 1)[-1]
    limpio = "".join(c if c.isalnum() or c in "._-" else "-" for c in base).strip(".-")
    return limpio[:120] or "fichero"
