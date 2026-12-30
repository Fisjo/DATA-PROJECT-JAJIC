# Profes Nómadas · Tracker de profes (Data Project EDEM MDIA 26-27 · Grupo 2)

Web app para que **Profes Nómadas** siga el proceso de cada profe hacia Irlanda **como un paquete de DHL**: la profe ve en qué paso está y qué viene después; el equipo ve por dónde va cada profe, quién se ha parado y cuánto se tarda de verdad en cada paso.

**Equipo:** Jorge Durá (UPC, interlocutor con empresa y tutor) · Ignacio Pinazo · Christian Vázquez · Jana Cervera · Alejandro Cervera
**Tutor:** Pedro Nieto · **En todos los correos:** CC mherrera@edem.es

---

## 1. Contexto en 1 minuto

| | |
|---|---|
| **Qué hace la empresa** | Acompaña a profes españolas a trabajar en Irlanda en 3 programas: **Crèche** (0-5 años), **Primaria** y **Secundaria** (trámites, CV, búsqueda de empleo, formación). +300 profes asesoradas. |
| **El dolor** | Todo es manual y está repartido (WhatsApp, GoHighLevel, Drive, Alumne, Notion, WordPress). Para saber cómo va una profe hay que mirar en varios sitios. Alumne no dice en qué trámite está cada profe ni avisa si se para. |
| **Qué piden** | 1) Pantalla de la profe · 2) Panel del equipo · 3) Datos detrás (histórico ordenado + duración de cada paso). Funcionando **con un enlace** y con **el código explicado**. La IA va en otra fase. |
| **Qué quieren medir** | ¿Cuánto dura cada paso? ¿Dónde se atascan o abandonan? ¿Qué se asocia a llegar a Irlanda? ¿Qué se puede automatizar ya? |
| **Qué valoran** | Que funcione con un enlace, fácil de mantener, adaptable, **que cuide la privacidad**. |

### Los procesos (cambian por programa)

| | Crèche | Primaria | Secundaria |
|---|---|---|---|
| Va primero | El trabajo | El registro oficial | El registro oficial |
| Teaching Council | No | Sí | Sí, por asignaturas |
| Inglés | Sin título oficial | C1 oficial | C1 oficial |
| Pasos | Punto de partida → CV y carta → Búsqueda → Oferta y papeles → Mudanza → Llegada | Papeles → Solicitud TC → Espera y número → CV y formulario → Búsqueda → Mudanza y alta | Igual que Primaria |

### Dónde encaja la app en el flujo comercial

`Formulario en redes → CRM (GoHighLevel) primer contacto + vídeos → llamada comercial → pago confirmado → ALTA MANUAL EN NUESTRA APP`

El admin da de alta a la profe con los datos del formulario + la llamada, le asigna una ruta y se le envían credenciales. **Nuestra app sustituye a la intranet (Alumne)**.

---

## 2. Alcance

### Vista profe (móvil primero) — **prioridad 1**
- **Inicio / Mi tracker:** pasos de su ruta, estado (hecho · estoy aquí · pendiente), qué viene después, marcar paso como hecho.
- **Vídeos de interés** (Vimeo embebido), **enlaces de interés**, **materiales**.
- **Subir documentos** (algunos completan pasos automáticamente).
- **Pedir ayuda:** botón que notifica al equipo (email; WhatsApp API como mejora).

### Panel admin (escritorio) — **prioridad 2**
- **Resumen global:** profes por programa y paso, semáforo *Normal / Más lento / Parado*, inactivos.
- **Buscar y ver profe:** expediente, documentos, progreso, historial de interacciones.
- **Alta y edición de profes** + asignación de ruta + envío de credenciales.
- **Crear / editar rutas** (pasos y recursos de cada paso).
- **Detección de inactividad** → recordatorios.

### Regla del semáforo (propuesta)
- **Parado:** sin actividad ≥ 14 días **o** días en el paso actual > p90 histórico del paso.
- **Más lento:** días en el paso actual > p50 (mediana) histórica del paso.
- **Normal:** resto. Mientras no haya histórico, se usa `paso.dias_esperados`.

---

## 3. Arquitectura

