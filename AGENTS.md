# AGENTS.md · Reglas para agentes de IA (Codex, Claude Code) y personas

Este archivo es la **fuente única de reglas** del proyecto. Codex lo lee directamente; Claude Code lo carga desde `CLAUDE.md`. Si una regla cambia, se cambia **aquí** (y en el README §7 si viene de ahí), nunca en copias.

## 1. Contexto
- **Qué es:** web app para **Profes Nómadas**: tracker del proceso de cada profe hacia Irlanda ("como un paquete de DHL"). Sustituye a la intranet Alumne.
- **Vistas:** `/app` para la profe (móvil, prioridad 1) y `/admin` para el equipo (escritorio, prioridad 2), más "los datos detrás" (histórico de eventos y duración de cada paso).
- **Programas:** Crèche, Primaria y Secundaria, cada uno con su ruta de pasos (README §1).
- **Valoran:** que funcione con un enlace, bajo coste, fácil de mantener, adaptable y **que cuide la privacidad**.
- **Documentos de referencia:** [README.md](README.md) (requisitos, arquitectura, modelo de datos) · [plan.md](plan.md) (hoja de ruta y tareas) · [db/README.md](db/README.md) (entorno local de datos) · [docs/decisiones.md](docs/decisiones.md) · [docs/preguntas-empresa.md](docs/preguntas-empresa.md) · [docs/libreta.md](docs/libreta.md) (notas de reuniones).

## 2. Antes de empezar una tarea
1. Lee `plan.md` y elige una tarea en estado `[ ]` (respeta el orden de fases; no empieces una tarea que dependa de otra sin terminar).
2. Comprueba que nadie la tiene en `[~]`. Márcala `[~] (persona/agente · rama)` para que Codex y Claude no trabajen en lo mismo.
3. Crea la rama desde `main` actualizado: `feat/…`, `fix/…`, `docs/…` o `infra/…`.
4. Una tarea = una issue en GitHub Projects = una rama = un PR pequeño.

## 3. Stack
Python 3.12 + FastAPI + SQLAlchemy + Alembic · React + Vite + TypeScript + Tailwind · PostgreSQL 16 · [Docker Compose en la raíz](docs/docker.md) (frontend, FastAPI, Postgres 16 y RustFS) · Terraform · GitHub Actions · GCP (Cloud Run, Cloud SQL, Cloud Storage, BigQuery, Cloud Scheduler + Run Job, Secret Manager, Artifact Registry).
Login: hasta el 14 ene, selector de usuario de demo; después Firebase Auth / Identity Platform (roles `profe` / `admin`).

## 4. Reglas del código (README §7, obligatorias)
1. **Privacidad:** los datos personales solo en `profe_datos_personales`; nunca en logs, eventos, BigQuery ni fixtures. Fuera de esa tabla, la profe es su `id`/`codigo`.
2. **Solo datos ficticios** en desarrollo. Nada de secretos en el repo: variables de entorno en local, Secret Manager en GCP.
3. **Esquema solo por migraciones Alembic**; si cambia el modelo, se actualiza el ER del README en el mismo PR. *Transitorio:* el equipo aún no ha decidido si usa Alembic (plan.md F1.6); mientras tanto el esquema vive en `db/00_schema.sql` y se cambia ahí (más el ER del README y, si hace falta, los SQL de datos) en el mismo PR.
4. **Infra solo por Terraform**, nada creado a mano en la consola de GCP.
5. **Rutas configurables:** pasos y recursos salen de la BBDD, no se hardcodean.
6. Lógica no trivial (semáforo, duraciones, permisos, subida de ficheros) lleva al menos un test.
7. UI en español; `/app` diseñada a 375 px (móvil), `/admin` para escritorio.

## 5. Datos y privacidad
- `data/DatosDataProject.csv` (y `.xlsx`) es el **histórico real de la empresa, seudonimizado** (códigos tipo `Profe NNNN`). Es **solo de referencia**: para calcular duraciones agregadas (p50/p90 por paso, embudo, abandono) y para calibrar el seed ficticio.
- **Prohibido** copiar filas o códigos de `data/` a `db/`, tests, fixtures, logs, ejemplos de documentación, BigQuery o prompts a servicios externos. Fuera de `data/` solo pueden aparecer **agregados** (medianas, percentiles, conteos).
- El seed (`db/01_referencia.sql`, `db/02_profes.sql`, `db/03_actividad.sql`) genera profes **inventadas** (`F001`–`F300`); las duraciones se muestrean de la distribución agregada. Son **solo para desarrollo y demo**: borran datos al empezar y se niegan a ejecutarse si hay profes con otro código. No los uses contra datos reales. `db/04_ciudades.sql` añade ciudades y perfil a esas mismas profes sin borrar nada.
- BigQuery y cualquier export solo llevan `codigo` de profe: nunca nombre, email, teléfono, CV, notas de llamada ni conversaciones.
- Vídeos (Vimeo) y enlaces de ejemplo en desarrollo.

