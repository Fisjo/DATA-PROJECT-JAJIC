-- 03 · Actividad ficticia: documentos, eventos e interacciones. Requiere 00_schema.sql, 01_referencia.sql y 02_profes.sql.
--
-- REEJECUTABLE (solo desarrollo): al empezar vacía documento, evento e interaccion y los regenera
-- a partir de las profes y su progreso actuales. Si se vuelve a ejecutar 02_profes.sql, hay que volver a ejecutar este.
-- Se niega a ejecutarse si hay profes que no sean ficticias.
--
-- Qué genera (todo coherente con el progreso y con profe.ultimo_acceso):
--   documento    pasos que piden documento: los completados "por documento" siempre tienen uno validado; el
--                resto, según estado del paso. storage_path = profes/<codigo>/<tipo>/<uuid>.pdf
--                (los PDFs de relleno que apuntan a esas rutas se suben al bucket con un script aparte).
--   evento       login (alta, visitas, antes de cada acción de la profe y último acceso), paso_hecho,
--                doc_subido y ayuda. Los payload llevan solo ids y categorías, nunca datos personales.
--   interaccion  respuestas a peticiones de ayuda, contactos del equipo (whatsapp/llamada/email) y
--                recordatorios automáticos (sin usuario) a las profes activas inactivas ≥ 14 días.
-- Los resúmenes son frases genéricas sin datos personales. Fechas relativas a now().

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM profe) THEN
        RAISE EXCEPTION 'No hay profes: ejecuta antes 02_profes.sql';
    END IF;
    IF EXISTS (SELECT 1 FROM profe WHERE codigo !~ '^F[0-9]{3}$') THEN
        RAISE EXCEPTION 'Hay profes que no son ficticias: este fichero borraría su actividad. Abortado.';
    END IF;
    PERFORM setseed(0.43);
END $$;

TRUNCATE documento, evento, interaccion RESTART IDENTITY;

-- Resumen por profe: instante de alta, último acceso y su paso más avanzado (el actual).
CREATE TEMP TABLE tmp_pr ON COMMIT DROP AS
SELECT p.id AS profe_id, p.codigo, p.estado, p.ultimo_acceso AS ua,
       (SELECT min(g.inicio) FROM progreso_paso g WHERE g.profe_id = p.id) AS alta,
       cur.id AS paso_id, cur.nombre AS paso,
       -- conteos por profe: se calculan aquí porque un generate_series sin referencia a la profe se evalúa una sola vez
       CASE WHEN random() < 0.12 THEN 1 + (random() < 0.3)::int ELSE 0 END AS n_ayuda,
       floor(random() * 3)::int + (random() < 0.4)::int AS n_contactos
FROM profe p
CROSS JOIN LATERAL (
    SELECT s.id, s.nombre
    FROM progreso_paso g JOIN paso s ON s.id = g.paso_id
    WHERE g.profe_id = p.id AND g.estado <> 'pendiente'
    ORDER BY s.orden DESC LIMIT 1
) cur;

-- ------------------------------------------------------------
-- Documentos
-- ------------------------------------------------------------

