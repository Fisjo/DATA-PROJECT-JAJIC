# Prompt · Panel de gestión `/admin` + API FastAPI

> Prompt listo para pegar en Claude Code o Codex. Está escrito a partir del estado del repo del 20-dic-2026 (rama `rama-frontend-gestion`, frontend `/app` con datos mock, sin `backend/` todavía, esquema en `db/00_schema.sql`).

---

## Rol y contexto

Eres el agente `implementer` del proyecto **Profes Nómadas** (tracker del proceso de cada profe hacia Irlanda, "como un paquete de DHL"). Antes de escribir nada, lee y respeta:

- `AGENTS.md` (reglas obligatorias R1-R7, comandos, checklist de PR) y `plan.md` (tareas y estados).
- `README.md` §1-§4 (programas, alcance del panel admin, regla del semáforo, ER).
- `db/00_schema.sql` (esquema real: 12 tablas), `db/01_referencia.sql` (catálogo: 3 programas, 3 rutas, 19 pasos, recursos de Vimeo de ejemplo, tipos de documento, 3 usuarios del equipo), `db/README.md` (`bash db/cargar.sh`).
- `docs/decisiones.md`, `docs/libreta.md` (notas de la reunión con la empresa: alta manual por Sonia, preconfiguración según la llamada, tareas que Sonia debe revisar, admin para PC) y `docs/preguntas-empresa.md`.
- El frontend de la profe en `frontend/`: `src/index.css` (tema), `src/componentes/Basicos.tsx`, `VoyBien.tsx`, `BarraNav.tsx`, `src/api/tipos.ts` (contrato con la API), `src/api/cliente.ts` y `src/api/mock.ts`, `src/App.tsx` y el placeholder `src/admin/Admin.tsx`.

Terminal: **Bash (Git Bash)**, nunca PowerShell. La ruta del proyecto tiene espacios: ponla siempre entre comillas.

## Objetivo

Construir el **primer frontend de gestión** (`/admin`, escritorio) integrado con una **API FastAPI** que lee y escribe en el Postgres local (`db/`), con el mismo lenguaje visual que `/app`. Cubre, total o parcialmente, las tareas F1.1, F2.1, F2.2, F2.4, F2.5 (parte admin), F2.9, F3.4, F3.5 y F3.6 de `plan.md`.

## Funcionalidades obligatorias

### 1. Lista de profes por inactividad (pantalla principal)
- Tabla con: código, nombre (solo en el panel admin, viene de `profe_datos_personales`), programa, paso actual (`orden/total · nombre`), días en el paso, **última interacción**, días desde la última interacción, semáforo y estado (`activa|pausada|llegada|baja`).
- **Orden por defecto: de más a menos tiempo desde la última interacción.** Define "última interacción" como el máximo de `profe.ultimo_acceso`, el último `evento.ts` y la última `interaccion.ts` de la profe; si no hay ninguna, `fecha_alta`. Calcúlalo en SQL (una sola consulta, sin N+1).
- Mini-tracker por fila: segmentos de los pasos de su ruta (hecho · en curso · pendiente), reutilizando la idea de `BarraProgreso`.
- Filtros: programa, paso, semáforo, estado; búsqueda por código o nombre; paginación en servidor (hay 300 profes en el seed).
- Clic en una fila → ficha de la profe.

### 2. Ficha de la profe ("ver el estado de cada alumno")
- Cabecera con código, programa, estado y semáforo; tracker vertical completo con fechas de inicio/fin de cada paso, `completado_por` y días que tardó frente a `dias_esperados`.
- Pestañas: **Progreso**, **Documentos** (con estado y descarga mediante URL firmada temporal del bucket RustFS), **Historial** (eventos + interacciones en una línea de tiempo), **Datos personales** (formulario inicial y notas de la llamada, editable).
- Acciones del admin: marcar un paso como hecho (`completado_por = 'admin'`), cambiar el estado de la profe, registrar una interacción.

