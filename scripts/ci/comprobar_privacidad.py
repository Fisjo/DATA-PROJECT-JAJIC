"""Busca datos personales y ficheros prohibidos en el repo (AGENTS.md §4, §5 y §7).

    python scripts/ci/comprobar_privacidad.py                      # todos los ficheros versionados
    python scripts/ci/comprobar_privacidad.py --desde origin/main  # y también cada commit de la rama

Lo segundo hace falta porque un dato borrado en un commit posterior sigue visible en el historial del PR.
Solo usa la biblioteca estándar. Los logs del CI son públicos: NUNCA imprime el dato, solo dónde está.
Los secretos (claves, tokens) los busca gitleaks; esto cubre lo que gitleaks no conoce.
"""

import argparse
import re
import subprocess
import sys
from collections.abc import Iterator
from pathlib import PurePosixPath

# Únicos ficheros con el histórico real seudonimizado (AGENTS.md §5).
DATOS_PERMITIDOS = {"data/DatosDataProject.csv", "data/DatosDataProject.xlsx"}

# Emails reales que pueden aparecer. Añadir uno aquí es una decisión: que se vea en la revisión del PR.
EMAILS_PERMITIDOS = {
    "mherrera@edem.es",  # contacto del proyecto, en la documentación
    "noreply@anthropic.com",
    "git@github.com",
}
# Dominios reservados para ejemplos (RFC 2606), más el «ana@x.com» de un comentario del esquema.
DOMINIOS_FICTICIOS = re.compile(r"(^|\.)(example\.(com|org|net|es)|example|test|invalid|localhost|x\.com)$", re.I)

EXTENSIONES_PROHIBIDAS = {
    ".csv", ".tsv", ".xls", ".xlsx", ".ods", ".parquet", ".dump", ".backup", ".bak", ".sqlite", ".sqlite3", ".db",
    ".pem", ".key", ".p12", ".pfx", ".jks", ".tfstate", ".tfvars", ".zip", ".rar", ".7z", ".gz", ".tgz", ".tar",
    ".pdf", ".doc", ".docx", ".odt", ".eml", ".msg", ".mbox", ".vcf", ".log",
}  # fmt: skip
NOMBRES_PROHIBIDOS = re.compile(
    r"^(\.env(\..+)?|credentials.*\.json|service-account.*\.json|.*-sa-key\.json|id_(rsa|ed25519|ecdsa))$", re.I
)
NOMBRES_PERMITIDOS = {".env.example"}

# Generados: están llenos de números y hashes que parecen teléfonos.
SIN_CONTENIDO = re.compile(r"(^|/)(package-lock\.json|uv\.lock)$|\.(svg|png|jpe?g|webp|gif|ico|woff2?|ttf)$", re.I)

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})")
CODIGO_REAL = re.compile(r"\bprofe[ _-]?\d{3,4}\b", re.I)
DNI = re.compile(r"(?<![\w-])([XYZ]?)(\d{7,8})[ -]?([A-HJ-NP-TV-Z])(?![\w-])", re.I)
IBAN = re.compile(r"\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b")
TELEFONO = re.compile(
    r"(?<![\w.,/#-])"
    r"(?:(?:\+|00)(?:34|353)[ .-]?\d{2,3}(?:[ .-]?\d{2,4}){2,3}|[67]\d{2}([ .-]?)\d{3}\1\d{3})"
    r"(?![\w.,-]*\d)"
)
TELEFONO_FICTICIO = re.compile(r"^(?:(?:\+|00)34)?600000\d{0,3}$")


def _dni_valido(inicial: str, numero: str, letra: str) -> bool:
    if len(numero) != (7 if inicial else 8):
        return False
    prefijo = {"": "", "X": "0", "Y": "1", "Z": "2"}[inicial.upper()]
    return "TRWAGMYFPDXBNJZSQVHLCKE"[int(prefijo + numero) % 23] == letra.upper()


def _iban_valido(texto: str) -> bool:
    iban = texto.replace(" ", "")
    girado = iban[4:] + iban[:4]
    return 15 <= len(iban) <= 34 and int("".join(str(int(c, 36)) for c in girado)) % 97 == 1


