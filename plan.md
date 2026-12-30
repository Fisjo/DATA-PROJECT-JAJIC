# plan.md · Hoja de ruta y tareas

Guía compartida por el equipo, Codex y Claude Code. Las reglas de trabajo están en [AGENTS.md](AGENTS.md); los requisitos, en el [README](README.md).

## Cómo se usa
- Estados: `[ ]` pendiente · `[~]` en curso `(quién · rama)` · `[x]` hecho `(PR #n)`.
- Antes de empezar, marca la tarea `[~]` con tu nombre (o `Codex` / `Claude`) y la rama. Si ya está en `[~]`, elige otra o habla con quien la tiene.
- Una tarea = una issue = una rama = un PR pequeño. Si una tarea crece, pártela aquí en subtareas (`F2.3a`, `F2.3b`).
- Cada tarea dice **Hecho cuando** (criterio verificable) y las **reglas** de AGENTS.md §4 que más le afectan (R1-R7).
- Las tareas nuevas se añaden en su fase como `[ ]`. Las dudas para la empresa van a `docs/preguntas-empresa.md`.

## Prioridades (README §2 + libreta)
1. Alta manual de la profe por el admin, con la ruta preconfigurada según el formulario y la llamada.
2. Vista profe (`/app`, móvil): tracker, recursos, subida de documentos, pedir ayuda. Que transmita tranquilidad.
3. Panel admin (`/admin`, escritorio): estado de cada profe, semáforo, métricas, tareas por revisar.
4. Bajo coste y escalable (más países, más contenido sin tocar código).

---

## Fase 0 · Base del repo (→ 21 dic)
- [~] **F0.1** AGENTS.md, CLAUDE.md, plan.md y agentes de Claude `(Claude · docs/agents-y-plan)`
  Hecho cuando: Codex y Claude leen las mismas reglas; `/agents` lista Explore, implementer, data-analyst y reviewer.
- [ ] **F0.2** Plantilla de PR `.github/pull_request_template.md` con la checklist de AGENTS.md §7.
  Hecho cuando: al abrir un PR aparece la checklist.
- [x] **F0.3** PostgreSQL 16 y RustFS (S3 local) con Docker Compose y `.env.example` (sin secretos reales). · R2 `(commit bc9e098)`
  Hecho cuando: `docker compose up -d` levanta Postgres y se conecta con `psql` usando las variables de `.env.example`.
  Notas: probado en macOS; falta probarlo en Windows (Git Bash). Ver `db/README.md`.
- [ ] **F0.4** Completar y enviar `docs/preguntas-empresa.md` (CC mherrera@edem.es). Añadir las dudas de `docs/libreta.md`: integración con GoHighLevel, pestaña de facturación/plan, chat interno, admin en móvil o solo PC, cómo acreditan el C1, preguntas frecuentes y ansiedades de las profes, qué documentos completan cada paso.
  Hecho cuando: correo enviado y respuestas apuntadas debajo de cada pregunta.
- [ ] **F0.5** Cerrar el ER (README §4) con las respuestas de la empresa; registrar cambios en `docs/decisiones.md`.
  Hecho cuando: el ER del README es el definitivo para la primera migración.

## Fase 1 · Modelo y datos (→ 21 dic)
- [~] **F1.1** Esqueleto `backend/`: FastAPI + SQLAlchemy + Alembic + ruff + pytest, `Dockerfile`, `/health`. · R2 `(Claude · feat/admin-gestion)`
  Hecho cuando: `pytest` pasa un test de `/health` y `ruff check` está limpio.
  Notas: sin Alembic hasta que se decida F1.6; los modelos SQLAlchemy mapean las tablas de `db/00_schema.sql`. Login de demo del equipo con la cabecera `X-Demo-Usuario` (provisional hasta F4.1).
- [ ] **F1.2** Primera migración Alembic (si F1.6 decide usar Alembic; hoy el esquema es `db/00_schema.sql`) con todas las tablas del ER; `profe_datos_personales` aislada. · R1, R3
  Hecho cuando: `alembic upgrade head` crea el esquema en el Postgres de Docker y `alembic downgrade base` lo deshace.