### 3. Alta de usuario (credenciales pendientes)
- Formulario en pasos (wizard): **tipo de usuario** → datos → configuración → resumen.
  - Tipo `profe`: nombre, email, teléfono, **programa y ruta** (las opciones salen de la BBDD, nada hardcodeado), `formulario_inicial` (jsonb, campos libres clave/valor) y `notas_llamada`; opcional: marcar pasos ya hechos para **preconfigurar** el punto de partida según la llamada con Sonia.
  - Tipo `equipo`: email y rol (`admin` | `equipo`).
- Al guardar, en **una sola transacción**: crea `profe` + `profe_datos_personales` + `progreso_paso` (primer paso no hecho `en_curso`, el resto `pendiente`, los preconfigurados `hecho` con `completado_por = 'admin'`) + `evento` sin PII; genera el **código de profe** (secuencial, no reutilizable).
- **Credenciales: fuera de alcance por ahora.** Cómo se guardan el usuario y la contraseña aún no está decidido (lo lleva otro compañero del equipo). **No añadas columnas ni tablas de credenciales** al esquema ni al ER, y no guardes contraseñas de ninguna forma.
  - Deja un punto de extensión en el backend: `app/servicios/credenciales.py` con una interfaz (`generar_credenciales(profe_id) -> ...`) sin implementación real que lance `NotImplementedError` o devuelva "pendiente", y no la llames desde la transacción del alta.
  - En el resumen del wizard, muestra un bloque "Credenciales de acceso · pendiente" con un texto explicativo y un botón deshabilitado ("Generar credenciales"), para que encaje cuando se decida (encaja con F4.1, Firebase Auth).
  - Apunta la duda en `docs/preguntas-empresa.md` o en las notas de F2.2 de `plan.md`, no en `docs/decisiones.md`.
- Es una solución puente hasta Firebase Auth (F4.1): apúntalo en `docs/decisiones.md`.

### 4. Editor de cursos (rutas, pasos y recursos)
- Árbol programa → ruta → pasos (ordenables con arrastrar o con flechas ↑/↓) → recursos de cada paso.
- Crear y editar pasos: nombre, descripción, `dias_esperados`, `requiere_documento`, `hito_codigo`. **Nunca borrar** un paso con progreso: se archiva (`activo = false`). Validar que no queden órdenes duplicados (el esquema no lo impide, ver comentario en `00_schema.sql`).
- Recursos de tipo `video`, `enlace` y `material`:
  - **Vídeo de Vimeo:** pegar la URL, validarla (vimeo.com / player.vimeo.com) y mostrar la vista previa embebida. Subida directa de un vídeo a Vimeo desde el panel **solo si existe `VIMEO_TOKEN`** en el entorno (API de subida de Vimeo, tus-upload); en local, sin token, el botón queda deshabilitado con un texto explicativo. Nunca subas el token al repo.
  - **Material (fichero):** subida al bucket RustFS mediante una interfaz `Storage` (la misma que usará GCS en la fase 3); validar tipo (PDF, imagen, docx) y tamaño máximo en el backend.
  - Crear una ruta nueva para otro país (`ruta.pais`) sin tocar código.

## Extras que encajan en esta primera versión (prioriza en este orden)
1. **Resumen / cuadro de mando** (`/admin` inicio): profes activas por programa y por paso, reparto del semáforo, nº de inactivas (≥ 14 días), documentos pendientes de revisar, altas del mes. Tarjetas de KPI + un gráfico de barras sencillo (sin librerías pesadas; si añades una, justifícala en `docs/decisiones.md`).
2. **Bandeja de documentos por revisar**: documentos en estado `subido` (índice `documento_estado_idx`), con vista previa y botones Validar / Rechazar (motivo de rechazo en `documento.metadatos`). Si el documento completa un paso, al validarlo se cierra el paso.
3. **Registrar interacción** desde la ficha: canal (`whatsapp|email|llamada|recordatorio`) + categoría fija (p. ej. "documentos pendientes", "duda sobre oferta") + nota corta opcional (ver la pregunta de privacidad de `docs/preguntas-empresa.md`).
4. **Enviar recordatorio** a las profes inactivas (email mock en local: se escribe en consola sin PII y se registra como `interaccion` canal `recordatorio`).
5. **Duración por paso**: tabla con mediana real de los datos de la BBDD vs `dias_esperados`, por ruta.
6. **Exportar CSV seudonimizado** de la lista (solo `codigo`, programa, paso, días, semáforo; sin nombre ni email).

