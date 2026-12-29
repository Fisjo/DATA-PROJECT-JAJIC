-- 01 · Datos de referencia (catálogo). Requiere haber ejecutado 00_schema.sql.
-- Programas, rutas, pasos, recursos, tipos de documento y equipo. Todo ficticio o de ejemplo.
--
-- REEJECUTABLE, pero DESTRUCTIVO (solo desarrollo): al empezar vacía el catálogo y, en cascada,
-- todo lo que depende de él (profes, datos personales, progreso, documentos, eventos e interacciones).
-- Después de volver a ejecutarlo hay que ejecutar también 02_profes.sql y 03_actividad.sql.
--
-- Convención de los hitos: `hito_codigo` marca el paso cuyo logro registra el histórico de la
-- empresa (data/DatosDataProject.csv). `dias_esperados` sale de las medianas (p50) entre hitos
-- de ese histórico cuando se indica "CSV"; si pone "est." es una estimación sin dato real.
-- El mapeo es aproximado y hay que validarlo con la empresa (plan.md F1.4).

BEGIN;

-- Salvaguarda: este fichero solo debe vaciar datos ficticios (profes F001, F002…).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM profe WHERE codigo !~ '^F[0-9]{3}$') THEN
        RAISE EXCEPTION 'Hay profes que no son ficticias: este fichero las borraría. Abortado.';
    END IF;
END $$;

TRUNCATE paso_responsable, responsable, recurso, paso, ruta, programa, tipo_documento, usuario_equipo RESTART IDENTITY CASCADE;

-- ------------------------------------------------------------
-- Programas y rutas
-- ------------------------------------------------------------

INSERT INTO programa (nombre) VALUES ('creche'), ('primaria'), ('secundaria');

INSERT INTO ruta (programa_id, nombre)
SELECT p.id, v.ruta
FROM (VALUES ('creche', 'Crèche'), ('primaria', 'Primaria'), ('secundaria', 'Secundaria')) AS v(programa, ruta)
JOIN programa p ON p.nombre = v.programa;

-- ------------------------------------------------------------
-- Pasos · Crèche (el trabajo va primero; no necesita Teaching Council)
-- ------------------------------------------------------------

INSERT INTO paso (ruta_id, orden, nombre, descripcion, dias_esperados, requiere_documento, hito_codigo)
SELECT r.id, v.orden, v.nombre, v.descripcion, v.dias, v.doc, v.hito
FROM ruta r
CROSS JOIN (VALUES
    (1, 'Punto de partida',            'Conoce cómo se trabaja en una crèche y todo el proceso.',                                  3, false, 'empieza_con_nosotras'),  -- est.
    (2, 'CV y carta',                  'Redacta el CV y la carta al estilo irlandés y espera la corrección del equipo.',          14, true,  NULL),                    -- est.
    (3, 'Primer contacto con crèches', 'Escribe a las crèches y envía su candidatura.',                                           26, false, 'primer_contacto_creches'), -- CSV: empezar→contacto p50 43 = pasos 1+2+3
    (4, 'Entrevistas',                 'Agenda con el equipo un ensayo de entrevista y hace las entrevistas con las crèches.',     7, false, 'primera_entrevista'),     -- CSV: contacto→entrevista p50 7
    (5, 'Oferta y papeles',            'Recibe la primera oferta, el equipo le dice si es buena y presenta los papeles a tiempo.', 7, true,  'primera_oferta'),         -- est. (CSV: entrevista→oferta p50 2, sin contar papeles)
    (6, 'Mudanza',                     'Busca piso y consulta al equipo si es buena opción o una estafa.',                        33, false, 'llega_a_irlanda'),        -- CSV: oferta→llegada p50 40 = pasos 5+6
    (7, 'Llegada y contrato',          'Saca el número fiscal, abre cuenta en el banco y firma el contrato.',                      4, false, 'empieza_a_trabajar')     -- CSV: llegada→trabajar p50 4
) AS v(orden, nombre, descripcion, dias, doc, hito)
WHERE r.nombre = 'Crèche';

-- ------------------------------------------------------------
-- Pasos · Primaria y Secundaria (el registro oficial va primero; mismos pasos en ambas)
-- El histórico las junta, así que comparten las mismas cifras.
-- ------------------------------------------------------------

INSERT INTO paso (ruta_id, orden, nombre, descripcion, dias_esperados, requiere_documento, hito_codigo)
SELECT r.id, v.orden, v.nombre,
       v.descripcion || CASE WHEN v.orden = 2 AND r.nombre = 'Secundaria'
                             THEN ' En secundaria el registro es por asignaturas.' ELSE '' END,
       v.dias, v.doc, v.hito
