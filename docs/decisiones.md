# Registro de decisiones

| Fecha | Decisión | Por qué |
|---|---|---|
| 2026-12-14 | GCP: Cloud Run + Cloud SQL (PostgreSQL) + Cloud Storage + BigQuery, IaC con Terraform | Ver README §3. Un enlace, escala a 0, coste bajo, PII separada de la analítica. |
| 2026-12-14 | Backend FastAPI (Python), frontend React + Vite | Python es el lenguaje común del equipo; React permite vista móvil y admin en una sola app. |
| 2026-12-19 | `data/DatosDataProject.csv` (histórico real seudonimizado) se queda en el repo **solo como referencia** | Sirve para calcular p50/p90 por paso y calibrar el seed. Nunca se copian filas ni códigos fuera de `data/`: el seed es ficticio y fuera de `data/` solo hay agregados. |
| 2026-12-19 | `AGENTS.md` es la fuente única de reglas para agentes (Codex y Claude Code); `CLAUDE.md` la importa | El equipo usa Codex y Claude Code a la vez: mismas reglas sin copias que se desincronicen. |
| 2026-12-19 | `plan.md` como tablero de tareas compartido (`[ ]` / `[~]` / `[x]`) | Personas y agentes ven qué está en curso y no pisan la misma tarea. |
| 2026-12-19 | Se suben `.claude/agents` y `.claude/skills`; la configuración personal va a `.claude/settings.local.json` (ignorado) | Todo el equipo usa los mismos subagentes sin imponer hooks personales. |