- [ ] **F1.3** Análisis del histórico `data/DatosDataProject.csv` → `docs/analisis-historico.md`: duración entre hitos por programa (p50, p90), embudo y abandono, fiabilidad del dato. **Solo agregados.** · R1, R2
  Hecho cuando: tabla p50/p90 por paso y embudo por programa, con el script que lo reproduce.
  Estado: las medianas ya se usaron a mano en `db/01_referencia.sql` y `02_profes.sql`; falta el script reproducible y `docs/analisis-historico.md`.
  Notas: hitos del CSV — Crèche: Empieza con nosotras → Primer contacto con crèches → Primera entrevista → Primera oferta → Llega a Irlanda → Empieza a trabajar. Primaria y Secundaria (juntas en el CSV): Empieza con nosotras → Envía la solicitud al Teaching Council → Recibe su número del Teaching Council → Primera oferta.
- [ ] **F1.4** Mapeo hitos del CSV → pasos de las rutas del README §1 y `dias_esperados` por paso; documentarlo en `docs/analisis-historico.md` y en `docs/decisiones.md`.
  Hecho cuando: cada paso de cada ruta tiene `dias_esperados` justificado (o marcado como estimación si no hay datos).
- [x] **F1.5** Seed en `db/`: `01_referencia.sql` (catálogo), `02_profes.sql` (300 profes ficticias `F001`–`F300`), `03_actividad.sql` (documentos, eventos, interacciones) + PDFs de relleno (`db/pdfs/`) + `db/cargar.sh`. · R1, R2, R5 `(commits 94f64a3, 410ebbc)`
  Hecho cuando: un comando carga el seed en una BBDD vacía y no hay ninguna fila ni código real de `data/`.
  Notas: `bash db/cargar.sh`. Las cifras del CSV están usadas de forma provisional (calculadas a mano, no por el script reproducible de F1.3).
- [ ] **F1.6** Decidir en equipo si se usan migraciones Alembic o se mantiene `db/00_schema.sql` como fuente del esquema. Si no se usa Alembic: cambiar la regla 3 de AGENTS.md y README §7, y las tareas F1.1/F1.2 y la checklist de AGENTS.md §7.
  Hecho cuando: decisión apuntada en `docs/decisiones.md` y AGENTS.md/README/plan.md coherentes con ella.

## Fase 2 · MVP en local (→ 31 dic)
- [~] **F2.1** API de rutas: CRUD de programas, rutas, pasos y recursos. · R5 `(Claude · feat/admin-gestion)`
  Hecho cuando: tests de crear/editar un paso y reordenarlo.
- [ ] **F2.2** API de alta de profe (admin): datos personales + `formulario_inicial` + `notas_llamada`, asignación de ruta, creación del `progreso_paso` inicial y código de profe. Login de demo (selector de usuario). · R1, R6
  Hecho cuando: test de alta crea la profe, su PII solo en `profe_datos_personales` y su progreso en el primer paso.
  - [~] **F2.2a** `POST /api/admin/usuarios` + wizard `/admin/alta` (profe o equipo), preconfiguración de pasos hechos según la llamada, código secuencial no reutilizable. **Sin credenciales.** `(Claude · feat/admin-gestion)`
    Notas: credenciales fuera de alcance (lo decide otro compañero): no hay columnas ni tablas de credenciales; `backend/app/servicios/credenciales.py` es solo el punto de extensión (devuelve "pendiente") y el wizard muestra el bloque "Credenciales de acceso · pendiente". Encaja con F4.1.
- [ ] **F2.3** API del tracker: progreso de la profe, marcar paso como hecho, registro de `evento` en cada acción. · R1, R6
  Hecho cuando: test de marcar paso cierra el actual (`fin`), abre el siguiente y genera `evento` sin PII.

  Notas: el backend debe impedir marcar como hecho un paso con documentos obligatorios sin subir (el frontend de prueba no lo bloquea). Acordar si `fecha_registro` se devuelve con zona horaria (el frontend la pasa a fecha local).
- [ ] **F2.4** Lógica de duraciones y semáforo (README §2: Parado ≥14 días sin actividad en ciertos módulos de corta duracion > p90; Más lento > p50; si no hay histórico, `dias_esperados`). · R6

  Hecho cuando: tests unitarios cubren los tres estados y el caso sin histórico.
  Notas: hecho en `backend/app/servicios/semaforo.py` (+ tests). Falta usarlo en la API de la profe (bloque `voy_bien`, F2.3/F2.8b).