```mermaid
flowchart LR
  P[Profe · móvil] --> FE
  A[Equipo · escritorio] --> FE
  FE[Frontend React<br/>Cloud Run] --> API[API FastAPI<br/>Cloud Run]
  API --> SQL[(Cloud SQL<br/>PostgreSQL)]
  API --> GCS[(Cloud Storage<br/>documentos)]
  API --> MAIL[Email / WhatsApp API]
  SCH[Cloud Scheduler] -->|diario| JOB[Cloud Run Job<br/>inactividad + export]
  JOB --> SQL
  JOB --> BQ[(BigQuery<br/>analítica seudonimizada)]
  SEC[Secret Manager] -.-> API
```

| Pieza | Por qué |
|---|---|
| **Cloud Run** (front + API) | Un enlace HTTPS, escala a 0 (≈ coste 0 con poco tráfico), despliegue con Docker. |
| **Cloud SQL PostgreSQL** | Datos relacionales y con integridad: profes, rutas, pasos, progreso. |
| **Cloud Storage** | Documentos heterogéneos (PDF, fotos, títulos). En la BBDD solo guardamos metadatos y la ruta del fichero. Acceso con URLs firmadas, bucket privado. |
| **BigQuery** | "Los datos detrás": histórico de eventos **sin datos personales** (solo `codigo` de profe) para medir duraciones, embudo y abandonos sin tocar la BBDD operativa. |
| **Cloud Scheduler + Run Job** | Job diario: calcula inactivos, envía recordatorios y exporta eventos a BigQuery. |
| **Secret Manager** | Credenciales de BBDD y APIs fuera del código. |
| **Terraform + GitHub Actions** | Toda la infra como código; CI en cada PR y despliegue automático al mergear a `main`. |

**Stack:** Python 3.12 + FastAPI + SQLAlchemy + Alembic · React + Vite + TypeScript + Tailwind · PostgreSQL 16 · Docker Compose en local · Terraform · GitHub Actions.
**Login:** hasta el 14 ene, selector de usuario de demo; después Firebase Auth / Identity Platform (email + contraseña, roles `profe` / `admin`).

### Privacidad (requisito de la empresa)
- Los datos personales viven **solo** en la tabla `profe_datos_personales` (Cloud SQL). Todo lo demás referencia a la profe por `id` / `codigo` (p. ej. `0417`).
- BigQuery y cualquier export **nunca** llevan nombre, email, teléfono, CV ni conversaciones.
- En desarrollo se usan **solo datos ficticios** (seed). Vídeos: Vimeo de ejemplo. Enlaces: de ejemplo.

---

## 4. Modelo de datos (propuesta inicial)

