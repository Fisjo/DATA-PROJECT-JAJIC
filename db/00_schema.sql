-- Profes Nómadas · esquema relacional (PostgreSQL 16)
-- Fuente: README §4 (ER). Es idempotente: se puede ejecutar más de una vez.
-- Para empezar de cero (solo desarrollo): DROP SCHEMA public CASCADE; CREATE SCHEMA public;
-- Solo estructura: este fichero no inserta datos.
-- Los datos personales viven SOLO en profe_datos_personales (regla de privacidad, AGENTS.md §4).

BEGIN;

-- ============================================================
-- Catálogo: programas, rutas, pasos y recursos
-- ============================================================

CREATE TABLE IF NOT EXISTS programa (
    id      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre  text NOT NULL UNIQUE                      -- creche | primaria | secundaria
);

CREATE TABLE IF NOT EXISTS ruta (
    id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    programa_id  integer NOT NULL REFERENCES programa(id),
    pais         text    NOT NULL DEFAULT 'IE',       -- permite añadir otros países
    nombre       text    NOT NULL,
    activa       boolean NOT NULL DEFAULT true,
    UNIQUE (programa_id, pais, nombre)
);

CREATE TABLE IF NOT EXISTS paso (
    id                  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ruta_id             integer NOT NULL REFERENCES ruta(id),
    orden               integer NOT NULL CHECK (orden > 0),
    nombre              text    NOT NULL,
    descripcion         text,
    dias_esperados      integer CHECK (dias_esperados >= 0),
    requiere_documento  boolean NOT NULL DEFAULT false,
    hito_codigo         text,                         -- nulo si no es hito; enlaza con el histórico de la empresa
    activo              boolean NOT NULL DEFAULT true -- los pasos con progreso se archivan, nunca se borran
);
-- shortcut: sin UNIQUE (ruta_id, orden) para poder reordenar con un UPDATE; la API cuida el orden, validar si hay duplicados.
CREATE INDEX IF NOT EXISTS paso_ruta_orden_idx ON paso (ruta_id, orden);
CREATE UNIQUE INDEX IF NOT EXISTS paso_hito_uk ON paso (ruta_id, hito_codigo)
    WHERE hito_codigo IS NOT NULL AND activo;

CREATE TABLE IF NOT EXISTS recurso (
    id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    paso_id  integer NOT NULL REFERENCES paso(id),
    tipo     text    NOT NULL CHECK (tipo IN ('video', 'enlace', 'material')),
    titulo        text    NOT NULL,
    url           text,                               -- vídeo o enlace (y materiales externos)
    storage_path  text UNIQUE,                        -- material subido al bucket desde /admin (RustFS en local, GCS en GCP)
    CHECK (url IS NOT NULL OR storage_path IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS recurso_paso_idx ON recurso (paso_id);

-- ============================================================
-- Equipo y profes
-- ============================================================

CREATE TABLE IF NOT EXISTS usuario_equipo (
    id     integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email  text NOT NULL,                             -- dato personal del equipo, no de las profes
    rol    text NOT NULL DEFAULT 'admin' CHECK (rol IN ('admin', 'equipo'))
);
-- Email único sin distinguir mayúsculas (Ana@x.com = ana@x.com).
CREATE UNIQUE INDEX IF NOT EXISTS usuario_equipo_email_uk ON usuario_equipo (lower(email));

-- Numeración de los códigos de las profes dadas de alta desde el panel (p. ej. P0001).
-- Una secuencia no devuelve dos veces el mismo número: un código nunca se reutiliza.
CREATE SEQUENCE IF NOT EXISTS profe_codigo_seq;

CREATE TABLE IF NOT EXISTS profe (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo         text NOT NULL UNIQUE,              -- identificador seudonimizado (p. ej. 0417)
    ruta_id        integer NOT NULL REFERENCES ruta(id), -- ruta fija: no cambia de programa (a confirmar)
    estado         text NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'pausada', 'llegada', 'baja')),
    fecha_alta     date NOT NULL DEFAULT current_date,
    ultimo_acceso  timestamptz
);
CREATE INDEX IF NOT EXISTS profe_ruta_idx ON profe (ruta_id);
CREATE INDEX IF NOT EXISTS profe_estado_idx ON profe (estado);

-- Catálogo de ciudades (origen y destino). Con coordenadas para pintarlas en el mapa del panel.
CREATE TABLE IF NOT EXISTS ciudad (
    id      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre  text NOT NULL,
    pais    text NOT NULL,                            -- código ISO, igual que ruta.pais
    lat     double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lon     double precision NOT NULL CHECK (lon BETWEEN -180 AND 180),
    UNIQUE (nombre, pais)
);

CREATE TABLE IF NOT EXISTS profe_datos_personales (
    profe_id            uuid PRIMARY KEY REFERENCES profe(id) ON DELETE CASCADE,
    nombre              text NOT NULL,
    email               text NOT NULL,
    telefono            text,
    formulario_inicial  jsonb NOT NULL DEFAULT '{}'::jsonb,
    notas_llamada       text
);
-- Dónde está la profe: dato personal, por eso va aquí y no en `profe`. Está en `ciudad_destino_id` si
-- `en_destino`; si no, en `ciudad_origen_id`. Va como ALTER para que también se aplique a una tabla que ya exista.
ALTER TABLE profe_datos_personales ADD COLUMN IF NOT EXISTS ciudad_origen_id  integer REFERENCES ciudad(id);
ALTER TABLE profe_datos_personales ADD COLUMN IF NOT EXISTS ciudad_destino_id integer REFERENCES ciudad(id);
ALTER TABLE profe_datos_personales ADD COLUMN IF NOT EXISTS en_destino        boolean NOT NULL DEFAULT false;
-- Email único sin distinguir mayúsculas (Ana@x.com = ana@x.com).
CREATE UNIQUE INDEX IF NOT EXISTS profe_datos_personales_email_uk ON profe_datos_personales (lower(email));

