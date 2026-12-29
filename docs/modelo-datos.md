# Modelo de datos · Profes Nómadas

Explicación del modelo entidad-relación que implementa [db/00_schema.sql](../db/00_schema.sql) (PostgreSQL 16).
Estado a 29 de diciembre de 2026. Si cambia el esquema, hay que actualizar este documento, el [UML](uml.md) y el ER del [README](../README.md).

## 1. La idea en un párrafo

El equipo define **programas**, cada uno con sus **rutas**, formadas por **pasos** ordenados con sus **recursos**. Esa es la plantilla. Cada **profe** sigue una ruta, y su avance por ella se guarda en **progreso_paso**. Por el camino sube **documentos**, genera **eventos** y tiene **interacciones** con el equipo. Los datos personales de la profe están apartados en una tabla propia.

| Bloque | Tablas | Cambia cuando… |
|---|---|---|
| Catálogo (la plantilla) | `programa`, `ruta`, `paso`, `recurso`, `responsable`, `paso_responsable`, `tipo_documento` | el equipo edita un curso |
| Personas | `profe`, `profe_datos_personales`, `usuario_equipo` | hay un alta o un cambio de datos |
| Seguimiento | `progreso_paso`, `documento` | la profe avanza |
| Histórico | `evento`, `interaccion` | pasa algo |

Son 14 tablas.

## 2. Diagrama entidad-relación

```mermaid
erDiagram
  PROGRAMA ||--o{ RUTA : tiene
  RUTA ||--o{ PASO : ordena
  PASO ||--o{ RECURSO : ofrece
  PASO ||--o{ PASO_RESPONSABLE : "depende de"
  RESPONSABLE ||--o{ PASO_RESPONSABLE : interviene
  RUTA ||--o{ PROFE : "asignada a"
  PROFE ||--o| PROFE_DATOS_PERSONALES : "se identifica con"
  PROFE ||--o{ PROGRESO_PASO : avanza
  PASO ||--o{ PROGRESO_PASO : registra
  PROFE ||--o{ DOCUMENTO : sube
  TIPO_DOCUMENTO ||--o{ DOCUMENTO : clasifica
  PASO |o--o{ DOCUMENTO : "pide (opcional)"
  PROFE ||--o{ EVENTO : genera
  PROFE ||--o{ INTERACCION : recibe
  USUARIO_EQUIPO |o--o{ INTERACCION : "registra (opcional)"

  PROGRAMA {
    int id PK
    text nombre UK
  }
  RUTA {
    int id PK
    int programa_id FK
    text pais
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
    text hito_codigo
    bool activo
    text siguiente_accion
  }
  RESPONSABLE {
    int id PK
    text nombre UK
    text tipo "profe|equipo|externo"
  }
  PASO_RESPONSABLE {
    int paso_id PK, FK
    int responsable_id PK, FK
  }
  RECURSO {
    int id PK
    int paso_id FK
    text tipo
    text titulo
    text url
    text storage_path UK
  }
  PROFE {
    uuid id PK
    text codigo UK
    int ruta_id FK
    text estado
    date fecha_alta
    timestamptz ultimo_acceso
  }
  PROFE_DATOS_PERSONALES {
    uuid profe_id PK, FK
    text nombre
    text email UK
    text telefono
    jsonb formulario_inicial
    text notas_llamada
  }
  PROGRESO_PASO {
    uuid profe_id PK, FK
    int paso_id PK, FK
    text estado
    timestamptz inicio
    timestamptz fin
    text completado_por
  }
  TIPO_DOCUMENTO {
    int id PK
    text nombre UK
    text descripcion
  }
  DOCUMENTO {
    uuid id PK
    uuid profe_id FK
    int paso_id FK
    int tipo_documento_id FK
    text storage_path UK
    text nombre_fichero
    jsonb metadatos
    text estado
    timestamptz subido_en
  }
  EVENTO {
    bigint id PK
    uuid profe_id FK
    text tipo
    jsonb payload
    timestamptz ts
  }
  USUARIO_EQUIPO {
    int id PK
    text email UK
    text rol
  }
  INTERACCION {
    bigint id PK
    uuid profe_id FK
    int usuario_id FK
    text canal
    text resumen
    timestamptz ts
  }
```

