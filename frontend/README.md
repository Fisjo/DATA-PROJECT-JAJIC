# Frontend · Profes Nómadas

React + Vite + TypeScript + Tailwind. Una sola app con dos vistas:

| Ruta | Para quién | Diseño | Datos |
|---|---|---|---|
| `/app` | La profe | Móvil (375 px) | De prueba (`src/mocks/`), hasta F2.8b |
| `/admin` | El equipo | Escritorio (≥ 1280 px; usable desde 1024 px) | **API real** (`backend/`, FastAPI + Postgres) |

Este documento explica el **panel del equipo (`/admin`)**: qué se ha hecho, cómo funciona y por qué se ha hecho así. Las tareas están en [`plan.md`](../plan.md) (F2.9, F2.2a, F3.4–F3.6) y las decisiones, en [`docs/decisiones.md`](../docs/decisiones.md).

---

## 1. Cómo arrancarlo en local

Hacen falta **tres cosas en marcha a la vez**, cada una en su terminal de **Git Bash** (no PowerShell):

```bash
# 1. Base de datos + almacenamiento (Docker Desktop abierto). Borra y recarga los datos ficticios.
bash db/cargar.sh

# 2. API (déjala abierta)
cd backend
uv sync                                  # solo la primera vez o si cambia uv.lock
.venv/Scripts/uvicorn app.main:app --reload    # http://localhost:8000/docs

# 3. Frontend (déjalo abierto)
cd frontend
npm install                              # solo la primera vez
npm run dev                              # http://localhost:5173/admin
```

En `/admin/login`, elige un usuario del equipo (p. ej. `admin.demo@example.com`).

**"La API no responde":** casi siempre es que el paso 2 no está en marcha o la terminal se cerró. Comprueba que `curl localhost:8000/health` devuelve `{"estado":"ok"}`. Si falla con un error 500, la base de datos no está levantada (paso 1).

Comprobaciones antes de un PR: `npm run lint && npm run build` (frontend) y `ruff check . && pytest` (backend).

---

## 2. Qué hay en el panel

| Pantalla | Ruta | Qué hace |
|---|---|---|
| Login de demo | `/admin/login` | Elegir con qué usuario del equipo se entra (provisional). |
| Resumen | `/admin` | Lo pendiente primero: dudas, documentos y retrasos, con acceso directo a cada profe. **El viaje**: una parada por etapa con cuántas profes hay y cómo van; al pincharla se ve quién está. **Dónde están**: mapa y lista de ciudades. Todo enlaza a Profes ya filtrado. |
| Profes | `/admin/profes` | Profes y documentos juntos. Vistas **Necesitan atención** (por defecto), Con dudas, Con documentos, Retrasadas y Todas; filtros por curso, etapa, ciudad, semáforo y estado, búsqueda, paginación en el servidor y **export CSV seudonimizado**. **Revisar documentos seguidos** (`?ver=bandeja`) abre la bandeja con vista previa y **Validar** / **Rechazar**. Todo va en la URL. |
| Ficha de la profe | `/admin/profes/:id` | Aviso si hay una duda sin responder y pestañas **Su viaje**, **Documentos** (se revisan ahí mismo), **Historial** y **Perfil** (`?ver=`). Acciones: marcar un paso como hecho, cambiar el estado y registrar una interacción. |
| Nueva alta | `/admin/alta` | Tres pasos: **quién es y a dónde va** → **su perfil** (papeles que ya tiene, inglés, mudanza, preferencias, campos libres) → **por dónde empieza**. Una tarjeta de embarque resume lo elegido. Las credenciales siguen **pendientes**. |
| Cursos | `/admin/cursos` | Cursos agrupados por programa, con sus etapas. |
| Crear un curso | `/admin/cursos/nuevo` | Una sola pantalla: para quién, país y etapas, desde cero o copiando otro curso, con vista previa del móvil de la profe. |
| Editor de curso | `/admin/cursos/:rutaId` | Etapas ordenables arrastrando o con ↑/↓; crear, editar, **archivar** (nunca borrar si tienen progreso) y recuperar. Vídeo de Vimeo, enlace o material en cada una. |