Deja fuera (anótalos en `plan.md` como tareas `[ ]`): chat interno, facturación/plan, integración con GoHighLevel.

## Backend (FastAPI)

- Crea `backend/` (Python 3.12): `app/main.py`, `app/config.py` (pydantic-settings, variables de entorno), `app/db.py` (SQLAlchemy 2.x), `app/modelos.py` (mapeo de las tablas **existentes** de `db/00_schema.sql`), `app/esquemas.py` (Pydantic), `app/routers/admin_*.py`, `app/servicios/semaforo.py`, `app/servicios/storage.py`, `tests/`, `pyproject.toml` con ruff + pytest, `Dockerfile`, `.env.example` con valores ficticios.
- Esquema: Alembic **todavía no está decidido** (plan.md F1.6). No crees migraciones Alembic salvo que el equipo lo haya decidido; cualquier tabla o columna nueva (p. ej. `recurso.storage_path`, `recurso.orden`) se añade a `db/00_schema.sql` + ER del README §4 + `docs/decisiones.md` en el mismo cambio, y `bash db/cargar.sh` debe seguir funcionando.
- Endpoints (prefijo `/api/admin`, respuestas en JSON, errores en español):
  - `GET /profes?orden=inactividad&programa=&paso=&semaforo=&estado=&q=&pagina=` · `GET /profes/{id}` · `PATCH /profes/{id}` · `POST /profes/{id}/pasos/{paso_id}/hecho`
  - `POST /usuarios` (alta profe o equipo; sin credenciales, ver punto 3)
  - `GET /resumen` · `GET /metricas/duraciones`
  - `GET/POST/PATCH /programas`, `/rutas`, `/rutas/{id}/pasos`, `POST /rutas/{id}/pasos/reordenar`, `PATCH /pasos/{id}` (archivar), `GET/POST/PATCH/DELETE /pasos/{id}/recursos`, `POST /recursos/fichero`, `POST /recursos/vimeo` (solo con token)
  - `GET /documentos?estado=subido` · `PATCH /documentos/{id}` (validar/rechazar) · `GET /documentos/{id}/url`
  - `POST /profes/{id}/interacciones` · `POST /recordatorios`
  - `GET /health`
- **Semáforo** (`servicios/semaforo.py`, función pura y testeada): Parado si ≥ 14 días sin actividad o días en el paso > p90; Más lento si > p50; si no hay histórico suficiente, usar `paso.dias_esperados` (p50 = `dias_esperados`, p90 = 2 × `dias_esperados`, apúntalo como supuesto). El p50/p90 se calcula con los `progreso_paso` cerrados de la BBDD, **nunca leyendo `data/`**.
- Login de demo del equipo: selector de `usuario_equipo` (cabecera `X-Demo-Usuario` o similar), documentado como provisional hasta F4.1. Todas las rutas `/api/admin` lo exigen.
- CORS solo para `http://localhost:5173`. Logs sin PII (no registres cuerpos de petición del alta).

## Frontend (`frontend/src/admin/`)

