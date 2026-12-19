# Registro de decisiones

| Fecha | Decisión | Por qué |
|---|---|---|
| 2026-12-14 | GCP: Cloud Run + Cloud SQL (PostgreSQL) + Cloud Storage + BigQuery, IaC con Terraform | Ver README §3. Un enlace, escala a 0, coste bajo, PII separada de la analítica. |
| 2026-12-14 | Backend FastAPI (Python), frontend React + Vite | Python es el lenguaje común del equipo; React permite vista móvil y admin en una sola app. |
| 2026-12-19 | `data/DatosDataProject.csv` (histórico real seudonimizado) se queda en el repo **solo como referencia** | Sirve para calcular p50/p90 por paso y calibrar el seed. Nunca se copian filas ni códigos fuera de `data/`: el seed es ficticio y fuera de `data/` solo hay agregados. |
| 2026-12-19 | `AGENTS.md` es la fuente única de reglas para agentes (Codex y Claude Code); `CLAUDE.md` la importa | El equipo usa Codex y Claude Code a la vez: mismas reglas sin copias que se desincronicen. |
| 2026-12-19 | `plan.md` como tablero de tareas compartido (`[ ]` / `[~]` / `[x]`) | Personas y agentes ven qué está en curso y no pisan la misma tarea. |
| 2026-12-19 | Se sube `.claude/agents`; `.claude/skills/` (~39 MB), `imagenes/` y la configuración personal (`.claude/settings.local.json`) se ignoran | Mismos subagentes para todo el equipo sin inflar el repo: las skills las instala cada uno y las imágenes se comparten por Drive. |
| 2026-12-19 | ER: `RUTA.pais`, `PASO.hito_codigo` y `PASO.activo`, `TIPO_DOCUMENTO` + `DOCUMENTO.metadatos` (jsonb), `gcs_path` → `storage_path` | País para escalar a otros destinos; hitos para comparar con el histórico; pasos archivados (no borrados) para editar rutas con profes en curso; documentos heterogéneos sin tabla por tipo; ruta de fichero independiente del proveedor (RustFS/GCS). |
| 2026-12-19 | `profe.ruta_id` fijo: una profe no cambia de programa (a confirmar con la empresa) | Es lo más simple; si la respuesta es que sí puede cambiar, se pasa a una tabla `asignacion_ruta` con fechas. |
| 2026-12-19 | Almacenamiento local de documentos con **RustFS** (API S3) en `db/docker-compose.yml`, no MinIO ni disco local | Se propuso MinIO, pero sus imágenes (`minio/minio` y `quay.io/minio/minio`) ya no se pueden descargar. RustFS es compatible con S3, el bucket nace privado (probado: acceso anónimo → 403) y permite desarrollar la interfaz `Storage` igual que con GCS. Imagen sin versión fijada: fijar tag al congelar el entorno. |