FROM ruta r
CROSS JOIN (VALUES
    (1, 'Papeles',          'Pide título, notas y guías docentes y se saca el nivel de inglés C1 oficial.',         140, true,  'empieza_con_nosotras'),  -- CSV: empezar→solicitud p50 150 = pasos 1+2
    (2, 'Solicitud',        'Solicita el alta en el Teaching Council, el registro oficial de docentes.',             10, true,  'envia_solicitud_tc'),
    (3, 'Espera y número',  'El Teaching Council estudia su caso, puede pedir más papeles y le da su número.',       73, false, 'recibe_numero_tc'),      -- CSV: solicitud→número p50 73
    (4, 'CV y formulario',  'Prepara el CV, la carta y el formulario y espera la corrección del equipo.',            14, true,  NULL),                    -- est.
    (5, 'Búsqueda',         'Envía candidaturas a los centros y hace entrevistas.',                                  34, false, 'primera_oferta'),        -- CSV: número→oferta p50 48 (solo 6 casos) = pasos 4+5
    (6, 'Mudanza y alta',   'Se muda y la dan de alta en Educación, imprescindible para cobrar.',                    30, false, NULL)                     -- est.
) AS v(orden, nombre, descripcion, dias, doc, hito)
WHERE r.nombre IN ('Primaria', 'Secundaria');

-- ------------------------------------------------------------
-- De quién depende cada paso y qué hacer en él (ejemplos, por validar con la empresa)
-- ------------------------------------------------------------

-- El orden de inserción es el orden en que se leen ("la profe y el equipo").
INSERT INTO responsable (nombre, tipo) VALUES
    ('la profe',            'profe'),
    ('las crèches',         'externo'),
    ('el equipo',           'equipo'),
    ('el Teaching Council', 'externo'),
    ('los centros',         'externo'),
    ('la administración',   'externo');

CREATE TEMP TABLE tmp_guia (ruta text, orden int, quien text[], accion text) ON COMMIT DROP;
INSERT INTO tmp_guia VALUES
    ('Crèche', 1, '{la profe,el equipo}',    'Mira el vídeo de bienvenida y apunta tus dudas para la primera sesión.'),
    ('Crèche', 2, '{la profe,el equipo}',    'Termina tu CV y tu carta de presentación en formato irlandés. El equipo los revisa contigo.'),
    ('Crèche', 3, '{la profe}',              'Escribe a las crèches y envíales tu candidatura.'),
    ('Crèche', 4, '{las crèches}',           'Practica la entrevista con las preguntas más habituales de las crèches.'),
    ('Crèche', 5, '{las crèches,el equipo}', 'Comparte la oferta con el equipo y presenta los papeles a tiempo.'),
    ('Crèche', 6, '{la profe}',              'Reserva alojamiento para tus primeras semanas.'),
    ('Crèche', 7, '{la profe,el equipo}',    'Pide cita para el número PPS en cuanto tengas dirección.');
INSERT INTO tmp_guia
SELECT r, v.orden, v.quien::text[], v.accion
FROM (VALUES ('Primaria'), ('Secundaria')) AS rr(r)
CROSS JOIN (VALUES
    (1, '{la profe}',            'Escanea tu título y tu certificado de inglés C1 en buena calidad.'),
    (2, '{la profe,el equipo}',  'Rellena el formulario online del Teaching Council con la guía paso a paso.'),
    (3, '{el Teaching Council}', 'Mientras esperas, completa el Garda Vetting: la comprobación de antecedentes para trabajar con niños.'),
    (4, '{la profe,el equipo}',  'Envía el primer borrador de tu CV para que el equipo lo revise.'),
    (5, '{los centros}',         'Practica la entrevista con las preguntas más habituales de los centros irlandeses.'),
    (6, '{la administración}',   'Pide cita para el número PPS en cuanto tengas dirección en Irlanda.')
) AS v(orden, quien, accion);

UPDATE paso p SET siguiente_accion = g.accion
FROM tmp_guia g JOIN ruta r ON r.nombre = g.ruta
WHERE p.ruta_id = r.id AND p.orden = g.orden;

INSERT INTO paso_responsable (paso_id, responsable_id)
SELECT p.id, re.id
FROM tmp_guia g
JOIN ruta r ON r.nombre = g.ruta
JOIN paso p ON p.ruta_id = r.id AND p.orden = g.orden
JOIN responsable re ON re.nombre = ANY (g.quien);

-- ------------------------------------------------------------
-- Recursos (vídeos de Vimeo de ejemplo, enlaces y materiales de ejemplo)
-- ------------------------------------------------------------