## 6. Comandos (Bash / Git Bash; nunca PowerShell ni cmd)
La ruta del proyecto tiene espacios: ponla siempre entre comillas. Los comandos se irán activando a medida que exista cada parte:

```bash
docker compose up -d --build              # desde la raíz: frontend, FastAPI, Postgres 16 y RustFS, sin recargar datos
docker compose ps -a                      # estado de los servicios
docker compose down                       # conserva los volúmenes
bash db/cargar.sh                         # solo para inicializar o reiniciar la demo: borra public y sincroniza los PDF
docker compose exec -T postgres psql -U profes -d profes < db/00_schema.sql   # poner al día una BBDD ya cargada, sin borrar datos (después, igual con db/04_ciudades.sql)
cd backend && uv sync                      # crea backend/.venv con Python 3.12 y las dependencias (la primera vez y al cambiar uv.lock)
cd backend && source .venv/Scripts/activate  # venv en Git Bash para Windows (Scripts, no bin)
uvicorn app.main:app --reload              # API en local: http://localhost:8000/docs (con la BBDD de db/ levantada)
ruff check . && ruff format --check .      # lint backend
pytest                                     # tests backend (contra Postgres)
alembic upgrade head                       # aplicar migraciones
alembic revision --autogenerate -m "…"     # nueva migración (revisarla a mano)
cd frontend && npm install                 # dependencias del frontend (la primera vez)
cd frontend && npm run dev                 # frontend en local: http://localhost:5173/app y /admin (Vite pasa /api a :8000)
cd frontend && npm run lint && npm run build
cd frontend && npm test                    # tests del frontend (Vitest)
cd infra && terraform fmt -check && terraform validate
```
Si añades un comando nuevo al proyecto (script, target), apúntalo aquí en el mismo PR.

## 7. Checklist antes de abrir un PR
La misma lista está en `.github/pull_request_template.md` y es la que aplica el revisor (persona o agente).
- [ ] Ningún dato personal fuera de `profe_datos_personales` (logs, eventos, fixtures, tests, BigQuery, docs).
- [ ] Ninguna fila ni código real de `data/` fuera de `data/`; solo agregados.
- [ ] Sin secretos ni `.env` en el diff.
- [ ] Cambios de esquema solo con migración Alembic + ER del README actualizado.
- [ ] Recursos de GCP solo en Terraform.
- [ ] Pasos, rutas y recursos leídos de la BBDD, no hardcodeados.
- [ ] Tests para la lógica no trivial; `ruff`, `pytest`, `npm run lint/build`, `terraform fmt/validate` en verde (lo que aplique).
- [ ] UI en español; `/app` revisada a 375 px.
- [ ] `plan.md` actualizado; decisión relevante apuntada en `docs/decisiones.md`.

## 8. Commits y Pull Requests
- *Conventional Commits* en español: `feat(api): alta de profe`, `fix(app): …`, `docs: …`, `infra: …`, `test: …`, `chore: …`.
- `main` está protegida: **nunca** push directo a `main`. Todo entra por PR con 1 aprobación y CI en verde (cuando exista). Merge con *squash*.
- Un agente **no hace commit, push ni abre PR** salvo que la persona que lo dirige lo pida.
- No reescribas historia compartida (`push --force` en ramas de otros, rebase de `main`).

## 9. Al terminar una tarea
1. Marca la tarea `[x]` en `plan.md` con el nº de PR.
2. Si has tomado una decisión relevante (librería, cambio de modelo, criterio de negocio): fila nueva en `docs/decisiones.md` (fecha, decisión, por qué).
3. Si cambió el modelo de datos: ER del README §4 en el mismo PR.
4. Si descubres una tarea nueva, añádela a `plan.md` en la fase que toque, en estado `[ ]`.
5. Resume lo hecho: archivos tocados, cómo se ha verificado y qué queda pendiente o no se pudo comprobar.

## 10. Flujo de trabajo común (humanos, Codex y Claude)
Claude Code tiene subagentes para cada rol; Codex y las personas siguen los mismos pasos a mano:

| Rol | Qué hace | En Claude Code |
|---|---|---|
| Explorar | Localiza archivos y entiende el código sin modificar nada | `Explore` |
| Datos | Análisis del histórico, seed ficticio, semáforo, modelo de BigQuery | `data-analyst` |
| Implementar | Escribe el código de una tarea de `plan.md` siguiendo estas reglas | `implementer` |
| Revisar | Pasa la checklist de §7 sobre el diff antes del PR y ejecuta lint/tests | `reviewer` |

Si una tarea la empieza un agente y la continúa otro, el estado y las notas van en `plan.md` (columna de notas de la tarea), no en la conversación.