```mermaid
erDiagram
  PROGRAMA ||--o{ RUTA : tiene
  RUTA ||--o{ PASO : "ordena"
  PASO ||--o{ RECURSO : "vídeos, enlaces, materiales"
  RUTA ||--o{ PROFE : "asignada a"
  PROFE ||--o| PROFE_DATOS_PERSONALES : "PII aislada"
  CIUDAD |o--o{ PROFE_DATOS_PERSONALES : "origen y destino (opcional)"
  PROFE ||--o{ PROGRESO_PASO : avanza
  PASO ||--o{ PROGRESO_PASO : "registra"
  PROFE ||--o{ DOCUMENTO : sube
  TIPO_DOCUMENTO ||--o{ DOCUMENTO : clasifica
  PASO |o--o{ DOCUMENTO : "completa (opcional)"
  PROFE ||--o{ EVENTO : genera
  PROFE ||--o{ INTERACCION : "con el equipo"
  USUARIO_EQUIPO |o--o{ INTERACCION : registra

  PROGRAMA {
    int id PK
    text nombre "creche|primaria|secundaria"
  }
  RUTA {
    int id PK
    int programa_id FK
    text pais "IE por defecto; permite añadir otros países"
    text nombre
    bool activa
  }
  PASO {
    int id PK
    int ruta_id FK
    int orden
    text nombre
    text descripcion
    int dias_esperados
    bool requiere_documento
    text hito_codigo "nulo si no es hito; los hitos se comparan con el histórico"
    bool activo "los pasos usados se archivan, nunca se borran"
  }
  RECURSO {
    int id PK
    int paso_id FK
    text tipo "video|enlace|material"
    text titulo
    text url "vídeo o enlace; nulo si es un fichero subido"
    text storage_path "material subido al bucket desde /admin"
  }
  PROFE {
    uuid id PK
    text codigo UK
    int ruta_id FK
    text estado "activa|pausada|llegada|baja"
    date fecha_alta
    timestamptz ultimo_acceso
  }
  PROFE_DATOS_PERSONALES {
    uuid profe_id PK
    text nombre
    text email UK
    text telefono
    jsonb formulario_inicial
    text notas_llamada
    int ciudad_origen_id FK
    int ciudad_destino_id FK
    bool en_destino
  }
  CIUDAD {
    int id PK
    text nombre "única por país"
    text pais
    float lat
    float lon
  }
  PROGRESO_PASO {
    uuid profe_id FK
    int paso_id FK
    text estado "pendiente|en_curso|hecho"
    timestamptz inicio
    timestamptz fin
    text completado_por "profe|admin|documento"
  }
  DOCUMENTO {
    uuid id PK
    uuid profe_id FK
    int paso_id FK
    int tipo_documento_id FK
    text storage_path "ruta en el bucket (RustFS en local, GCS en GCP)"
    text nombre_fichero
    jsonb metadatos "atributos propios de cada tipo de documento"
    text estado "subido|validado|rechazado"
    timestamptz subido_en
  }
  EVENTO {
    bigint id PK
    uuid profe_id FK
    text tipo "login|paso_hecho|doc_subido|ayuda|alta|estado|doc_revisado"
    jsonb payload
    timestamptz ts
  }
  INTERACCION {
    bigint id PK
    uuid profe_id FK
    int usuario_id FK
    text canal "whatsapp|email|llamada|recordatorio"
    text resumen
    timestamptz ts
  }
  TIPO_DOCUMENTO {
    int id PK
    text nombre "título, certificado de inglés, notas…"
    text descripcion
  }
  USUARIO_EQUIPO {
    int id PK
    text email UK
    text rol
  }
```

- `EVENTO` es el log de todo lo que pasa: alimenta la inactividad, el semáforo y el export a BigQuery.
- Dónde está la profe es un dato personal: vive en `PROFE_DATOS_PERSONALES` (`en_destino` decide si cuenta la ciudad de destino o la de origen) y no sale en eventos, CSV ni BigQuery.
- Las rutas son **plantillas editables**: el admin crea pasos y recursos sin tocar código ("que podamos adaptarlo").
- Duración de un paso = `progreso_paso.fin - progreso_paso.inicio`.
- Una profe tiene como mucho un paso `en_curso`: lo garantiza un índice único parcial en `progreso_paso`.
- `profe.ruta_id` es una ruta fija: una profe no cambia de programa (pendiente de confirmar en [docs/preguntas-empresa.md](docs/preguntas-empresa.md)).
- El código de las profes dadas de alta desde el panel sale de la secuencia `profe_codigo_seq` (`P0001`…): nunca se reutiliza.
- `hito_codigo` enlaza los pasos con los hitos del histórico de la empresa (p. ej. `primera_oferta`), que son menos y más gruesos que nuestros pasos.

---

## 5. Estructura del repo (prevista)

Hoy el repo tiene este README, `docs/`, `data/`, `AGENTS.md`, `CLAUDE.md`, `plan.md` y `.claude/`. La estructura objetivo es:

```
backend/            API FastAPI (app/, tests/, alembic/, Dockerfile)
frontend/           React: /app (profe, móvil) y /admin (equipo, escritorio)
docker-compose.yml  Frontend, FastAPI, PostgreSQL y RustFS en local
.env.example        Puertos y credenciales de ejemplo para desarrollo
db/                 Scripts SQL, carga de datos ficticios y generación de PDF
infra/              Terraform (Cloud Run, Cloud SQL, GCS, BigQuery, Scheduler, IAM)
docs/               Preguntas a la empresa, arquitectura, costes, decisiones
.github/            Workflows de CI/CD y plantilla de PR
data/               Histórico real seudonimizado de la empresa (solo referencia, ver AGENTS.md §5)
AGENTS.md           Reglas para agentes de IA (Codex y Claude Code), basadas en la sección 7
CLAUDE.md           Importa AGENTS.md y plan.md + notas propias de Claude Code
plan.md             Hoja de ruta y tablero de tareas compartido (personas y agentes)
.claude/agents/     Subagentes de Claude Code: Explore, data-analyst, implementer, reviewer
```