INSERT INTO recurso (paso_id, tipo, titulo, url)
SELECT p.id, v.tipo, v.titulo, v.url
FROM (VALUES
    ('Crèche', 1, 'video',    'Cómo se trabaja en una crèche',                         'https://vimeo.com/000000101'),
    ('Crèche', 1, 'enlace',   'Qué es una crèche en Irlanda (ejemplo)',                'https://example.com/creche/que-es'),
    ('Crèche', 2, 'video',    'Cómo escribir tu CV y tu carta al estilo irlandés',     'https://vimeo.com/000000102'),
    ('Crèche', 2, 'material', 'Plantilla de CV y carta (ejemplo)',                     'https://example.com/materiales/plantilla-cv-carta.pdf'),
    ('Crèche', 3, 'video',    'Cómo escribir a las crèches',                           'https://vimeo.com/000000103'),
    ('Crèche', 3, 'enlace',   'Listado de crèches (ejemplo)',                          'https://example.com/creche/listado'),
    ('Crèche', 4, 'video',    'Cómo preparar la entrevista',                           'https://vimeo.com/000000104'),
    ('Crèche', 4, 'enlace',   'Agenda tu ensayo de entrevista (ejemplo)',              'https://example.com/entrevista/agendar'),
    ('Crèche', 5, 'video',    'Cómo valorar una oferta y qué papeles presentar',       'https://vimeo.com/000000105'),
    ('Crèche', 5, 'material', 'Checklist de papeles (ejemplo)',                        'https://example.com/materiales/checklist-papeles.pdf'),
    ('Crèche', 6, 'video',    'Cómo buscar piso sin caer en estafas',                  'https://vimeo.com/000000106'),
    ('Crèche', 6, 'enlace',   'Consejos de alquiler (ejemplo)',                        'https://example.com/mudanza/alquiler'),
    ('Crèche', 7, 'video',    'Tu primera semana: número fiscal, banco y contrato',    'https://vimeo.com/000000107'),
    ('Crèche', 7, 'enlace',   'Trámites al llegar (ejemplo)',                          'https://example.com/llegada/tramites')
) AS v(ruta, orden, tipo, titulo, url)
JOIN ruta r ON r.nombre = v.ruta
JOIN paso p ON p.ruta_id = r.id AND p.orden = v.orden;

INSERT INTO recurso (paso_id, tipo, titulo, url)
SELECT p.id, v.tipo, v.titulo, v.url
FROM (VALUES ('Primaria'), ('Secundaria')) AS rr(ruta)
CROSS JOIN (VALUES
    (1, 'video',    'Cómo funciona el proceso de registro',                  'https://vimeo.com/000000201'),
    (1, 'enlace',   'Guía de documentos que necesitas (ejemplo)',            'https://example.com/registro/documentos'),
    (1, 'material', 'Checklist de papeles (ejemplo)',                        'https://example.com/materiales/checklist-papeles.pdf'),
    (2, 'video',    'Cómo solicitar el alta en el Teaching Council',         'https://vimeo.com/000000202'),
    (2, 'enlace',   'Web del Teaching Council (ejemplo)',                    'https://example.com/teaching-council'),
    (3, 'video',    'Qué hacer mientras esperas tu número',                  'https://vimeo.com/000000203'),
    (4, 'video',    'Cómo es un CV al estilo irlandés',                      'https://vimeo.com/000000204'),
    (4, 'material', 'Plantilla de CV y carta (ejemplo)',                     'https://example.com/materiales/plantilla-cv-carta.pdf'),
    (5, 'video',    'Cómo buscar centros y preparar la entrevista',          'https://vimeo.com/000000205'),
    (5, 'enlace',   'Listado de centros (ejemplo)',                          'https://example.com/centros/listado'),
    (6, 'video',    'Mudanza y alta en Educación',                           'https://vimeo.com/000000206'),
    (6, 'enlace',   'Cómo detectar estafas de alquiler (ejemplo)',           'https://example.com/mudanza/estafas')
) AS v(orden, tipo, titulo, url)
JOIN ruta r ON r.nombre = rr.ruta
JOIN paso p ON p.ruta_id = r.id AND p.orden = v.orden;

-- ------------------------------------------------------------
-- Tipos de documento y equipo (ficticios)
-- ------------------------------------------------------------

INSERT INTO tipo_documento (nombre, descripcion) VALUES
    ('titulo',             'Título universitario'),
    ('notas',              'Expediente de notas'),
    ('certificado_ingles', 'Certificado oficial de inglés'),
    ('cv',                 'Currículum y carta'),
    ('otro',               'Otro documento');

INSERT INTO usuario_equipo (email, rol) VALUES
    ('admin.demo@example.com',  'admin'),
    ('equipo.uno@example.com',  'equipo'),
    ('equipo.dos@example.com',  'equipo');

COMMIT;