def revisar_linea(linea: str) -> list[str]:
    """Tipos de dato personal que hay en la línea (nunca el dato)."""
    hallazgos = []
    if any(
        m[0].lower() not in EMAILS_PERMITIDOS and not DOMINIOS_FICTICIOS.search(m[1]) for m in EMAIL.finditer(linea)
    ):
        hallazgos.append("email que no es de example.com")
    if CODIGO_REAL.search(linea):
        hallazgos.append("código de profe del histórico real")
    if any(_dni_valido(*m.groups()) for m in DNI.finditer(linea)):
        hallazgos.append("DNI o NIE válido")
    if any(_iban_valido(m[0]) for m in IBAN.finditer(linea)):
        hallazgos.append("IBAN válido")
    if any(not TELEFONO_FICTICIO.match(re.sub(r"[ .-]", "", m[0])) for m in TELEFONO.finditer(linea)):
        hallazgos.append("teléfono (los ficticios son 600 000 xxx)")
    return hallazgos


def revisar_ruta(ruta: str) -> str | None:
    """Motivo por el que ese fichero no puede estar en el repo, o None."""
    p = PurePosixPath(ruta)
    if ruta in DATOS_PERMITIDOS or p.name in NOMBRES_PERMITIDOS:
        return None
    if p.parts[0] == "data":
        return "en data/ solo va el histórico de referencia"
    if NOMBRES_PROHIBIDOS.match(p.name):
        return "fichero de configuración con secretos o credenciales"
    if p.suffix.lower() in EXTENSIONES_PROHIBIDAS:
        return f"los ficheros {p.suffix.lower()} no se suben (datos, documentos, claves o copias)"
    return None


def _git(*args: str) -> bytes:
    return subprocess.run(["git", *args], check=True, capture_output=True).stdout


def _rutas(salida: bytes) -> list[str]:
    return [r for r in salida.decode("utf-8", "replace").split("\0") if r]


def _con_contenido(ruta: str) -> bool:
    return ruta not in DATOS_PERMITIDOS and not SIN_CONTENIDO.search(ruta)


def revisar_arbol() -> Iterator[str]:
    for ruta in _rutas(_git("ls-files", "-z")):
        if motivo := revisar_ruta(ruta):
            yield f"{ruta}: {motivo}"
        if not _con_contenido(ruta):
            continue
        contenido = _git("show", f":{ruta}")
        if b"\0" in contenido:
            continue
        for n, linea in enumerate(contenido.decode("utf-8", "replace").splitlines(), 1):
            for hallazgo in revisar_linea(linea):
                yield f"{ruta}:{n}: {hallazgo}"


def revisar_commits(desde: str) -> Iterator[str]:
    """Lo que añade cada commit de la rama, y su mensaje."""
    for commit in _git("rev-list", "--no-merges", f"{desde}..HEAD").decode().split():
        corto = commit[:9]
        mensaje = _git("show", "-s", "--format=%B", commit).decode("utf-8", "replace")
        for linea in mensaje.splitlines():
            if re.match(r"(co-authored-by|signed-off-by):", linea, re.I):
                continue  # la autoría de git es pública de todas formas
            for hallazgo in revisar_linea(linea):
                yield f"mensaje del commit {corto}: {hallazgo}"
        ficheros = _git("diff-tree", "-r", "--root", "--no-commit-id", "--name-only", "-z", "--diff-filter=d", commit)
        for ruta in _rutas(ficheros):
            if motivo := revisar_ruta(ruta):
                yield f"commit {corto}, {ruta}: {motivo}"
            if not _con_contenido(ruta):
                continue
            diff = _git("show", "--format=", "--unified=0", "--no-color", "--no-ext-diff", commit, "--", ruta)
            for linea in diff.decode("utf-8", "replace").splitlines():
                if linea.startswith("+") and not linea.startswith("+++ "):
                    for hallazgo in revisar_linea(linea[1:]):
                        yield f"commit {corto}, {ruta}: {hallazgo}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--desde", help="revisar también los commits que no están en esta referencia")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    hallazgos = list(revisar_arbol())
    if args.desde:
        hallazgos += revisar_commits(args.desde)
    if not hallazgos:
        print("Sin datos personales ni ficheros prohibidos.")
        return 0
    print(f"{len(hallazgos)} posible(s) dato(s) sensible(s). No se muestra el valor porque este log es público:\n")
    for h in dict.fromkeys(hallazgos):
        print(f"  - {h}")
    print(
        "\nSi es real: quítalo, reescribe los commits de TU rama (el historial también se ve) y avisa al equipo."
        "\nSi es inventado: usa example.com, +34 600 000 xxx y códigos F001."
        "\nSi es una excepción justificada: añádela a scripts/ci/comprobar_privacidad.py con su motivo."
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