-- ============================================================
-- Progreso, documentos, eventos e interacciones
-- ============================================================

CREATE TABLE IF NOT EXISTS progreso_paso (
    profe_id        uuid    NOT NULL REFERENCES profe(id) ON DELETE CASCADE,
    paso_id         integer NOT NULL REFERENCES paso(id),
    estado          text    NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'en_curso', 'hecho')),
    inicio          timestamptz,
    fin             timestamptz,
    completado_por  text CHECK (completado_por IN ('profe', 'admin', 'documento')),
    PRIMARY KEY (profe_id, paso_id),
    CHECK (fin IS NULL OR inicio IS NULL OR fin >= inicio)
);
-- Estados coherentes: pendiente no tiene fechas ni autor, en curso solo tiene inicio y hecho lo tiene todo.
-- Va como ALTER para que también se aplique a una tabla que ya exista.
ALTER TABLE progreso_paso DROP CONSTRAINT IF EXISTS progreso_paso_estado_coherente_chk;
ALTER TABLE progreso_paso ADD CONSTRAINT progreso_paso_estado_coherente_chk CHECK (
    (estado = 'pendiente') = (inicio IS NULL)
    AND (estado = 'hecho') = (fin IS NOT NULL)
    AND (estado = 'hecho') = (completado_por IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS progreso_paso_paso_idx ON progreso_paso (paso_id);
CREATE INDEX IF NOT EXISTS progreso_paso_estado_idx ON progreso_paso (estado);
-- Una profe tiene como mucho un paso en curso.
CREATE UNIQUE INDEX IF NOT EXISTS progreso_paso_en_curso_uk ON progreso_paso (profe_id)
    WHERE estado = 'en_curso';

CREATE TABLE IF NOT EXISTS tipo_documento (
    id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre       text NOT NULL UNIQUE,
    descripcion  text
);

CREATE TABLE IF NOT EXISTS documento (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profe_id           uuid    NOT NULL REFERENCES profe(id) ON DELETE CASCADE,
    paso_id            integer REFERENCES paso(id),   -- paso que completa (opcional)
    tipo_documento_id  integer NOT NULL REFERENCES tipo_documento(id),
    storage_path       text    NOT NULL UNIQUE,       -- ruta en el bucket (RustFS en local, GCS en GCP)
    -- Nombre original, para que la profe reconozca lo que subió. Puede llevar datos personales: es una
    -- excepción a R1. Nunca en eventos, logs, exports ni BigQuery (docs/decisiones.md).
    nombre_fichero     text    NOT NULL,
    metadatos          jsonb   NOT NULL DEFAULT '{}'::jsonb, -- atributos propios de cada tipo
    estado             text    NOT NULL DEFAULT 'subido' CHECK (estado IN ('subido', 'validado', 'rechazado')),
    subido_en          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documento_profe_idx ON documento (profe_id);
CREATE INDEX IF NOT EXISTS documento_estado_idx ON documento (estado);  -- bandeja de documentos por revisar

-- El progreso y los documentos de una profe solo pueden ser de pasos de su propia ruta.
-- Es un trigger porque la ruta está en profe y en paso: un CHECK no puede mirar otras tablas.
-- shortcut: no se revisa si cambia profe.ruta_id o paso.ruta_id (hoy son fijos); ampliarlo si una profe puede cambiar de ruta.
CREATE OR REPLACE FUNCTION comprobar_paso_de_su_ruta() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.paso_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM profe p JOIN paso s ON s.ruta_id = p.ruta_id
        WHERE p.id = NEW.profe_id AND s.id = NEW.paso_id
    ) THEN
        RAISE EXCEPTION 'El paso % no pertenece a la ruta de la profe', NEW.paso_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER progreso_paso_ruta_tg BEFORE INSERT OR UPDATE OF profe_id, paso_id ON progreso_paso
    FOR EACH ROW EXECUTE FUNCTION comprobar_paso_de_su_ruta();
CREATE OR REPLACE TRIGGER documento_ruta_tg BEFORE INSERT OR UPDATE OF profe_id, paso_id ON documento
    FOR EACH ROW EXECUTE FUNCTION comprobar_paso_de_su_ruta();

CREATE TABLE IF NOT EXISTS evento (
    id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    profe_id  uuid NOT NULL REFERENCES profe(id) ON DELETE CASCADE,
    tipo      text NOT NULL CHECK (tipo IN ('login', 'paso_hecho', 'doc_subido', 'ayuda', 'alta', 'estado', 'doc_revisado')),
    payload   jsonb NOT NULL DEFAULT '{}'::jsonb,     -- sin datos personales
    ts        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS evento_profe_ts_idx ON evento (profe_id, ts DESC);
CREATE INDEX IF NOT EXISTS evento_tipo_ts_idx ON evento (tipo, ts DESC);

CREATE TABLE IF NOT EXISTS interaccion (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    profe_id   uuid NOT NULL REFERENCES profe(id) ON DELETE CASCADE,
    usuario_id integer REFERENCES usuario_equipo(id) ON DELETE SET NULL, -- nulo en recordatorios automáticos
    canal      text NOT NULL CHECK (canal IN ('whatsapp', 'email', 'llamada', 'recordatorio')),
    resumen    text,
    ts         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS interaccion_profe_ts_idx ON interaccion (profe_id, ts DESC);

COMMIT;