WITH base AS (
    SELECT t.profe_id, t.codigo, t.ua, g.paso_id, g.estado AS pe, g.inicio, g.fin, g.completado_por, s.orden,
           CASE WHEN r.nombre = 'Crèche' THEN 'c' ELSE 'p' END AS grupo
    FROM tmp_pr t
    JOIN progreso_paso g ON g.profe_id = t.profe_id
    JOIN paso s ON s.id = g.paso_id
    JOIN ruta r ON r.id = s.ruta_id
    WHERE s.requiere_documento AND g.estado IN ('hecho', 'en_curso')
),
plantilla(grupo, orden, tipo, descripcion) AS (VALUES
    ('c', 2, 'cv',                 NULL),
    ('c', 5, 'otro',               'Oferta de trabajo'),
    ('p', 1, 'titulo',             NULL),
    ('p', 1, 'notas',              NULL),
    ('p', 1, 'certificado_ingles', NULL),
    ('p', 2, 'otro',               'Justificante de solicitud al Teaching Council'),
    ('p', 4, 'cv',                 NULL)
),
cand0 AS (
    SELECT b.*, pl.tipo, pl.descripcion,
           random() AS r1, random() AS r2, random() AS r3, random() AS r4, random() AS r5
    FROM base b JOIN plantilla pl ON pl.grupo = b.grupo AND pl.orden = b.orden
),
cand AS (
    SELECT * FROM cand0
    WHERE completado_por = 'documento'
       OR (pe = 'hecho' AND r5 < 0.85)
       OR (pe = 'en_curso' AND r5 < 0.65)
),
docs AS (
    SELECT c.*, gen_random_uuid() AS id,
           CASE WHEN c.pe = 'hecho' THEN 'validado'
                WHEN c.r2 < 0.55 THEN 'subido'
                WHEN c.r2 < 0.75 THEN 'rechazado'
                ELSE 'validado' END AS estado,
           CASE WHEN c.pe = 'hecho' THEN c.inicio + (c.fin - c.inicio) * (0.2 + 0.7 * c.r1)
                ELSE c.inicio + (c.ua - c.inicio) * c.r1 END AS subido_en
    FROM cand c
)
INSERT INTO documento (id, profe_id, paso_id, tipo_documento_id, storage_path, nombre_fichero, metadatos, estado, subido_en)
SELECT d.id, d.profe_id, d.paso_id, td.id,
       'profes/' || d.codigo || '/' || d.tipo || '/' || d.id || '.pdf',
       CASE WHEN d.tipo = 'otro' THEN 'documento.pdf' ELSE d.tipo || '.pdf' END,
       CASE d.tipo
           WHEN 'titulo' THEN jsonb_build_object('institucion', 'Universidad de ejemplo', 'anio_expedicion', 2012 + floor(d.r3 * 14)::int)
           WHEN 'notas' THEN jsonb_build_object('institucion', 'Universidad de ejemplo', 'nota_media', round((6.0 + d.r3 * 3.5)::numeric, 1))
           WHEN 'certificado_ingles' THEN jsonb_build_object(
               'nivel', CASE WHEN d.r3 < 0.6 THEN 'C1' ELSE 'C2' END,
               'entidad', (ARRAY['Cambridge', 'Trinity', 'EOI'])[1 + floor(d.r4 * 3)::int],
               'fecha_expedicion', current_date - floor(d.r3 * 1500)::int)
           WHEN 'cv' THEN jsonb_build_object('idioma', 'en', 'paginas', 1 + (d.r3 < 0.3)::int)
           ELSE jsonb_build_object('descripcion', d.descripcion)
       END
       || CASE WHEN d.estado = 'rechazado'
               THEN jsonb_build_object('motivo_rechazo',
                    (ARRAY['Documento ilegible', 'Falta la traducción', 'Documento incompleto', 'Formato no válido'])[1 + floor(d.r4 * 4)::int])
               ELSE '{}'::jsonb END,
       d.estado, d.subido_en
FROM docs d
JOIN tipo_documento td ON td.nombre = d.tipo;

-- ------------------------------------------------------------
-- Peticiones de ayuda (~12 % de las profes, 1-2 cada una): dan un evento y una interacción de respuesta
-- ------------------------------------------------------------

CREATE TEMP TABLE tmp_ayuda ON COMMIT DROP AS
-- Si ya terminó la ruta, el último acceso puede ser posterior al fin del último paso.
WITH peticiones AS MATERIALIZED (
    SELECT t.profe_id, t.alta + (least(t.ua, ultimo.fin) - t.alta) * random() AS ts,
           (ARRAY['duda_paso', 'documento', 'otro'])[1 + floor(random() * 3)::int] AS motivo
    FROM tmp_pr t
    JOIN progreso_paso ultimo ON ultimo.profe_id = t.profe_id AND ultimo.paso_id = t.paso_id
    CROSS JOIN LATERAL generate_series(1, t.n_ayuda) g
)
SELECT a.profe_id, a.ts, g.paso_id, s.nombre AS paso, a.motivo
FROM peticiones a
JOIN progreso_paso g ON g.profe_id = a.profe_id
    AND g.inicio <= a.ts AND (g.fin IS NULL OR a.ts < g.fin)
JOIN paso s ON s.id = g.paso_id;

-- ------------------------------------------------------------
-- Eventos (se insertan en orden cronológico)
-- ------------------------------------------------------------

