"""API de Profes Nómadas. Arranque en local: uvicorn app.main:app --reload (http://localhost:8000/docs)."""

import logging

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import ajustes
from app.deps import usuario_actual
from app.routers import admin_cursos, admin_documentos, admin_profes, admin_resumen, admin_usuarios

# Los logs nunca llevan cuerpos de petición (el alta trae datos personales, R1).
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


class SinQueryString(logging.Filter):
    """Quita la query string del log de acceso: la búsqueda (?q=) puede llevar el nombre de una profe (R1)."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple) and len(record.args) >= 3 and isinstance(record.args[2], str):
            args = list(record.args)
            args[2] = args[2].split("?", 1)[0]
            record.args = tuple(args)
        return True


logging.getLogger("uvicorn.access").addFilter(SinQueryString())

app = FastAPI(title="Profes Nómadas · API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ajustes().cors_origins,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "X-Demo-Usuario"],
)


@app.exception_handler(RequestValidationError)
async def errores_validacion(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Errores de validación en español y sin devolver los valores enviados (pueden llevar PII)."""
    campos = []
    for err in exc.errors():
        campo = ".".join(str(p) for p in err.get("loc", []) if p not in ("body", "query", "path", "form"))
        campos.append({"campo": campo, "tipo": err.get("type")})
    nombres = ", ".join(sorted({c["campo"] for c in campos if c["campo"]})) or "la petición"
    return JSONResponse(status_code=422, content={"detail": f"Revisa estos campos: {nombres}.", "campos": campos})


@app.get("/health", tags=["salud"])
@app.get("/api/health", tags=["salud"], include_in_schema=False)
def health() -> dict[str, str]:
    return {"estado": "ok"}


admin = APIRouter(prefix="/api/admin", dependencies=[Depends(usuario_actual)])
admin.include_router(admin_profes.router)
admin.include_router(admin_profes.recordatorios)
admin.include_router(admin_usuarios.router)
admin.include_router(admin_cursos.router)
admin.include_router(admin_documentos.router)
admin.include_router(admin_resumen.router)
app.include_router(admin)
app.include_router(admin_usuarios.demo)
