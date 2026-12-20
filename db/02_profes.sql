-- 02 · Profes ficticias: 300 profes con datos personales, ruta y progreso. Requiere 00_schema.sql y 01_referencia.sql.
--
-- REEJECUTABLE (solo desarrollo): al empezar borra las profes ficticias (F001–F300) y, en cascada,
-- su progreso, documentos, eventos e interacciones. Después hay que volver a ejecutar 03_actividad.sql.
-- Se niega a ejecutarse si hay profes que no sean ficticias.
--
-- Todo es inventado: nombres generados al azar con listas comunes, emails @example.com y teléfonos
-- de un bloque ficticio. No se copia ninguna fila ni código de data/DatosDataProject.csv; del CSV solo se
-- usan agregados: reparto por programa (36 % Crèche) y dónde se queda cada profe (último hito alcanzado).
--
-- Reparto: 300 profes = 108 Crèche, 120 Primaria, 72 Secundaria (se asigna por el nº de profe).
-- Fechas relativas a now(): los datos "envejecen" con el día de ejecución.
-- Reproducible: la semilla es fija, así que a igual día salen las mismas profes.
--
-- Semáforo (README §2) de las profes activas: ~60 % normal, ~25 % más lento, ~15 % parado.
--   normal  → días en el paso ≤ días esperados (mediana)
--   lento   → entre 1,1 y 2,2 veces lo esperado y con acceso en las últimas 2 semanas
--   parado  → más de 2,5 veces lo esperado o sin acceso desde hace ≥ 14 días
-- Invariante: profe.ultimo_acceso nunca es anterior al inicio de su paso actual.

BEGIN;

DO $$
DECLARE
    nombres    text[] := ARRAY['Lucía','María','Carmen','Laura','Marta','Paula','Sara','Elena','Ana','Cristina',
                               'Patricia','Andrea','Claudia','Alba','Irene','Nuria','Beatriz','Silvia','Raquel','Natalia',
                               'Rocío','Sofía','Julia','Carla','Noelia','Inés','Teresa','Pilar','Mónica','Eva',
                               'Alicia','Lorena','Miriam','Ainhoa','Sandra','Verónica','Celia','Diana','Adriana','Marina'];
    apellidos  text[] := ARRAY['García','Martínez','López','Sánchez','Pérez','Gómez','Fernández','Ruiz','Díaz','Moreno',
                               'Álvarez','Romero','Navarro','Torres','Domínguez','Gil','Vázquez','Serrano','Ramos','Blanco',
                               'Molina','Morales','Ortega','Delgado','Castro','Ortiz','Rubio','Marín','Sanz','Iglesias',
                               'Medina','Cortés','Garrido','Santos','Castillo','Lozano','Guerrero','Cano','Prieto','Méndez'];
    notas      text[] := ARRAY['Perfil motivado; quiere empezar cuanto antes.',
                               'Tiene dudas sobre el nivel de inglés; se le recomienda reforzarlo.',
                               'Disponibilidad para mudarse en septiembre.',
                               'Viaja con pareja; necesita vivienda para dos.',
                               'Experiencia previa en el extranjero; proceso sin incidencias esperadas.',
                               'Prefiere una zona concreta de Irlanda; se revisará al buscar centro.',
                               'Pide más información sobre el coste de los trámites.',
                               'Necesita compatibilizar el proceso con su trabajo actual.'];
    motivos    text[] := ARRAY['Quiero mejorar mis condiciones laborales.',
                               'Busco una experiencia internacional.',
                               'Quiero mejorar mi inglés viviendo fuera.',
                               'No encuentro estabilidad en España.',
                               'Me atrae el sistema educativo irlandés.',
                               'Quiero cambiar de aires y crecer profesionalmente.'];
    conocio    text[] := ARRAY['instagram','tiktok','recomendación','web','otro'];
    asignaturas text[] := ARRAY['Inglés','Matemáticas','Lengua','Biología y Geología','Historia','Física y Química'];

    w numeric[];            -- pesos de dónde se queda cada profe (último hito del CSV, agregado)
    u numeric; cum numeric; r numeric; z numeric; dur numeric;
    i int; j int; k int; n int; last_done int;
    v_ruta_nombre text; v_ruta_id int; v_programa text; v_codigo text; v_estado text;
    v_profe_id uuid; v_nivel text; v_titulacion text; v_form jsonb; v_completado text;
    d numeric; a numeric; done_ago numeric;
    paso_ids int[]; dias numeric[]; docs boolean[];
    ini timestamptz[]; fin timestamptz[];
