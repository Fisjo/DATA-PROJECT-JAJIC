# Docker en local

Necesitas Docker con Compose. Ejecuta los comandos desde la raíz del repositorio, donde está [docker-compose.yml](../docker-compose.yml).

## Arranque habitual

```bash
docker compose up -d --build
docker compose ps -a
```

Comprueba por separado [el frontend](http://localhost:8080/app) y [FastAPI](http://localhost:8000/health). La API debe devolver `{"estado":"ok"}`.

**Pendiente de integración.** Nginx todavía no reenvía `/api/` a FastAPI. El selector de usuarios de `/admin` falla en el puerto 8080. Para probar el panel con la API de Docker en el puerto 8000, ejecuta `cd frontend && npm ci && npm run dev` desde la raíz y abre [el panel en Vite](http://localhost:5173/admin).

| Servicio | Estado esperado | Acceso por defecto |
| --- | --- | --- |
| `frontend` | En ejecución | [Aplicación](http://localhost:8080/app), solo desde el equipo local |
| `backend` | En ejecución | [Documentación de FastAPI](http://localhost:8000/docs), puerto configurable con `BACKEND_PORT` |
| `postgres` | `healthy` | PostgreSQL 16 en `localhost:5432` |
| `s3` | En ejecución | API en `localhost:9000` y [consola RustFS](http://localhost:9001/rustfs/console/) |
| `s3-init` | `Exited (0)` al terminar | Comprueba o crea el bucket privado `documentos` |
| `pdfs` | Solo durante la carga | El script activa este servicio del perfil `tools` para generar los PDF |

## Primera carga de datos

Si ya tienes profesoras y PDF de una sesión anterior, omite este paso. El arranque habitual reutiliza los volúmenes y una instalación nueva empieza con la base vacía.

**Solo para datos ficticios.** El siguiente comando elimina el esquema `public`, vuelve a crear las tablas y sincroniza los PDF. También elimina los objetos sobrantes del prefijo `profes/` en el bucket. Consulta la [guía de datos](../db/README.md) antes de ejecutarlo.

```bash
bash db/cargar.sh
```

Comprueba que el resumen muestra 300 profesoras y que puedes abrir un PDF en la consola de RustFS. La carga es independiente de los datos simulados del frontend.

## Configuración y puertos

Los valores de [`.env.example`](../.env.example) sirven para desarrollo local. Si necesitas personalizarlos, copia el archivo a `.env` en la raíz y edita esa copia. Si ya tenías `db/.env`, traslada sus valores al nuevo `.env` antes de arrancar. Mantén las credenciales de los volúmenes existentes y deja `.env` fuera de Git.

Si el puerto 8080 está ocupado, establece `FRONTEND_PORT=8081` en `.env`, repite el arranque y abre [localhost:8081/app](http://localhost:8081/app). Nginx sigue escuchando en el puerto 8080 dentro del contenedor.

## Parar y volver a arrancar

```bash
docker compose down
```

Compose elimina los contenedores y conserva los volúmenes del proyecto `profes-nomadas-db`. PostgreSQL usa `pgdata` y RustFS usa `s3data`. Repite el arranque habitual para volver a usarlos. **Evita `down -v` si quieres conservar los datos**, porque elimina también esos volúmenes.
