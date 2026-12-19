@AGENTS.md
@plan.md

## Solo para Claude Code
Las reglas comunes están en AGENTS.md (compartido con Codex). Aquí solo va lo propio de Claude Code; no dupliques reglas.

- **Subagentes** (`.claude/agents/`): `Explore` (leer y localizar, no modifica), `data-analyst` (histórico, seed ficticio, semáforo, BigQuery), `implementer` (código de una tarea de plan.md), `reviewer` (checklist de AGENTS.md §7 sobre el diff antes del PR).
- Flujo habitual: Explore → (data-analyst) → implementer → reviewer.
- **Frontend:** para cualquier pantalla de `/app` o `/admin`, usar la skill `design-taste-frontend` (no está en el repo: cada uno la instala en `.claude/skills/`), respetando UI en español y `/app` a 375 px.
- **Terminal:** Bash (Git Bash en Windows), nunca PowerShell. La ruta del proyecto tiene espacios.
- Configuración personal (hooks, permisos propios) en `.claude/settings.local.json`, que no se sube.