- [ ] **F2.5** Subida de documentos: metadatos en BBDD, fichero en almacenamiento S3 local con RustFS (interfaz `Storage`, GCS en la fase 3); estados subido/validado/rechazado ("en revisión" para la profe); un documento puede completar un paso. · R1, R6
  Hecho cuando: tests de subida, validación y paso completado por documento.
  Notas: comprobar en el backend el tipo (PDF o imagen) y el tamaño máximo del fichero, con test; el `accept` del frontend es solo una pista para el móvil.
- [ ] **F2.6** Pedir ayuda: endpoint que registra `evento` + `interaccion` y envía email (mock en local). · R1
  Hecho cuando: test que comprueba el evento y que el email de prueba no lleva datos sensibles innecesarios.
- [~] **F2.7** `frontend/` esqueleto React + Vite + TS + Tailwind, rutas `/app` y `/admin`, servicio en docker compose. · R7 `(Jana · Jana)`
  Hecho cuando: `npm run lint && npm run build` en verde y `docker compose up` sirve ambas rutas.
  Notas: hecho el esqueleto, `frontend/Dockerfile` (nginx en el puerto 8080) y el tema del diseño. La integración en Compose se sigue en F2.7a.
  - [~] **F2.7a** Centralizar Docker Compose y `.env.example` en la raíz del proyecto y añadir el frontend al entorno local de PostgreSQL y RustFS. · R2 `(Christian · infra/docker-compose)`
    Hecho cuando: desde la raíz, `docker compose up -d --build` levanta el frontend, PostgreSQL y RustFS, reutiliza los volúmenes existentes y `bash db/cargar.sh` permite cargar los datos ficticios.
  - [~] **F2.7b** Añadir FastAPI a Docker Compose con la configuración de PostgreSQL y RustFS. · R2 `(Christian · infra/docker-compose)`
    Hecho cuando: Compose arranca el backend y `http://localhost:8000/health` devuelve `{"estado":"ok"}` con los puertos predeterminados.
- [ ] **F2.8** `/app` (375 px): Mi tracker (hecho · estoy aquí · pendiente, qué viene después), recursos del paso (Vimeo embebido, enlaces, materiales), subir documento, botón pedir ayuda. · R5, R7
  Hecho cuando: recorrido completo de una profe del seed en móvil (375 px) sin textos en inglés.
  Diseños: `docs/diseno/` (9 pantallas, PNG + HTML). Una subtarea = un PR, en este orden (excepción: F2.8a y F2.8b van juntas en el mismo PR, porque los tests llegaron antes del primer commit y comparten archivos):
  - [~] **F2.8a** Pantallas base con datos de prueba: Login de demo, Mi proceso con "¿Voy bien?", Mi camino, Detalle de paso, Ayuda y Ayuda enviada. Colores como tokens de Tailwind sacados del HTML. El semáforo llega ya calculado en los datos (no se calcula en el frontend). `(Jana · Jana)` · R5, R7
    Hecho cuando: los 3 perfiles se recorren a 375 px sin textos en inglés; ningún color suelto fuera de `@theme` (`frontend/src/index.css`); ningún cálculo de semáforo en `frontend/src`; `docs/diseno/` con las 9 pantallas; `npm run lint && npm run build` en verde.
    Notas: el contrato con la API está en `frontend/src/api/tipos.ts`. Los datos de prueba (`frontend/src/mocks/`) son inventados. Campos nuevos pendientes de acordar con el equipo: `depende_de`, `fecha_real`/`fecha_registro`, tareas del paso, bloque `voy_bien` y semáforo con p75.
  - [~] **F2.8b** Tests del frontend con Vitest: fechas, marcar paso (guarda `fecha_real` y `fecha_registro`, no deja fechas futuras ni anteriores al inicio), barra "¿Voy bien?", y que las pantallas pintan pasos, nombres y total desde los datos con cualquier ruta. `(Jana · Jana)` · R5, R6
    Hecho cuando: `npm test` en verde con esos casos y apuntado en AGENTS.md §6.
  - [~] **F2.8c** Aula (`/app/aula`): recursos del paso actual primero y "Otros pasos" con su nº de recursos, todo sacado de `paso.recursos`. `(Jana · Jana)` · R5, R7
    Hecho cuando: funciona con los 3 perfiles a 375 px, la pestaña Aula queda marcada y hay test del orden y los contadores.
  - [~] **F2.8d** Papeles (`/app/papeles`): documentos por paso con su estado (Validado, En revisión, Rechazado, Pendiente, Aún no toca) y subida. Necesita varios documentos por paso en el contrato (pendiente de acordar con el equipo). `(Jana · Jana)` · R1, R5, R7
    Notas: hecho con el contrato propuesto `Paso.documentos: DocumentoPaso[]` (`id`, `titulo`, `obligatorio`, `estado` pendiente/subido/validado/rechazado, `nombre_fichero`, `subido_en`) en `frontend/src/api/tipos.ts`. Si el equipo decide otro modelo, cambian el contrato y el mock, no las pantallas.
    Hecho cuando: funciona con los 3 perfiles a 375 px, una subida se ve en Papeles y en el Detalle, y hay tests de los contadores y los grupos.
  - [ ] **F2.8e** Conectar `/app` con la API real: sustituir `clienteMock` en `frontend/src/api/cliente.ts`, URL en `VITE_API_URL`. Los errores de la API se traducen a un mensaje en español (hoy `DetallePaso.tsx` y `LayoutProfe.tsx` muestran `e.message` tal cual). Depende de F2.3, F2.4, F2.5 y F2.6.
    Hecho cuando: una profe del seed hace el recorrido completo contra la API local a 375 px (cumple el "Hecho cuando" de F2.8).
