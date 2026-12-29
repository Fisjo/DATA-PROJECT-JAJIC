# UML · Profes Nómadas

Diagramas UML de la base de datos que implementa [db/00_schema.sql](../db/00_schema.sql).
Estado a 29 de diciembre de 2026. El detalle de cada columna y las reglas están en [modelo-datos.md](modelo-datos.md).

Si cambia el esquema, hay que actualizar este documento en el mismo PR.

## 1. Diagrama de clases

Cada clase es una tabla.

```mermaid
classDiagram
  direction TB

  class Programa {
    id: int PK
    nombre: text
  }
  class Ruta {
    id: int PK
    pais: text = IE
    nombre: text
    activa: boolean = true
  }
  class Paso {
    id: int PK
    orden: int
    nombre: text
    descripcion: text [0..1]
    dias_esperados: int [0..1]
    requiere_documento: boolean = false
    hito_codigo: text [0..1]
    activo: boolean = true
    siguiente_accion: text [0..1]
  }
  class Responsable {
    id: int PK
    nombre: text
    tipo: TipoResponsable
  }
  class Recurso {
    id: int PK
    tipo: TipoRecurso
    titulo: text
    url: text [0..1]
    storage_path: text [0..1]
  }
  class Profe {
    id: uuid PK
    codigo: text
    estado: EstadoProfe = activa
    fecha_alta: date = hoy
    ultimo_acceso: timestamptz [0..1]
  }
  class ProfeDatosPersonales {
    nombre: text
    email: text
    telefono: text [0..1]
    formulario_inicial: jsonb
    notas_llamada: text [0..1]
  }
  class ProgresoPaso {
    estado: EstadoPaso = pendiente
    inicio: timestamptz [0..1]
    fin: timestamptz [0..1]
    completado_por: CompletadoPor [0..1]
  }
  class Documento {
    id: uuid PK
    storage_path: text
    nombre_fichero: text
    metadatos: jsonb
    estado: EstadoDocumento = subido
    subido_en: timestamptz = ahora
  }
  class TipoDocumento {
    id: int PK
    nombre: text
    descripcion: text [0..1]
  }
  class Evento {
    id: bigint PK
    tipo: TipoEvento
    payload: jsonb
    ts: timestamptz = ahora
  }
  class Interaccion {
    id: bigint PK
    canal: CanalInteraccion
    resumen: text [0..1]
    ts: timestamptz = ahora
  }
  class UsuarioEquipo {
    id: int PK
    email: text
    rol: RolEquipo = admin
  }

  Programa "1" -- "0..*" Ruta : tiene
  Ruta "1" -- "0..*" Paso : ordena
  Paso "1" -- "0..*" Recurso : ofrece
  Paso "0..*" -- "0..*" Responsable : depende de
  Ruta "1" -- "0..*" Profe : asignada a
  Profe "1" *-- "0..1" ProfeDatosPersonales : se identifica con
  Profe "1" *-- "0..*" ProgresoPaso : avanza
  Paso "1" -- "0..*" ProgresoPaso : registra
  Profe "1" *-- "0..*" Documento : sube
  Paso "0..1" -- "0..*" Documento : pide
  TipoDocumento "1" -- "0..*" Documento : clasifica
  Profe "1" *-- "0..*" Evento : genera
  Profe "1" *-- "0..*" Interaccion : recibe
  UsuarioEquipo "0..1" -- "0..*" Interaccion : registra
```

**Cómo leerlo:**
- **Rombo relleno (composición):** la parte no existe sin la profe. Al borrar una profe se borran sus datos personales, progreso, documentos, eventos e interacciones.
- **Línea simple (asociación):** los dos lados existen por separado. No se puede borrar un programa, ruta, paso o tipo de documento en uso. Al borrar a alguien del equipo, sus interacciones se conservan sin autor.
- **`[0..1]`:** el atributo es opcional. **`= valor`:** valor por defecto.
- **`PK`:** clave primaria. Las claves ajenas no se escriben como atributos porque ya las representan las líneas.
- La relación entre `Paso` y `Responsable` es la tabla `paso_responsable`, que no tiene atributos propios.
- `ProgresoPaso` es la clase que une `Profe` y `Paso`: se identifica por los dos a la vez. `ProfeDatosPersonales` se identifica por su `Profe`.
- Las clases no tienen operaciones porque son tablas; la lógica está en la API.

## 2. Listas de valores

Son los tipos que usan las clases. En la base no son tipos `ENUM`, sino textos limitados con `CHECK`.

```mermaid
classDiagram
  direction TB

  class EstadoProfe {
    <<enumeration>>
    activa
    pausada
    llegada
    baja
  }
  class EstadoPaso {
    <<enumeration>>
    pendiente
    en_curso
    hecho
  }
  class CompletadoPor {
    <<enumeration>>
    profe
    admin
    documento
  }
  class EstadoDocumento {
    <<enumeration>>
    subido
    validado
    rechazado
  }
  class TipoResponsable {
    <<enumeration>>
    profe
    equipo
    externo
  }
  class TipoRecurso {
    <<enumeration>>
    video
    enlace
    material
  }
  class RolEquipo {
    <<enumeration>>
    admin
    equipo
  }
  class CanalInteraccion {
    <<enumeration>>
    whatsapp
    email
    llamada
    recordatorio
  }
  class TipoEvento {
    <<enumeration>>
    login
    paso_hecho
    doc_subido
    ayuda
    alta
    estado
    doc_revisado
  }
```

## 3. Estados de un paso

Recorrido de `ProgresoPaso.estado` para una profe.

```mermaid
stateDiagram-v2
  [*] --> pendiente : alta
  [*] --> en_curso : alta, primer paso sin hacer
  [*] --> hecho : alta, ya lo tenía hecho
  pendiente --> en_curso : se cierra el paso anterior
  en_curso --> hecho : lo marca el equipo o se valida su documento
  pendiente --> hecho : se cierra sin haberlo empezado
  hecho --> [*]
```

- Una profe tiene como mucho un paso `en_curso`.
- Cada estado exige sus datos: `pendiente` no tiene fechas ni autor, `en_curso` solo tiene inicio y `hecho` tiene inicio, fin y autor.
- Está previsto que la profe también pueda marcar sus pasos; esa parte de la API aún no existe.
- La base comprueba que cada estado sea coherente, pero no el orden de los cambios: de eso se encarga la API.

## 4. Estados de un documento

Recorrido de `Documento.estado`.

```mermaid
stateDiagram-v2
  [*] --> subido : la profe lo sube
  subido --> validado : el equipo lo acepta
  subido --> rechazado : el equipo lo rechaza e indica el motivo
  validado --> [*]
  rechazado --> [*]
```

- La profe ve `subido` como «En revisión».
- Un documento ya revisado no cambia de estado. Si se rechaza, la idea es que la profe suba otro, que será un documento nuevo.
- Hoy, validar un documento cierra su paso aunque falten otros. Cambiará si se aprueba la lista de documentos por profe.
- La subida desde la vista de la profe aún no está conectada a la API.

## 5. Qué puede cambiar

Hay dos decisiones abiertas que afectarían al diagrama de clases (ver [modelo-datos.md](modelo-datos.md), apartado 8):
- **Documentos por profe:** dos clases nuevas, `DocumentoPaso` y `DocumentoPedido`.
- **Login:** un atributo `auth_uid` en `Profe` y `UsuarioEquipo`.