## 6. Entorno local

Con Docker en marcha, ejecuta desde la raíz del repositorio

```bash
docker compose up -d --build
```

El frontend está disponible en [localhost:8080/app](http://localhost:8080/app) y la API en [localhost:8000/docs](http://localhost:8000/docs). PostgreSQL y RustFS conservan sus datos entre arranques.

Consulta la [guía de Docker](docs/docker.md) para configurar los puertos, comprobar los servicios y parar el entorno. Para inicializar una base vacía, sigue la [guía de datos ficticios](db/README.md). **Repetir la carga borra los cambios manuales.**

### Próximos pasos

1. Completar la conexión de las vistas del frontend con la API en Docker.
2. **CI** (GitHub Actions) en cada PR: `ruff` + `pytest` del backend contra un Postgres de servicio, `npm run lint` + `npm run build` del frontend, y `terraform fmt -check` + `terraform validate`.
3. **CD** (a partir del 31 dic) en cada push a `main`: `terraform apply`, build de imágenes a Artifact Registry y `gcloud run deploy`. Autenticación con *Workload Identity Federation* (sin claves JSON) y variables del repo `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER`, `GCP_SA_EMAIL`.

## 7. Cómo trabajamos

- `main` protegida: **todo entra por Pull Request** con 1 aprobación (y CI en verde cuando exista). Merge con *squash*.
- Ramas: `feat/…`, `fix/…`, `docs/…`, `infra/…`. Commits estilo *Conventional Commits* (`feat(api): alta de profe`).
- Una tarea = una issue en GitHub Projects = una rama = un PR pequeño.
- Decisiones relevantes → `docs/decisiones.md` (fecha, decisión, por qué).

**Reglas del código (para personas y agentes de IA):**
1. **Privacidad:** los datos personales solo en `profe_datos_personales`; nunca en logs, eventos, BigQuery ni fixtures. Fuera de esa tabla, la profe es su `id`/`codigo`.
2. **Solo datos ficticios** en desarrollo. Nada de secretos en el repo: variables de entorno en local, Secret Manager en GCP.
3. **Esquema solo por migraciones Alembic**; si cambia el modelo, se actualiza el ER de este README en el mismo PR.
4. **Infra solo por Terraform**, nada creado a mano en la consola de GCP.
5. **Rutas configurables:** pasos y recursos salen de la BBDD, no se hardcodean.
6. Lógica no trivial (semáforo, duraciones, permisos, subida de ficheros) lleva al menos un test.
7. UI en español; `/app` diseñada a 375 px (móvil), `/admin` para escritorio.

## 8. Plan y responsables

| Fecha | Hito | Entregable |
|---|---|---|
| 14 → 21 dic | Toma de requisitos y modelo | [docs/preguntas-empresa.md](docs/preguntas-empresa.md) enviado · ER cerrado · BBDD en local con seed · wireframes/frontend del proceso de gestión |
| → 31 dic | MVP en local | API + frontend profe + estado de la profe (tracker y semáforo) |
| 31 dic → 14 ene | GCP | Terraform + despliegue automático · panel admin con vista agregada · export a BigQuery |
| 14 ene → 28 ene | Extras y pulido | Login real · notificación de ayuda · recordatorios de inactividad |
| 19 ene | Jornada de trabajo EDEM | |
| 2 tutorías | Fechas a acordar (Jorge) | Enviar antes al tutor un correo con los puntos a tratar |
| **28 ene** | **Entrega de código** | Repo con CI/CD · imagen de arquitectura + estimación de costes · diagrama BBDD (físico + UML) · vídeo demo ≤ 5 min |
| **1 feb** | **Defensa** | 20 min + 10 min de feedback ante empresa y tutor |

### Estimación de costes (borrador, validar con la calculadora de GCP)
Escenario: ~300 profes activas, 5 personas del equipo. Cloud Run (escala a 0) ~0-5 €/mes · Cloud SQL `db-f1-micro` ~10-15 €/mes · Cloud Storage (<10 GB) <1 €/mes · BigQuery (free tier) ~0 € · Scheduler/Secret Manager/Artifact Registry <1 €/mes · WhatsApp API: pago por conversación iniciada por la empresa. **Total orientativo: 15-25 €/mes.**