- [ ] **F2.9** `/admin` mínimo: alta de profe y lista de profes con programa, paso, días en el paso y semáforo. · R7
  Hecho cuando: el admin da de alta una profe y la ve en la lista con su semáforo.
  - [~] **F2.9a** Lista de profes ordenada por inactividad (última interacción = máx. de `ultimo_acceso`, último `evento`, última `interaccion`; si no, `fecha_alta`), filtros, búsqueda y paginación en servidor + ficha de la profe (progreso, documentos, historial, datos personales) + acciones del admin. `(Claude · feat/admin-gestion)`
  - [~] **F2.9b** Registrar interacción (canal + categoría fija + nota corta), recordatorios a inactivas (email mock sin PII) y export CSV seudonimizado de la lista. `(Claude · feat/admin-gestion)`
  - [~] **F2.9c** Rediseño de `/admin` con la identidad de profesnomadas.com: resumen con el viaje por etapas y su semáforo, mapa de ciudades y accesos directos a cada profe; Profes y Documentos unificados con lo urgente primero. `(Claude · feat/admin-viaje)` · R1, R5, R7
    Hecho cuando: desde el resumen se llega en un clic a la ficha de una profe retrasada, y a sus documentos pendientes desde Profes.
  - [~] **F2.9d** Alta personalizable (inglés, papeles que ya tiene, ciudades, mudanza, preferencias y campos libres) y creación de cursos en una pantalla, con vista previa del móvil. `(Claude · feat/admin-viaje)` · R1, R5, R6
    Hecho cuando: tests del alta con ciudades y de `POST /cursos` (todo o nada) en verde.
    Notas: las BBDD locales ya cargadas necesitan `00_schema.sql` + `04_ciudades.sql` (ver `db/README.md`). Países nuevos: añadir sus ciudades y, si se quiere mapa, su contorno en `frontend/src/admin/mapa.ts`.
- [ ] **F2.10** CI en GitHub Actions: `ruff` + `pytest` (Postgres de servicio) y `npm run lint` + `npm run build` en cada PR.
  Hecho cuando: un PR de prueba muestra los checks en verde; `main` exige CI.

## Fase 3 · GCP (31 dic → 14 ene)
- [ ] **F3.1** `infra/` Terraform: Artifact Registry, Cloud Run (front + API), Cloud SQL `db-f1-micro`, bucket GCS privado, BigQuery, Secret Manager, IAM, Workload Identity Federation; estado remoto en GCS. · R2, R4
  Hecho cuando: `terraform plan` limpio y `apply` crea todo desde cero.