---

## 3. Cómo está hecho

### Estructura

```
src/
├── api/
│   ├── admin.ts          Cliente del panel: fetch a /api/admin/… (y /api/demo/…)
│   ├── tiposAdmin.ts     Tipos de las respuestas (mismas formas que backend/app/esquemas.py)
│   ├── tipos.ts          Contrato de /app (sin cambios)
│   └── cliente.ts, mock.ts   Cliente de /app con datos de prueba (sin cambios)
├── admin/
│   ├── Admin.tsx         Rutas de /admin
│   ├── LayoutAdmin.tsx   Barra lateral + comprobación de la sesión de demo
│   ├── comunes.tsx       Componentes del panel: PaginaAdmin (cabecera), Cargando, CajaError,
│   │                     Aviso, Vacio, MiniTracker, EtiquetaEstado, Campo, BotonTexto
│   ├── utilidades.ts     usePeticion (carga + error + recargar), formatos de fecha/días,
│   │                     textoPrograma, clases de formulario, abrirDocumento
│   ├── viaje.ts, mapa.ts, perfil.ts, curso.ts, historial.ts
│   │                     Lógica sin React, con tests en logica.test.ts
│   ├── componentes/      Viaje, MapaProfes, BandejaDocumentos, Perfil, ListaOrdenable…
│   ├── sesionAdmin.ts    Id del usuario del equipo en localStorage (solo el id)
│   └── paginas/          Una pantalla por fichero
└── componentes/
    ├── ChipSemaforo.tsx  Chip del semáforo, compartido por /app y /admin
    └── semaforo.ts       Textos y colores del semáforo
```

### Conexión con la API
- `vite.config.ts` pasa `/api` a `http://localhost:8000` (proxy). En el código, el frontend siempre llama a rutas relativas (`/api/admin/profes`), así que en GCP bastará con servir la API en el mismo dominio o cambiar el proxy.
- Cada petición lleva la cabecera **`X-Demo-Usuario`** con el id del usuario elegido en el login. La API la exige en todas las rutas de `/api/admin`. Si responde 401, el panel cierra la sesión y vuelve al login.
- Los errores de la API vienen **en español** (`detail`) y se muestran tal cual. Si la API no está arrancada, el mensaje lo dice.
- Cada pantalla tiene estados de **carga, vacío y error** (con "Reintentar").

### Lo que hace el backend por el panel (resumen)
- **Lista por inactividad:** una sola consulta SQL calcula, para cada profe, la "última interacción" (lo más reciente entre su último acceso, su último evento y la última interacción del equipo, sin contar los recordatorios automáticos; si no hay nada, la fecha de alta). La paginación se hace en el servidor.
- **Semáforo** (`backend/app/servicios/semaforo.py`, con tests): *Parado* si lleva ≥ 14 días sin actividad o lleva más días en el paso que el p90; *Más lento* si supera la mediana (p50); *Normal* en el resto. El p50/p90 se calcula con los pasos ya cerrados en la base de datos. Si hay menos de 10 casos, se usa `dias_esperados` (p90 = 2 × días esperados).
- **Alta:** en una sola transacción crea la profe, sus datos personales, su progreso (pasos preconfigurados como hechos, el primero sin hacer "en curso" y el resto "pendiente") y un evento sin datos personales. El código (`P0001`, `P0002`…) sale de una secuencia y nunca se reutiliza.
- **Ficheros:** se valida el tipo **por el contenido**, no solo por la extensión (PDF, PNG, JPG, WEBP, DOCX), y el tamaño máximo (10 MB). Se guardan en el bucket privado (RustFS en local) mediante la interfaz `Storage`, que en la fase 3 cambiará a GCS sin tocar el panel.

