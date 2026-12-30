# Base de datos local (on-prem)

Entorno de datos para desarrollar en local, antes de pasar a GCP: **PostgreSQL** para los datos relacionales y un **bucket S3** para los documentos de las profes. Todo con datos ficticios.

## Cargar datos ficticios

Para el arranque habitual, consulta la [guía de Docker](../docs/docker.md). Si necesitas inicializar una base vacía o restablecer la demo, ejecuta el siguiente comando desde la raíz con Docker en marcha.

**Atención.** El script borra el esquema `public`: se pierden las altas y los cambios manuales. Si hay profes que no son ficticias (código distinto de `Fnnn`), avisa y solo continúa si escribes `BORRAR`. También sincroniza los PDF y elimina los objetos sobrantes bajo `profes/` en el bucket configurado.

```bash
bash db/cargar.sh
```

## Servicios de datos del [Compose de la raíz](../docker-compose.yml)

| Servicio | Qué es | Acceso |
|---|---|---|
| `postgres` | PostgreSQL 16 | `localhost:5432` · base, usuario y contraseña: `profes` |
| `s3` | RustFS: almacenamiento tipo S3, el equivalente local de Cloud Storage | API `localhost:9000` · consola http://localhost:9001/rustfs/console/ · usuario `profes`, contraseña `profes-secret` |
| `s3-init` | Crea el bucket privado `documentos` y termina | — |
| `pdfs` | Genera los PDFs de relleno (solo bajo demanda, lo lanza `cargar.sh`) | — |

Para cambiar puertos o credenciales, copia [`.env.example`](../.env.example) a `.env` en la raíz antes del primer arranque.

## Los 5 ficheros SQL (se ejecutan en este orden)

| Fichero | Qué hace |
|---|---|
| `00_schema.sql` | Crea las 13 tablas con sus claves, restricciones e índices. Solo estructura, sin datos. |
| `01_referencia.sql` | Catálogo: 3 programas, 3 rutas, 19 pasos (con hitos y días esperados calibrados con el CSV de la empresa), recursos de ejemplo, tipos de documento y 3 usuarios del equipo. |
| `02_profes.sql` | 300 profes ficticias (`F001`–`F300`) con datos personales, ruta y progreso. El reparto por programa y por paso sigue al CSV. |
| `03_actividad.sql` | Documentos, eventos (logins, pasos hechos, ayudas…) e interacciones del equipo, coherentes con el progreso de cada profe. |
| `04_ciudades.sql` | Ciudades de España e Irlanda, ciudad y perfil inventados de las profes ficticias y unas pocas dudas sin responder. **No borra nada.** |

**¿Ya tenías la base cargada?** No hace falta reiniciarla. Desde la raíz, esto añade la tabla y las columnas nuevas sin borrar datos (se puede repetir):

```bash
docker compose exec -T postgres psql -U profes -d profes < db/00_schema.sql
docker compose exec -T postgres psql -U profes -d profes < db/04_ciudades.sql
```

Lo que conviene saber:
- Las fechas son **relativas a hoy**, para que el panel no "envejezca". Los datos no son idénticos entre ejecuciones, pero la estructura sí.
- `01`, `02` y `03` son **reejecutables**: borran lo suyo al empezar. Si se vuelve a ejecutar uno, hay que ejecutar también los siguientes (`cargar.sh` lo hace todo en orden).
- Al ejecutarlos directamente, los SQL 01–03 **se detienen** si la base contiene profes que no sean ficticias (código distinto de `Fnnn`).
- No copian nada de `data/`: del CSV real solo usan agregados (medianas y proporciones).

## Los PDFs (`pdfs/`)

`generar_pdfs.py` lee la tabla `documento` y, por cada fila, crea un PDF de una página con una frase de ejemplo ("Documento ficticio: esto es un ejemplo de documento de la profe F009 (cv)"). Lo sube al bucket en la ruta que dice `storage_path` (`profes/F009/cv/<uuid>.pdf`), y borra del bucket los PDFs que ya no estén en la tabla. Ocupan unos 540 KB en total. Se ejecuta en un contenedor, así que no hace falta instalar Python.

## Ver los datos

- **Postgres:** la extensión PostgreSQL de VS Code o cualquier cliente, con los datos de la tabla de arriba (SSL desactivado).
- **Documentos:** la consola web del bucket.