- [ ] **F3.2** CI: `terraform fmt -check` + `terraform validate`. CD en push a `main`: `terraform apply`, build de imágenes y `gcloud run deploy` (variables `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER`, `GCP_SA_EMAIL`, sin claves JSON). · R4
  Hecho cuando: un merge a `main` despliega y la app responde en su enlace HTTPS.
- [ ] **F3.3** Documentos en GCS con URLs firmadas. · R1, R4
  Hecho cuando: subida/descarga funciona en GCP y el bucket no es público.
- [~] **F3.4** `(Claude · feat/admin-gestion)` Admin: resumen global (profes por programa y paso, semáforo, inactivas), métricas de duración por paso. · R7
  Hecho cuando: la vista cuadra con una consulta directa a la BBDD del seed.
- [~] **F3.5** Admin: ficha de profe (expediente, documentos, progreso, historial de interacciones) + bandeja de documentos por revisar. · R1, R7 `(Claude · feat/admin-gestion)`
  Notas: la ficha y la bandeja se adelantan en local (descarga con URL firmada de RustFS); falta pasar `Storage` a GCS (F3.3).
- [~] **F3.6** Admin: editor de rutas, pasos y recursos sin tocar código. · R5 `(Claude · feat/admin-gestion)`
  Notas: pasos ordenables con ↑/↓, archivar (nunca borrar) pasos con progreso, recursos vídeo (URL de Vimeo validada; subida directa solo con `VIMEO_TOKEN`), enlace y material (fichero al bucket mediante `Storage`).
- [ ] **F3.7** Cloud Run Job + Scheduler diario: detección de inactividad y export seudonimizado de eventos/progreso a BigQuery. · R1, R4, R6
  Hecho cuando: test que verifica que el export no contiene columnas de PII; tabla en BigQuery con datos del seed.

## Fase 4 · Extras y pulido (14 → 28 ene)
- [ ] **F4.1** Login real con Firebase Auth / Identity Platform, roles `profe` / `admin`, envío de credenciales al dar de alta. · R2, R6
  Hecho cuando: tests de permisos (una profe no ve datos de otra ni el admin).
- [ ] **F4.2** Notificación de ayuda por email real (WhatsApp API como mejora opcional). · R2
- [ ] **F4.3** Recordatorios de inactividad automáticos desde el job diario. · R6
- [ ] **F4.4** Pulido de UX: estados que tranquilicen ("documento en revisión", qué viene después), preguntas frecuentes en el aula virtual. · R7
- [ ] **F4.5** (Según respuestas de la empresa) pestaña de plan/facturación, chat interno, integración con GoHighLevel.
- [ ] **F4.6** Chat interno equipo ↔ profe (fuera de la primera versión del panel admin).
- [ ] **F4.7** Pestaña de facturación / plan de la profe en `/admin`.
- [ ] **F4.8** Integración con GoHighLevel (alta automática desde el CRM).
- [ ] **F4.9** Generar y enviar credenciales al dar de alta, cuando se decida cómo se guardan (hoy `servicios/credenciales.py` devuelve "pendiente"). Depende de F4.1.

## Fase 5 · Entrega (28 ene) y defensa (1 feb)
- [ ] **F5.1** Imagen de arquitectura actualizada (README §3).
- [ ] **F5.2** Estimación de costes validada con la calculadora de GCP → `docs/costes.md`.
- [ ] **F5.3** Diagrama de BBDD físico + UML.
- [ ] **F5.4** Vídeo demo ≤ 5 min.
- [ ] **F5.5** README final: cómo levantar en local, enlace de la app, código explicado.
- [ ] **F5.6** Presentación de 20 min + ensayo (defensa 1 feb).

## Hitos y tutorías
| Fecha | Hito |
|---|---|
| 21 dic | Requisitos enviados, ER cerrado, BBDD local con seed |
| 31 dic | MVP en local |
| 14 ene | Desplegado en GCP con CD |
| 19 ene | Jornada de trabajo EDEM |
| 28 ene | Entrega de código |
| 1 feb | Defensa |
| 2 tutorías | Fechas a acordar (Jorge); enviar antes al tutor los puntos a tratar |