---

## 4. Por qué se ha hecho así

| Decisión | Por qué |
|---|---|
| **Mismo diseño que `/app`** (tokens de `index.css`, Poppins + Figtree, `Tarjeta`, `Titulo2`, `CasillaEstado`, cabecera con degradado e ilustraciones de la marca, en `public/marca/`) | Una sola identidad visual y menos CSS que mantener. |
| **`ChipSemaforo` compartido** | La profe y el equipo ven exactamente el mismo texto y color para el mismo estado. El aspecto de `/app` no cambia: mismas clases. |
| **Nada hardcodeado del catálogo** (programas, rutas, pasos y recursos salen de la API) | Regla R5: añadir un país, un programa o un paso no debe obligar a tocar código. |
| **Privacidad (R1)** | El nombre de la profe solo se ve dentro del panel. El CSV exportado lleva solo el código. Los eventos guardan ids, nunca nombres. Los logs de la API no guardan la búsqueda (puede llevar un nombre). Las interacciones se registran con una **categoría fija + nota corta** en lugar de texto libre. |
| **Credenciales "pendiente"** | Cómo se guardan usuario y contraseña lo decide otro compañero (F4.9, encaja con Firebase Auth, F4.1). Por eso no hay columnas de credenciales ni se guarda ninguna contraseña. El asistente ya tiene el bloque y el botón (deshabilitado) donde encajará. |
| **Login de demo con `X-Demo-Usuario`** | Permite trabajar ya con permisos (solo un admin da de alta al equipo) sin esperar al login real. No es seguridad: solo sirve para local y demo. |
| **Archivar pasos en vez de borrarlos** | Si un paso tiene progreso de alguna profe, borrarlo rompería su historial. Solo se pueden borrar los pasos que nadie ha usado. |
| **Reordenar arrastrando o con ↑/↓** | Arrastrar es lo más directo; las flechas funcionan con teclado y lector de pantalla. Sin librerías. |
| **Subida a Vimeo solo con `VIMEO_TOKEN`** | El token es un secreto (R2). Sin él, el vídeo se añade pegando su URL y el botón de subida queda deshabilitado con una explicación. |
| **Gráficos y mapa con HTML/SVG, sin librería** | Una librería solo añadiría peso y el mapa no llama a servicios externos. Los valores van escritos (no dependen del color) y la lista de ciudades es la versión accesible del mapa. |
| **Filtros en la URL** | Se pueden compartir, el botón "atrás" funciona y los indicadores del resumen enlazan a la lista ya filtrada. |
| **Accesibilidad** | Etiquetas en todos los campos, foco visible, pestañas con roles ARIA, tablas con cabeceras y textos alternativos en los indicadores visuales. |

---

## 5. Cómo se ha comprobado
- `npm run lint` (0 errores) y `npm run build` en verde.
- Backend: `ruff` limpio y los tests de `pytest` en verde contra el Postgres local (semáforo, orden por inactividad, alta sin datos personales fuera de su tabla, reordenar y archivar pasos, validación de ficheros y de URLs de Vimeo, documentos, CSV y logs sin datos personales).
- Recorrido con la API real y los datos ficticios del seed (300 profes): lista, ficha, descarga con URL firmada (sin firma, el bucket responde 403), alta de una profe de Primaria con un paso ya hecho y capturas de todas las pantallas a 1440 px.

## 6. Pendiente
- Conectar `/app` con la API real (F2.8b); hoy sigue con datos de prueba.
- Login real y credenciales (F4.1, F4.9).
- Almacenamiento en GCS con URLs firmadas (F3.3) y añadir API y frontend al `docker-compose.yml`.
- No se ha probado la subida directa a Vimeo (no hay token) ni se ha revisado `/app` a 375 px tras extraer `ChipSemaforo` (mismas clases, el riesgo es bajo).
