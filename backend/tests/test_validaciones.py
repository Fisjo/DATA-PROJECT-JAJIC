import pytest

from app.servicios.ficheros import FicheroNoValido, nombre_seguro, validar_fichero
from app.servicios.vimeo import UrlVimeoNoValida, validar_url_vimeo

MB = 1024 * 1024
PDF = b"%PDF-1.4\n%ficticio\n"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 20
DOCX = b"PK\x03\x04" + b"\x00" * 26 + b"word/document.xml"


@pytest.mark.parametrize(
    ("nombre", "contenido", "ext"), [("a.pdf", PDF, "pdf"), ("b.PNG", PNG, "png"), ("c.docx", DOCX, "docx")]
)
def test_ficheros_admitidos(nombre, contenido, ext):
    assert validar_fichero(nombre, contenido, MB).extension == ext


def test_fichero_demasiado_grande():
    with pytest.raises(FicheroNoValido, match="tamaño máximo"):
        validar_fichero("a.pdf", PDF + b"0" * MB, MB)


def test_tipo_no_admitido():
    with pytest.raises(FicheroNoValido, match="no admitido"):
        validar_fichero("script.exe", b"MZ\x90\x00", MB)


def test_extension_que_no_coincide_con_el_contenido():
    with pytest.raises(FicheroNoValido, match="no coincide"):
        validar_fichero("falso.pdf", PNG, MB)


def test_fichero_vacio():
    with pytest.raises(FicheroNoValido, match="vacío"):
        validar_fichero("a.pdf", b"", MB)


def test_nombre_seguro_quita_carpetas_y_caracteres_raros():
    assert nombre_seguro("../../etc/pass wd.pdf") == "pass-wd.pdf"
    assert nombre_seguro("C:\\docs\\guía.pdf") == "guía.pdf"


@pytest.mark.parametrize(
    ("url", "esperada", "embed"),
    [
        ("https://vimeo.com/76979871", "https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871"),
        ("https://www.vimeo.com/76979871/", "https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871"),
        (
            "https://vimeo.com/76979871/a1b2c3d4e5",
            "https://vimeo.com/76979871/a1b2c3d4e5",
            "https://player.vimeo.com/video/76979871?h=a1b2c3d4e5",
        ),
        (
            "https://player.vimeo.com/video/76979871",
            "https://vimeo.com/76979871",
            "https://player.vimeo.com/video/76979871",
        ),
        (
            "https://vimeo.com/channels/staffpicks/76979871",
            "https://vimeo.com/76979871",
            "https://player.vimeo.com/video/76979871",
        ),
    ],
)
def test_urls_de_vimeo_validas(url, esperada, embed):
    v = validar_url_vimeo(url)
    assert (v.url, v.embed) == (esperada, embed)


@pytest.mark.parametrize(
    "url",
    [
        "https://youtube.com/watch?v=abc",
        "https://vimeo.com.example.com/123",
        "https://vimeo.com/usuario",
        "ftp://vimeo.com/123",
        "javascript:alert(1)",
        "",
    ],
)
def test_urls_de_vimeo_no_validas(url):
    with pytest.raises(UrlVimeoNoValida):
        validar_url_vimeo(url)