- Rutas: `/admin` (resumen), `/admin/profes`, `/admin/profes/:id`, `/admin/alta`, `/admin/cursos`, `/admin/cursos/:rutaId`, `/admin/documentos`, `/admin/login` (selector de demo).
- Layout de escritorio (≥ 1280 px, usable desde 1024 px): barra lateral con navegación + cabecera con el degradado coral `cabecera-degradado` + contenido en tarjetas.
- **Mismo diseño que `/app`:** usa los tokens de `src/index.css` (crema, tinta, coral, salvia, ámbar, lila), las fuentes Archivo Black (títulos) y Figtree, y reutiliza `Tarjeta`, `Titulo2`, `BotonPrincipal`, `BotonSecundario`, `CasillaEstado`. Extrae el chip del semáforo de `VoyBien.tsx` a un componente compartido (`ChipSemaforo`) con los mismos colores y textos para que la profe y el equipo vean lo mismo. No cambies el aspecto de `/app`.
- Cliente: `src/api/admin.ts` con `fetch` a `/api/admin/...` y tipos en `src/api/tiposAdmin.ts`. Añade en `vite.config.ts` un proxy `/api → http://localhost:8000`. No toques `clienteMock` de `/app` (eso es F2.8b).
- Usa la skill `design-taste-frontend` si está instalada. Toda la UI en español, con estados de carga, vacío y error, foco visible y etiquetas accesibles.

## Restricciones (no negociables)
- **R1 Privacidad:** PII solo en `profe_datos_personales`; ni en `evento.payload`, ni en logs, ni en el CSV exportado, ni en fixtures/tests (usa datos inventados tipo `F9xx`, `@example.com`).
- **Nada de `data/`** fuera de `data/`: ni filas ni códigos.
- **R2:** sin secretos en el repo (`VIMEO_TOKEN`, credenciales de BBDD y S3 por variables de entorno; valores ficticios en `.env.example`).
- **R5:** programas, rutas, pasos, recursos y tipos de documento siempre leídos de la BBDD.
- **R6:** tests (pytest contra el Postgres de `db/`) de: semáforo (3 estados + sin histórico), orden por inactividad, alta de profe (PII solo en su tabla, progreso inicial correcto, evento sin PII), reordenar/archivar pasos, validación de tipo y tamaño en la subida de ficheros, validación de URL de Vimeo.
- **R7:** UI en español; `/admin` para escritorio.
- No hagas commit, push ni PR salvo que se te pida.

## Cómo trabajar
1. Propón primero un **plan partido en PRs pequeños** y añádelos a `plan.md` como subtareas (p. ej. F1.1 backend esqueleto → F2.9a lista por inactividad + ficha → F2.2 alta (sin credenciales) → F3.6 editor de cursos → F3.4 resumen → F3.5 bandeja de documentos). Marca `[~]` las que empieces, con rama `feat/...`.
2. Implementa en ese orden; al acabar cada bloque, verifica.
3. Verificación:
   ```bash
   bash db/cargar.sh
   cd backend && source .venv/Scripts/activate && ruff check . && ruff format --check . && pytest
   uvicorn app.main:app --reload            # http://localhost:8000/docs
   cd frontend && npm run lint && npm run build && npm run dev   # http://localhost:5173/admin
   ```
   Apunta en `AGENTS.md` §6 los comandos nuevos (p. ej. `uvicorn`).
4. Al terminar: `plan.md` actualizado, decisiones en `docs/decisiones.md` ( supuesto del p90 sin histórico, cambios de esquema), ER del README si cambió, y un resumen con archivos tocados, cómo se verificó y qué queda pendiente. Recomienda pasar el agente `reviewer`.

## Criterio de aceptación
- Con `db/cargar.sh` + API + `npm run dev`, en `/admin`: la lista muestra las 300 profes ficticias ordenadas de más a menos días sin interacción, con su semáforo y paso; la ficha enseña el tracker, documentos e historial.
- Doy de alta una profe de Primaria con un paso preconfigurado como hecho: aparece en la lista con su semáforo; el resumen del alta muestra las credenciales como pendientes y el esquema no tiene columnas de credenciales.
- Creo un paso nuevo con un vídeo de Vimeo (URL) y un PDF, lo reordeno y lo veo reflejado; archivar un paso con progreso no lo borra.
- `ruff`, `pytest`, `npm run lint` y `npm run build` en verde; la vista `/app` sigue igual.