INSERT INTO evento (profe_id, tipo, payload, ts)
SELECT profe_id, tipo, payload, ts
FROM (
    -- primer login el día del alta
    SELECT t.profe_id, 'login' AS tipo, jsonb_build_object('dispositivo', 'movil') AS payload,
           least(t.ua, t.alta + interval '1 day' * random()) AS ts
    FROM tmp_pr t
    UNION ALL
    -- visitas repartidas entre el alta y el último acceso (una cada 3-13 días de media)
    SELECT t.profe_id, 'login',
           jsonb_build_object('dispositivo', CASE WHEN random() < 0.85 THEN 'movil' ELSE 'escritorio' END),
           t.alta + (t.ua - t.alta) * random()
    FROM tmp_pr t
    CROSS JOIN LATERAL generate_series(1,
        least(60, floor(extract(epoch FROM t.ua - t.alta) / 86400 / (3 + 10 * random())))::int) g
    UNION ALL
    -- el último login es exactamente profe.ultimo_acceso
    SELECT t.profe_id, 'login', jsonb_build_object('dispositivo', 'movil'), t.ua
    FROM tmp_pr t
    UNION ALL
    -- login justo antes de cada paso que marca la profe
    SELECT t.profe_id, 'login', jsonb_build_object('dispositivo', 'movil'), greatest(t.alta, g.fin - interval '2 minutes')
    FROM tmp_pr t JOIN progreso_paso g ON g.profe_id = t.profe_id
    WHERE g.estado = 'hecho' AND g.completado_por = 'profe'
    UNION ALL
    -- login justo antes de cada documento subido
    SELECT t.profe_id, 'login', jsonb_build_object('dispositivo', 'movil'), greatest(t.alta, d.subido_en - interval '3 minutes')
    FROM tmp_pr t JOIN documento d ON d.profe_id = t.profe_id
    UNION ALL
    SELECT g.profe_id, 'paso_hecho', jsonb_build_object('paso_id', g.paso_id, 'completado_por', g.completado_por), g.fin
    FROM progreso_paso g WHERE g.estado = 'hecho'
    UNION ALL
    SELECT d.profe_id, 'doc_subido',
           jsonb_build_object('documento_id', d.id, 'tipo', td.nombre, 'paso_id', d.paso_id), d.subido_en
    FROM documento d JOIN tipo_documento td ON td.id = d.tipo_documento_id
    UNION ALL
    SELECT a.profe_id, 'ayuda', jsonb_build_object('paso_id', a.paso_id, 'motivo', a.motivo), a.ts
    FROM tmp_ayuda a
) e
ORDER BY ts;

-- ------------------------------------------------------------
-- Interacciones (se insertan en orden cronológico)
-- ------------------------------------------------------------

WITH eq AS (SELECT array_agg(id ORDER BY id) AS ids FROM usuario_equipo)
INSERT INTO interaccion (profe_id, usuario_id, canal, resumen, ts)
SELECT profe_id, usuario_id, canal, resumen, ts
FROM (
    -- el equipo responde a cada petición de ayuda en las 24 h siguientes
    SELECT a.profe_id, eq.ids[1 + floor(random() * cardinality(eq.ids))::int] AS usuario_id,
           CASE WHEN random() < 0.7 THEN 'whatsapp' ELSE 'email' END AS canal,
           'Respuesta a petición de ayuda sobre el paso "' || a.paso || '"' AS resumen,
           least(now(), a.ts + interval '1 hour' * (1 + 23 * random())) AS ts
    FROM tmp_ayuda a CROSS JOIN eq
    UNION ALL
    -- contactos del equipo (1-3 por profe, algo más de uno de media)
    SELECT t.profe_id, eq.ids[1 + floor(random() * cardinality(eq.ids))::int],
           CASE WHEN random() < 0.60 THEN 'whatsapp' WHEN random() < 0.625 THEN 'llamada' ELSE 'email' END,
           CASE WHEN random() < 0.5 THEN 'Seguimiento del paso "' || t.paso || '"'
                WHEN random() < 0.6 THEN 'Resolución de dudas sobre el paso "' || t.paso || '"'
                ELSE 'Recordatorio de documentación pendiente' END,
           t.alta + (now() - t.alta) * random()
    FROM tmp_pr t CROSS JOIN eq
    CROSS JOIN LATERAL generate_series(1, t.n_contactos) g
    UNION ALL
    -- recordatorio automático cada 14 días sin acceso a las profes activas (máx. 3, sin usuario)
    SELECT t.profe_id, NULL, 'recordatorio',
           'Aviso automático por ' || (k * 14) || ' días sin acceder',
           least(now(), t.ua + k * 14 * interval '1 day' + interval '8 hours' * random())
    FROM tmp_pr t
    CROSS JOIN LATERAL generate_series(1, least(3, floor(extract(epoch FROM now() - t.ua) / 86400 / 14))::int) k
    WHERE t.estado = 'activa'
) i
ORDER BY ts;

COMMIT;