BEGIN
    IF (SELECT count(*) FROM ruta) < 3 THEN
        RAISE EXCEPTION 'Faltan las rutas: ejecuta antes 01_referencia.sql';
    END IF;
    IF EXISTS (SELECT 1 FROM profe WHERE codigo !~ '^F[0-9]{3}$') THEN
        RAISE EXCEPTION 'Hay profes que no son ficticias: este fichero las borraría. Abortado.';
    END IF;

    DELETE FROM profe;          -- en cascada: datos personales, progreso, documentos, eventos, interacciones
    PERFORM setseed(0.42);

    FOR i IN 1..300 LOOP
        v_codigo := 'F' || lpad(i::text, 3, '0');

        -- Ruta: 9/25 Crèche, 10/25 Primaria, 6/25 Secundaria
        IF i % 25 < 9 THEN v_ruta_nombre := 'Crèche';
        ELSIF i % 25 < 19 THEN v_ruta_nombre := 'Primaria';
        ELSE v_ruta_nombre := 'Secundaria';
        END IF;

        SELECT r.id, pr.nombre INTO v_ruta_id, v_programa
        FROM ruta r JOIN programa pr ON pr.id = r.programa_id WHERE r.nombre = v_ruta_nombre;

        SELECT array_agg(id ORDER BY orden), array_agg(coalesce(dias_esperados, 7)::numeric ORDER BY orden),
               array_agg(requiere_documento ORDER BY orden)
        INTO paso_ids, dias, docs
        FROM paso WHERE ruta_id = v_ruta_id AND activo;
        n := array_length(paso_ids, 1);

        -- Paso actual k (k = n+1: ha completado toda la ruta). Pesos en % por paso.
        IF v_ruta_nombre = 'Crèche' THEN w := ARRAY[3,6,10,7,2,35,7,30];
        ELSE w := ARRAY[40,7,12,12,19,10];
        END IF;
        u := random() * 100; cum := 0; k := array_length(w, 1);
        FOR j IN 1..array_length(w, 1) LOOP
            cum := cum + w[j];
            IF u < cum THEN k := j; EXIT; END IF;
        END LOOP;

        -- Estado de la profe
        IF v_ruta_nombre = 'Crèche' AND k >= 7 THEN
            v_estado := 'llegada';
        ELSE
            r := random();
            v_estado := CASE WHEN r < 0.08 THEN 'baja' WHEN r < 0.13 THEN 'pausada' ELSE 'activa' END;
        END IF;

        -- d = días en el paso actual; a = días desde el último acceso (siempre a <= d)
        done_ago := NULL; d := NULL;
        IF v_estado = 'llegada' THEN
            IF k = n + 1 THEN
                a := 2 + random() * 58; done_ago := a + random() * 60;
            ELSE
                d := dias[k] * (0.25 + 1.5 * random()); a := least(random() * 20, d);
            END IF;
        ELSIF v_estado = 'pausada' THEN
            a := 14 + random() * 76; d := greatest(a, dias[k] * (1 + 2 * random()));
        ELSIF v_estado = 'baja' THEN
            a := 60 + random() * 140; d := greatest(a, dias[k] * (1 + 2 * random()));
        ELSE
            r := random();
            IF r < 0.60 THEN                                   -- normal
                d := greatest(0.2, dias[k] * (0.15 + 0.85 * random()));
                a := least(random() * 13, d);
            ELSIF r < 0.85 THEN                                -- más lento
                d := dias[k] * (1.1 + 1.1 * random());
                a := least(random() * 13, d);
            ELSE                                               -- parado
                d := dias[k] * (2.5 + 1.5 * random());
                IF random() < 0.8 THEN
                    a := CASE WHEN random() < 0.55 THEN 14 + random() * 16 ELSE 31 + random() * 44 END;
                ELSE
                    a := random() * 13;
                END IF;
                d := greatest(d, a);
                a := least(a, d);
            END IF;
        END IF;

        -- Línea temporal hacia atrás desde hoy
        ini := array_fill(NULL::timestamptz, ARRAY[n]);
        fin := array_fill(NULL::timestamptz, ARRAY[n]);
        IF k = n + 1 THEN
            last_done := n; fin[n] := now() - done_ago * interval '1 day';
        ELSE
            last_done := k - 1; ini[k] := now() - d * interval '1 day';
        END IF;
        FOR j IN REVERSE last_done..1 LOOP
            IF fin[j] IS NULL THEN fin[j] := ini[j + 1]; END IF;
            z := sqrt(-2 * ln(1 - random())) * cos(2 * pi() * random());
            dur := greatest(0.5, dias[j] * least(3.0, exp(0.6 * z)));
            ini[j] := fin[j] - dur * interval '1 day';
        END LOOP;

        INSERT INTO profe (codigo, ruta_id, estado, fecha_alta, ultimo_acceso)
        VALUES (v_codigo, v_ruta_id, v_estado, ini[1]::date, now() - a * interval '1 day')
        RETURNING id INTO v_profe_id;

        -- Datos personales (ficticios)
        IF v_programa = 'creche' THEN
            v_nivel := (ARRAY['A2','B1','B1','B2','C1'])[1 + floor(random() * 5)::int];
            v_titulacion := (ARRAY['Grado en Educación Infantil','Técnico Superior en Educación Infantil','Magisterio de Educación Infantil'])[1 + floor(random() * 3)::int];
        ELSIF v_programa = 'primaria' THEN
            v_nivel := (ARRAY['B2','C1','C1','C2'])[1 + floor(random() * 4)::int];
            v_titulacion := 'Grado en Educación Primaria';
        ELSE
            v_nivel := (ARRAY['B2','C1','C1','C2'])[1 + floor(random() * 4)::int];
            v_titulacion := 'Grado + Máster en Formación del Profesorado';
        END IF;

        v_form := jsonb_build_object(
            'titulacion',       v_titulacion,
            'universidad',      'Universidad de ejemplo',
            'anio_graduacion',  2012 + floor(random() * 14)::int,
            'nivel_ingles',     v_nivel,
            'programa_deseado', v_programa,
            'experiencia_anios', floor(random() * 10)::int,
            'como_nos_conocio', conocio[1 + floor(random() * 5)::int],
            'motivacion',       motivos[1 + floor(random() * 6)::int]);
        IF v_programa = 'secundaria' THEN
            v_form := v_form || jsonb_build_object('asignaturas',
                CASE WHEN random() < 0.5
                     THEN to_jsonb(ARRAY[asignaturas[1 + floor(random() * 6)::int]])
                     ELSE to_jsonb(ARRAY[asignaturas[1 + floor(random() * 3)::int], asignaturas[4 + floor(random() * 3)::int]])
                END);
        END IF;

        INSERT INTO profe_datos_personales (profe_id, nombre, email, telefono, formulario_inicial, notas_llamada)
        VALUES (v_profe_id,
                nombres[1 + floor(random() * 40)::int] || ' ' || apellidos[1 + floor(random() * 40)::int]
                    || ' ' || apellidos[1 + floor(random() * 40)::int],
                lower(v_codigo) || '@example.com',
                '+34 600 000 ' || lpad(i::text, 3, '0'),
                v_form,
                notas[1 + floor(random() * 8)::int]);

        -- Progreso: pasos hechos, uno en curso y el resto pendientes
        FOR j IN 1..n LOOP
            IF j <= last_done THEN
                r := random();
                v_completado := CASE
                    WHEN docs[j] AND r < 0.30 THEN 'documento'
                    WHEN r < 0.78 THEN 'profe'
                    ELSE 'admin' END;
                INSERT INTO progreso_paso (profe_id, paso_id, estado, inicio, fin, completado_por)
                VALUES (v_profe_id, paso_ids[j], 'hecho', ini[j], fin[j], v_completado);
            ELSIF j = k THEN
                INSERT INTO progreso_paso (profe_id, paso_id, estado, inicio)
                VALUES (v_profe_id, paso_ids[j], 'en_curso', ini[j]);
            ELSE
                INSERT INTO progreso_paso (profe_id, paso_id, estado) VALUES (v_profe_id, paso_ids[j], 'pendiente');
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