**Cómo leer las líneas:** `||` es exactamente uno, `o|` es cero o uno y `o{` es cero o muchos. Así, `PROGRAMA ||--o{ RUTA` significa que un programa tiene cero o muchas rutas y cada ruta es de un solo programa.

## 3. Tablas

Salvo que se indique «opcional», todas las columnas son obligatorias.

### 3.1 Catálogo

**`programa`**: Crèche, Primaria y Secundaria.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero autogenerado | Clave primaria |
| `nombre` | texto | Único |

**`ruta`**: el camino de un programa hacia un país.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero autogenerado | Clave primaria |
| `programa_id` | entero | → `programa` |
| `pais` | texto | Por defecto `IE`. Permite añadir otros destinos sin cambiar el modelo |
| `nombre` | texto | Único junto con programa y país |
| `activa` | booleano | Por defecto, sí |

**`paso`**: cada etapa de una ruta.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero autogenerado | Clave primaria |
| `ruta_id` | entero | → `ruta` |
| `orden` | entero mayor que 0 | Posición en la ruta. Lo mantiene la API |
| `nombre` | texto | |
| `descripcion` | texto, opcional | |
| `dias_esperados` | entero ≥ 0, opcional | Referencia del semáforo cuando no hay histórico suficiente |
| `requiere_documento` | booleano | Por defecto, no |
| `hito_codigo` | texto, opcional | Enlaza con un hito del histórico de la empresa. No se repite entre los pasos activos de una ruta |
| `activo` | booleano | Un paso con progreso se archiva, no se borra |
| `siguiente_accion` | texto, opcional | Qué tiene que hacer la profe en este paso |

**`responsable`**: quién puede intervenir en un paso. El equipo amplía la lista sin tocar código.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero autogenerado | Clave primaria |
| `nombre` | texto | Como lo lee la profe («el Teaching Council»). Único sin distinguir mayúsculas |
| `tipo` | texto | `profe`, `equipo` o `externo` |

**`paso_responsable`**: de quién depende cada paso. Resuelve la relación muchos a muchos entre `paso` y `responsable`.

| Columna | Tipo | Notas |
|---|---|---|
| `paso_id` | entero | → `paso`. Clave primaria junto con `responsable_id` |
| `responsable_id` | entero | → `responsable` |

La frase «la profe y el equipo» no se guarda: se compone uniendo los nombres. Describe el paso en general, no la situación de cada profe.

**`recurso`**: vídeos, enlaces y materiales de un paso.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero autogenerado | Clave primaria |
| `paso_id` | entero | → `paso` |
| `tipo` | texto | `video`, `enlace` o `material` |
| `titulo` | texto | |
| `url` | texto, opcional | Para contenido externo |
| `storage_path` | texto, opcional, único | Para ficheros subidos al bucket |

Debe haber `url` o `storage_path`.

**`tipo_documento`**: título, notas, certificado de inglés, CV y otro.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero autogenerado | Clave primaria |
| `nombre` | texto | Único |
| `descripcion` | texto, opcional | |

### 3.2 Personas

**`profe`**: la profe sin ningún dato que la identifique.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | UUID | Clave primaria |
| `codigo` | texto, único | Seudónimo: `P0001` en altas desde el panel, `F001` en datos ficticios |
| `ruta_id` | entero | → `ruta`. Una profe sigue una sola ruta |
| `estado` | texto | `activa` (por defecto), `pausada`, `llegada` o `baja` |
| `fecha_alta` | fecha | Por defecto, hoy |
| `ultimo_acceso` | fecha y hora, opcional | |

