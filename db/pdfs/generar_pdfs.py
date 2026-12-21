"""Genera un PDF de relleno por cada documento de la base de datos y lo sube al bucket S3.

Lee la tabla `documento`, crea un PDF mínimo con una frase de ejemplo y lo sube a su storage_path.
Deja el bucket sincronizado con la tabla: sube los que faltan, reescribe los existentes y borra
los que ya no están en la base de datos. Se puede ejecutar las veces que haga falta.
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import boto3
import psycopg
from botocore.config import Config

BUCKET = os.environ["S3_BUCKET"]
PREFIJO = "profes/"


def pdf(texto: str) -> bytes:
    """PDF de una página con una línea de texto (Helvetica estándar, sin librerías)."""
    texto = texto.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    flujo = f"BT /F1 14 Tf 72 780 Td ({texto}) Tj ET".encode("latin-1", "replace")
    objetos = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(flujo) + flujo + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ]
    salida = b"%PDF-1.4\n"
    posiciones = []
    for i, objeto in enumerate(objetos, 1):
        posiciones.append(len(salida))
        salida += b"%d 0 obj\n" % i + objeto + b"\nendobj\n"
    xref = len(salida)
    salida += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objetos) + 1)
    salida += b"".join(b"%010d 00000 n \n" % p for p in posiciones)
    salida += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objetos) + 1, xref)
    return salida


def claves_en_bucket(s3) -> set[str]:
    paginas = s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET, Prefix=PREFIJO)
    return {o["Key"] for pagina in paginas for o in pagina.get("Contents", [])}


def main() -> int:
    with psycopg.connect(
        host=os.environ.get("PGHOST", "postgres"),
        user=os.environ["PGUSER"],
        password=os.environ["PGPASSWORD"],
        dbname=os.environ["PGDATABASE"],
    ) as conn:
        filas = conn.execute(
            """SELECT d.storage_path, p.codigo, t.nombre
               FROM documento d
               JOIN profe p ON p.id = d.profe_id
               JOIN tipo_documento t ON t.id = d.tipo_documento_id"""
        ).fetchall()

    s3 = boto3.client(
        "s3",
        endpoint_url=os.environ["S3_ENDPOINT"],
        aws_access_key_id=os.environ["S3_ACCESS_KEY"],
        aws_secret_access_key=os.environ["S3_SECRET_KEY"],
        region_name="us-east-1",
        config=Config(s3={"addressing_style": "path"}),
    )

    def subir(fila):
        ruta, codigo, tipo = fila
        texto = f"Documento ficticio: esto es un ejemplo de documento de la profe {codigo} ({tipo})"
        s3.put_object(Bucket=BUCKET, Key=ruta, Body=pdf(texto), ContentType="application/pdf")

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(subir, filas))  # list() para que salten las excepciones

    esperadas = {f[0] for f in filas}
    sobrantes = sorted(claves_en_bucket(s3) - esperadas)
    for i in range(0, len(sobrantes), 1000):
        s3.delete_objects(
            Bucket=BUCKET, Delete={"Objects": [{"Key": k} for k in sobrantes[i : i + 1000]]}
        )

    if claves_en_bucket(s3) != esperadas:  # verificación final: bucket == tabla
        print("ERROR: el bucket no coincide con la tabla documento", file=sys.stderr)
        return 1
    print(f"OK: {len(esperadas)} PDFs en s3://{BUCKET}/{PREFIJO} ({len(sobrantes)} sobrantes borrados)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
