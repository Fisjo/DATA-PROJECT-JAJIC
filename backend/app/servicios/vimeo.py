"""Vídeos de Vimeo: validar la URL pegada y, solo si hay VIMEO_TOKEN, subir un vídeo (tus-upload)."""

import re
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx

_HOSTS = {"vimeo.com", "www.vimeo.com", "player.vimeo.com"}
_RUTA_VIMEO = re.compile(r"^/(?:channels/[\w-]+/|groups/[\w-]+/videos/|showcase/\d+/video/)?(\d+)(?:/([0-9a-f]+))?/?$")
_RUTA_PLAYER = re.compile(r"^/video/(\d+)/?$")


class UrlVimeoNoValida(ValueError):
    pass


@dataclass(frozen=True)
class VideoVimeo:
    id: str
    url: str  # URL normalizada que se guarda en recurso.url
    embed: str  # URL para el <iframe> de la vista previa


def validar_url_vimeo(url: str) -> VideoVimeo:
    """Acepta vimeo.com/<id>, vimeo.com/<id>/<hash> y player.vimeo.com/video/<id>."""
    texto = (url or "").strip()
    partes = urlparse(texto)
    if partes.scheme not in {"http", "https"} or (partes.hostname or "").lower() not in _HOSTS:
        raise UrlVimeoNoValida("La URL tiene que ser de vimeo.com o player.vimeo.com.")
    host = partes.hostname.lower()
    if host == "player.vimeo.com":
        m = _RUTA_PLAYER.match(partes.path)
        if not m:
            raise UrlVimeoNoValida("No se reconoce el vídeo en esta URL de Vimeo.")
        video_id, hash_privado = m.group(1), None
        for par in partes.query.split("&"):
            if par.startswith("h="):
                hash_privado = par[2:]
    else:
        m = _RUTA_VIMEO.match(partes.path)
        if not m:
            raise UrlVimeoNoValida("No se reconoce el vídeo en esta URL de Vimeo.")
        video_id, hash_privado = m.group(1), m.group(2)
    url_normal = f"https://vimeo.com/{video_id}" + (f"/{hash_privado}" if hash_privado else "")
    embed = f"https://player.vimeo.com/video/{video_id}" + (f"?h={hash_privado}" if hash_privado else "")
    return VideoVimeo(id=video_id, url=url_normal, embed=embed)


class ErrorVimeo(RuntimeError):
    pass


def subir_a_vimeo(token: str, titulo: str, contenido: bytes) -> VideoVimeo:
    """Sube un vídeo con la API de Vimeo (método tus). Solo se llama si existe VIMEO_TOKEN."""
    cabeceras = {
        "Authorization": f"bearer {token}",
        "Content-Type": "application/json",
        "Accept": "application/vnd.vimeo.*+json;version=3.4",
    }
    with httpx.Client(timeout=120) as cliente:
        r = cliente.post(
            "https://api.vimeo.com/me/videos",
            headers=cabeceras,
            json={"upload": {"approach": "tus", "size": str(len(contenido))}, "name": titulo},
        )
        if r.status_code >= 300:
            raise ErrorVimeo("Vimeo no aceptó la subida (revisa el token y sus permisos).")
        datos = r.json()
        subida = cliente.patch(
            datos["upload"]["upload_link"],
            headers={
                "Tus-Resumable": "1.0.0",
                "Upload-Offset": "0",
                "Content-Type": "application/offset+octet-stream",
            },
            content=contenido,
        )
        if subida.status_code >= 300:
            raise ErrorVimeo("La subida del vídeo a Vimeo se ha interrumpido.")
    return validar_url_vimeo(datos["link"])


def es_video(contenido: bytes) -> bool:
    """Comprobación mínima de que el fichero es un vídeo (MP4/MOV o WEBM)."""
    return contenido[4:8] == b"ftyp" or contenido.startswith(b"\x1a\x45\xdf\xa3")