Los códigos del panel salen de la secuencia `profe_codigo_seq`, que no repite números.

**`profe_datos_personales`**: único sitio con los datos personales de la profe.

| Columna | Tipo | Notas |
|---|---|---|
| `profe_id` | UUID | Clave primaria y → `profe` |
| `nombre` | texto | |
| `email` | texto | Único sin distinguir mayúsculas |
| `telefono` | texto, opcional | |
| `formulario_inicial` | JSON | Respuestas del formulario de captación |
| `notas_llamada` | texto, opcional | |

**`usuario_equipo`**: quién usa el panel.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero autogenerado | Clave primaria |
| `email` | texto | Único sin distinguir mayúsculas |
| `rol` | texto | `admin` (por defecto) o `equipo` |

### 3.3 Seguimiento

**`progreso_paso`**: en qué punto está cada profe en cada paso. Resuelve la relación muchos a muchos entre `profe` y `paso`.

| Columna | Tipo | Notas |
|---|---|---|
| `profe_id` | UUID | → `profe`. Clave primaria junto con `paso_id` |
| `paso_id` | entero | → `paso` |
| `estado` | texto | `pendiente` (por defecto), `en_curso` o `hecho` |
| `inicio` | fecha y hora, opcional | Vacío si está pendiente; obligatorio en los demás estados |
| `fin` | fecha y hora, opcional | Solo si está hecho; nunca anterior a `inicio` |
| `completado_por` | texto, opcional | `profe`, `admin` o `documento`. Solo si está hecho |

La duración de un paso es `fin - inicio`.

**`documento`**: los ficheros que aporta una profe. La base guarda los datos del fichero; el fichero está en el bucket.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | UUID | Clave primaria |
| `profe_id` | UUID | → `profe` |
| `paso_id` | entero, opcional | → `paso` al que pertenece |
| `tipo_documento_id` | entero | → `tipo_documento` |
| `storage_path` | texto, único | Ruta en el bucket, sin datos personales |
| `nombre_fichero` | texto | Nombre original. Puede llevar datos personales (ver §5) |
| `metadatos` | JSON | Datos propios de cada tipo, como el nivel de un certificado o el motivo de un rechazo |
| `estado` | texto | `subido` (por defecto, en revisión), `validado` o `rechazado` |
| `subido_en` | fecha y hora | |

### 3.4 Histórico

**`evento`**: registro de lo que pasa. Alimenta la inactividad y, más adelante, BigQuery.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero grande autogenerado | Clave primaria |
| `profe_id` | UUID | → `profe` |
| `tipo` | texto | `login`, `paso_hecho`, `doc_subido`, `ayuda`, `alta`, `estado` o `doc_revisado` |
| `payload` | JSON | Identificadores y categorías, sin datos personales |
| `ts` | fecha y hora | |

**`interaccion`**: contactos entre el equipo y la profe.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | entero grande autogenerado | Clave primaria |
| `profe_id` | UUID | → `profe` |
| `usuario_id` | entero, opcional | → `usuario_equipo`. Vacío en recordatorios automáticos |
| `canal` | texto | `whatsapp`, `email`, `llamada` o `recordatorio` |
| `resumen` | texto, opcional | |
| `ts` | fecha y hora | |

## 4. Reglas que garantiza la base de datos

Estas reglas se cumplen aunque el código de la aplicación tenga un fallo.

| Regla | Cómo |
|---|---|
| Una profe tiene como mucho un paso en curso | Índice único parcial `progreso_paso_en_curso_uk` |
| El progreso y los documentos son de pasos de la ruta de la profe | Función `comprobar_paso_de_su_ruta` y dos triggers |
| No hay dos personas con el mismo email, con o sin mayúsculas | Índices únicos sobre `lower(email)` |
| Un paso pendiente no tiene fechas ni autor, uno en curso solo tiene inicio y uno hecho tiene inicio, fin y autor | `CHECK` `progreso_paso_estado_coherente_chk` |
| Los estados, tipos y canales son de una lista cerrada | Restricciones `CHECK` |
| Un recurso siempre apunta a algo | `CHECK` sobre `url` y `storage_path` |

