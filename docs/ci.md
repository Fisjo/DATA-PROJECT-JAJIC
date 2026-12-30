# CI: qué se comprueba en cada PR y cómo funciona

El CI (integración continua) es una serie de comprobaciones que GitHub ejecuta solo cada vez que alguien abre o actualiza un PR. Si algo falla, el PR sale en rojo. Está definido en [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) y corresponde a la tarea F2.10 de [plan.md](../plan.md).

> **Pendiente:** el CI avisa, pero no impide fusionar hasta que se active la regla de `main` ([ver cómo](#activar-el-bloqueo-en-github)).

## Resumen

```text
PR abierto o actualizado
        │
        ├── Backend     ruff · formato · esquema en Postgres 16 · pytest
        ├── Frontend    lint · tests de /app · tests de /admin · build
        └── Seguridad   datos personales · claves · vulnerabilidades
        │
        └── CI en verde  ← solo pasa si los tres han pasado
```

Los tres primeros jobs van en paralelo, cada uno en una máquina Linux nueva que se destruye al terminar.

## Cuándo se ejecuta

- **En cada PR**, al abrirlo y con cada push a su rama. Si subes otro cambio mientras el CI está en marcha, se cancela la ejecución anterior y empieza la nueva.
- **En cada push a `main`**, es decir, al fusionar un PR.

Subir una rama sin abrir PR no lo pone en marcha.

## Job 1 · Backend

| Paso | Qué hace | Falla si… |
|---|---|---|
| Postgres 16 | Arranca una base de datos vacía solo para este job y espera a que responda | No arranca |
| Instalar dependencias | `uv sync --locked`: las versiones exactas de `uv.lock` | `uv.lock` no está al día con `pyproject.toml` |
| `ruff check` | Busca errores y malas prácticas en Python | Hay algún aviso |
| `ruff format` | Comprueba el formato, sin cambiar nada | Algún fichero no está formateado |
| Cargar el esquema | Ejecuta `db/00_schema.sql` | El SQL tiene cualquier error |
| `pytest` | Ejecuta todos los tests de la API | Falla un test o no hay base de datos |

**Sin base de datos, falla.** En local, los tests de API se saltan si Postgres no está levantado. En el CI eso daría un verde falso, así que `backend/tests/conftest.py` aborta cuando existe la variable `CI`, que GitHub define siempre.

**No se cargan los datos ficticios.** Los tests crean lo que necesitan y lo deshacen al acabar. Por tanto, el CI comprueba el esquema, pero no `01_referencia.sql`, `02_profes.sql` ni `03_actividad.sql`.

El usuario y la contraseña de Postgres que aparecen en el workflow (`profes`) son los de desarrollo de `.env.example`. No son secretos: esa base de datos solo existe durante el job.

## Job 2 · Frontend

| Paso | Qué hace | Falla si… |
|---|---|---|
| `npm ci` | Instala las versiones exactas de `package-lock.json` con Node 22, la misma versión que usa el Dockerfile | `package-lock.json` no está al día |
| `npm run lint` | Revisa el código con oxlint | Hay errores (los avisos no bloquean) |
| Tests de `/app` | Vista de la profe y todo el código común | Falla un test |
| Tests de `/admin` | Panel del equipo y su cliente de la API | Falla un test |
| `npm run build` | Comprueba los tipos y genera la versión de producción | Hay un error de TypeScript o no compila |

Los tests van en dos pasos para ver de un vistazo qué parte se ha roto, y los de `/admin` se ejecutan aunque fallen los de `/app`. El paso de `/app` incluye todo lo que no es del panel, así que un fichero de test nuevo siempre cae en uno de los dos.

## Job 3 · Seguridad

Este job descarga el historial completo, porque un dato borrado en un commit posterior sigue siendo visible en GitHub. Cada comprobación se ejecuta aunque falle la anterior, para ver todos los problemas a la vez.

### Datos personales y ficheros prohibidos

Lo hace un script propio, [`scripts/ci/comprobar_privacidad.py`](../scripts/ci/comprobar_privacidad.py). Revisa los ficheros del repo y, en los PR, también lo que añade cada commit de la rama y sus mensajes.

| Busca | Se admite |
|---|---|
| Emails | Los de `example.com` y dominios de prueba, más una lista corta de permitidos en el script |
| Teléfonos españoles e irlandeses | Los ficticios: `+34 600 000 xxx` |
| DNI y NIE | Los que tienen la letra de control incorrecta |
| IBAN | Los que tienen los dígitos de control incorrectos |
| Códigos de profe del histórico real | Los inventados: `F001`, `P0001` |
| Cualquier fichero en `data/` | Ninguno |
| `.env`, claves, CSV, Excel, PDF, Word, copias de bases de datos y comprimidos | `.env.example` |

Los logs del CI de un repo público los puede leer cualquiera. Por eso el script dice el fichero, la línea y el tipo de dato, pero **nunca muestra el valor**.

**Límites:** no reconoce nombres propios ni direcciones, y no lee dentro de las imágenes. Eso lo tiene que mirar quien revise el PR.

El paso siguiente ejecuta los tests del propio script, para que nadie lo rompa sin darse cuenta.

### Contraseñas, claves y tokens

Usa [gitleaks](https://github.com/gitleaks/gitleaks), que reconoce los formatos de claves de GCP, GitHub, AWS y muchos otros servicios. Revisa todo el historial y oculta los valores que encuentra.

### Vulnerabilidades en las dependencias

- **Frontend:** `npm audit`.
- **Backend:** `pip-audit`, sobre las versiones de `uv.lock`.

Bloquean con cualquier vulnerabilidad conocida, sea cual sea su gravedad. Se publican vulnerabilidades nuevas a diario, así que **un PR puede salir en rojo sin haber tocado las dependencias**.

## Job 4 · CI en verde

Espera a los otros tres y solo pasa si todos han terminado bien. Existe para que en GitHub haya que exigir un único check: si mañana se añade otro job, basta con incluirlo en su lista `needs`.

## Qué hacer si sale en rojo

En el PR, pulsa *Details* junto al check que falla y abre el paso marcado en rojo.

| Falla | Solución |
|---|---|
| `ruff check` | `cd backend && uv run ruff check . --fix`, y corrige a mano lo que quede |
| `ruff format` | `cd backend && uv run ruff format .` |
| `pytest`, solo en tu ordenador | Tu base local puede tener un esquema antiguo: `bash db/cargar.sh` (**borra los datos locales**) |
| Instalación de dependencias | Ejecuta `uv lock` o `npm install` y sube el fichero lock |
| `npm audit` | `cd frontend && npm audit fix`, y vuelve a pasar los tests |
| `pip-audit` | `cd backend && uv lock --upgrade-package <paquete>`, y vuelve a pasar los tests |
| Dato personal inventado | Usa `example.com`, `+34 600 000 xxx` o códigos `F001` |
| Dato personal **real** | Avisa al equipo, quítalo y reescribe los commits de **tu** rama |
| Clave o contraseña **real** | **Anúlala primero** en el servicio y crea otra. Después, límpiala de la rama |

Borrar un dato real en un commit nuevo no basta: el CI seguirá en rojo porque el dato sigue en el historial. Aunque reescribas la rama, da por hecho que alguien ha podido verlo.

Si es una excepción justificada, por ejemplo un email de contacto público, añádela a la lista del script con su motivo. Así se ve en la revisión del PR.

## Pasarlo en tu ordenador antes del PR

Desde la raíz del repo, en Git Bash:

```bash
# Backend (con la base de datos de db/ levantada)
(cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest)

# Frontend
(cd frontend && npm run lint && npm test && npm run build && npm audit)

# Datos personales y ficheros prohibidos
git fetch origin
python scripts/ci/comprobar_privacidad.py --desde origin/main
```

El script de privacidad solo ve los ficheros que git ya conoce: haz antes `git add` de los nuevos.

## Activar el bloqueo en GitHub

Lo hace una persona con permisos de administrador, una sola vez y después de que el CI se haya ejecutado en algún PR:

1. *Settings → Rules → Rulesets → New branch ruleset*.
2. Estado *Active* y, como rama de destino, la rama por defecto (`main`).
3. Marcar *Require a pull request before merging*, con 1 aprobación.
4. Marcar *Require status checks to pass* y añadir **CI en verde**.
5. Guardar.

## Qué se ha cambiado en el repo

| Fichero | Cambio |
|---|---|
| `.github/workflows/ci.yml` | El CI |
| `scripts/ci/` | El detector de datos personales y sus tests |
| `backend/tests/test_seguridad.py` | Tests nuevos: ninguna ruta del panel responde sin usuario, el alta no deja datos personales en los logs, los errores no devuelven lo enviado, el CSV no lleva datos personales, la búsqueda resiste inyección SQL y CORS rechaza orígenes desconocidos |
| `backend/tests/conftest.py` | En el CI, aborta si no hay base de datos |
| `backend/tests/test_api_profes.py` | Un test del semáforo usa 16 días en vez de 15: el umbral es el p75 (15) y hay que superarlo |
| `frontend/src/admin/*.test.tsx`, `frontend/src/api/admin.test.ts` | Primeros tests de `/admin`: acceso, resumen, lista, ficha, alta, documentos, cursos y errores de la API |
| `frontend/src/test/adminFalso.ts` | API simulada con datos inventados para esos tests |
| `data/` y `.gitignore` | El histórico de la empresa sale del repo |
| `AGENTS.md`, `README.md`, `plan.md`, `docs/decisiones.md` | Reflejan estos cambios |

No se ha tocado el código de la app, las dependencias, los Dockerfile ni el despliegue.

### El histórico de la empresa (`data/`)

El repo es público, así que `data/` ha salido de git y cada persona lo guarda en local.

- **Antes de actualizar `main` con este cambio, copia `data/` fuera del repo.** Git borra de tu carpeta los ficheros que dejan de estar versionados. Después puedes volver a ponerlos en `data/`: git los ignorará.
- **Los ficheros siguen en el historial de git.** Para ocultarlos hay que hacer privado el repo o reescribir el historial, y eso lo tiene que decidir el equipo.

## Qué no cubre

- **Navegador real:** los tests de pantallas usan un navegador simulado. No comprueban el aspecto ni que `/app` se vea bien a 375 px.
- **Imágenes de Docker:** ni se construyen ni se analizan. La imagen actual del frontend (`nginx:1.27-alpine`) tiene vulnerabilidades conocidas; es provisional y habrá que revisarla antes de desplegar en GCP.
- **Terraform y despliegue:** se añadirán en las tareas F3.1 y F3.2.

## Mantenimiento

- **Las actions van fijadas por su SHA**, con la versión en un comentario al lado. Así nadie puede cambiar el código que ejecutamos moviendo una etiqueta. Para actualizar una, cambia el SHA y el comentario.
- **El workflow solo tiene permiso de lectura** y no usa ningún secreto.
- **Si cambia la versión de Node** en `frontend/Dockerfile`, cámbiala también en `ci.yml`.