**Al borrar:**
- Borrar una **profe** borra en cascada sus datos personales, progreso, documentos, eventos e interacciones. Los ficheros del bucket no se borran solos.
- Borrar a alguien del **equipo** conserva sus interacciones, con el autor vacío.
- No se puede borrar un **programa, ruta, paso, responsable o tipo de documento** que esté en uso.
- Borrar un **paso** sin usar borra sus asignaciones de responsables.

## 5. Privacidad

- La profe se identifica en el resto del modelo solo por `id` y `codigo`. El panel une ambas tablas para mostrar el nombre.
- Esto es **seudonimización**, no anonimización: quien tenga acceso a la base puede volver a identificar a la profe.
- **Excepción:** `documento.nombre_fichero` conserva el nombre original para que la profe reconozca lo que subió. Nunca debe aparecer en eventos, logs, exports ni BigQuery. Está pendiente de confirmar con la empresa.
- `interaccion.resumen` es texto: la API lo limita a una categoría fija y una nota corta, pero la base no lo controla.
- El email de `usuario_equipo` es un dato personal del equipo, no de las profes.
- En desarrollo se usan solo datos ficticios.

## 6. Decisiones de diseño

| Decisión | Por qué |
|---|---|
| Plantilla (catálogo) separada del progreso | Se pueden editar los cursos sin tocar código |
| Datos personales en tabla aparte | Los exports y la analítica trabajan sin ellos |
| `progreso_paso` y `evento` a la vez | El primero dice cómo está cada profe ahora; el segundo, qué pasó y cuándo |
| Columnas JSON en `metadatos`, `payload` y `formulario_inicial` | Su contenido varía según el tipo y no se relaciona con otras tablas |
| Archivar pasos en vez de borrarlos | No se pierde el histórico de quien ya los hizo |
| UUID en `profe` y `documento` | No se pueden adivinar recorriendo números |
| Fichero en el bucket y no en la base | La base queda pequeña y barata; en GCP el bucket es Cloud Storage |

## 7. Límites conocidos

| Límite | Consecuencia | Posible arreglo |
|---|---|---|
| `paso.orden` se puede repetir dentro de una ruta | Orden ambiguo si la API falla | Restricción única diferida |
| `programa.nombre` distingue mayúsculas | «Crèche» y «crèche» serían dos programas | Índice sobre `lower(nombre)` |
| No se guarda quién valida un documento ni cuándo | Sin trazabilidad en `documento` | Columnas `revisado_por` y `revisado_en` |
| Cambiar la ruta de una profe no revisa su progreso anterior | Hoy no se permite cambiar | Revisar si la empresa lo pide |
| No se guardan las versiones del esquema | `CREATE TABLE IF NOT EXISTS` no altera tablas existentes | Alembic o SQL numerados |

## 8. Decisiones pendientes

| Tema | Propuesta | Efecto en el modelo |
|---|---|---|
| Documentos distintos para cada profe | Plantilla por paso (`documento_paso`) y lista por profe (`documento_pedido`) | Dos tablas nuevas; `documento` apunta al pedido |
| Login | Firebase Auth / Identity Platform, sin contraseñas en la base | Columna `auth_uid` en `profe` y `usuario_equipo` |
| Migraciones | Decidir antes de desplegar en Cloud SQL | Cómo se aplican los cambios |
| Cambio de programa | Preguntado a la empresa | Si es posible, historial de rutas por profe |

## 9. Cómo probarlo en local

Desde la raíz, con Docker en marcha:

```bash
bash db/cargar.sh
```

**Borra los datos locales** y carga el catálogo y 300 profes ficticias. Más detalles en [db/README.md](../db/README.md).
