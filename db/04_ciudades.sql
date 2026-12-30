-- 04 · Ciudades (catálogo) y perfil ampliado de las profes ficticias. Requiere 00_schema.sql.
--
-- NO DESTRUCTIVO y reejecutable: añade las ciudades que falten y solo rellena huecos de las profes
-- ficticias (F001–F300). No toca a las profes dadas de alta desde el panel. Sirve también para poner al
-- día una BBDD local que ya existía:
--   docker compose exec -T postgres psql -U profes -d profes < db/00_schema.sql
--   docker compose exec -T postgres psql -U profes -d profes < db/04_ciudades.sql
--
-- Coordenadas aproximadas (centro de la ciudad). Para abrir otro país, añadir aquí sus ciudades.

BEGIN;

INSERT INTO ciudad (nombre, pais, lat, lon) VALUES
    ('Dublín', 'IE', 53.35, -6.26), ('Cork', 'IE', 51.90, -8.47), ('Galway', 'IE', 53.27, -9.05),
    ('Limerick', 'IE', 52.66, -8.63), ('Waterford', 'IE', 52.26, -7.11), ('Drogheda', 'IE', 53.72, -6.35),
    ('Dundalk', 'IE', 54.00, -6.40), ('Bray', 'IE', 53.20, -6.10), ('Navan', 'IE', 53.65, -6.68),
    ('Kilkenny', 'IE', 52.65, -7.25), ('Ennis', 'IE', 52.84, -8.98), ('Carlow', 'IE', 52.84, -6.93),
    ('Naas', 'IE', 53.22, -6.66), ('Athlone', 'IE', 53.42, -7.94), ('Letterkenny', 'IE', 54.95, -7.73),
    ('Tralee', 'IE', 52.27, -9.70), ('Sligo', 'IE', 54.27, -8.47), ('Wexford', 'IE', 52.34, -6.46),
    ('Castlebar', 'IE', 53.85, -9.30), ('Mullingar', 'IE', 53.53, -7.34),
    ('Madrid', 'ES', 40.42, -3.70), ('Barcelona', 'ES', 41.39, 2.17), ('Valencia', 'ES', 39.47, -0.38),
    ('Sevilla', 'ES', 37.39, -5.98), ('Zaragoza', 'ES', 41.65, -0.89), ('Málaga', 'ES', 36.72, -4.42),
    ('Murcia', 'ES', 37.99, -1.13), ('Palma', 'ES', 39.57, 2.65), ('Las Palmas', 'ES', 28.12, -15.43),
    ('Santa Cruz de Tenerife', 'ES', 28.46, -16.25), ('Bilbao', 'ES', 43.26, -2.93), ('Alicante', 'ES', 38.35, -0.48),
    ('Córdoba', 'ES', 37.89, -4.78), ('Valladolid', 'ES', 41.65, -4.72), ('Vigo', 'ES', 42.24, -8.72),
    ('A Coruña', 'ES', 43.36, -8.41), ('Oviedo', 'ES', 43.36, -5.85), ('Granada', 'ES', 37.18, -3.60),
    ('Vitoria', 'ES', 42.85, -2.67), ('Pamplona', 'ES', 42.81, -1.65), ('San Sebastián', 'ES', 43.32, -1.98),
    ('Santander', 'ES', 43.46, -3.80), ('Almería', 'ES', 36.84, -2.46), ('Burgos', 'ES', 42.34, -3.70),
    ('Castellón', 'ES', 39.99, -0.04), ('Albacete', 'ES', 38.99, -1.86), ('Logroño', 'ES', 42.47, -2.45),
    ('Badajoz', 'ES', 38.88, -6.97), ('Salamanca', 'ES', 40.97, -5.66), ('Huelva', 'ES', 37.26, -6.95),
    ('Lleida', 'ES', 41.62, 0.62), ('Tarragona', 'ES', 41.12, 1.25), ('León', 'ES', 42.60, -5.57),
    ('Cádiz', 'ES', 36.53, -6.29), ('Jaén', 'ES', 37.77, -3.79), ('Girona', 'ES', 41.98, 2.82),
    ('Toledo', 'ES', 39.86, -4.03), ('Cáceres', 'ES', 39.48, -6.37), ('Ciudad Real', 'ES', 38.99, -3.93)
ON CONFLICT (nombre, pais) DO NOTHING;

-- Ciudades y perfil inventados, repartidos por el código de la profe (sin azar: siempre sale lo mismo).
-- Las primeras de cada lista salen más, para que el mapa tenga ciudades grandes y pequeñas.
WITH base AS (
    SELECT p.id, p.estado, substr(p.codigo, 2)::int AS n
    FROM profe p WHERE p.codigo ~ '^F[0-9]{3}$'
),
reparto AS (
    SELECT b.id, b.estado, b.n,
           (ARRAY['Valencia','Madrid','Valencia','Sevilla','Alicante','Barcelona','Madrid','Murcia','Granada','Málaga',
                  'Zaragoza','Castellón','Bilbao','Valencia','Vigo','Salamanca','Córdoba','Oviedo','Madrid','Palma',
                  'Albacete','Sevilla','Burgos'])[1 + (b.n * 7) % 23] AS origen,
           (ARRAY['Dublín','Dublín','Cork','Dublín','Galway','Dublín','Limerick','Cork','Bray','Waterford',
                  'Dublín','Naas','Drogheda','Galway','Kilkenny','Dublín','Navan','Athlone','Cork','Sligo',
                  'Dublín','Dundalk','Limerick'])[1 + (b.n * 11) % 23] AS destino
    FROM base b
)
UPDATE profe_datos_personales d
SET ciudad_origen_id  = coalesce(d.ciudad_origen_id, o.id),
    ciudad_destino_id = coalesce(d.ciudad_destino_id, t.id),
    -- Está en destino si su estado es "llegada" o si ya tiene hecho el paso de llegada al país.
    en_destino = d.en_destino OR r.estado = 'llegada' OR EXISTS (
        SELECT 1 FROM progreso_paso g JOIN paso s ON s.id = g.paso_id
        WHERE g.profe_id = r.id AND g.estado = 'hecho' AND s.hito_codigo = 'llega_a_irlanda'),
    -- Lo que ya hubiera en el formulario manda sobre lo inventado aquí.
    formulario_inicial = jsonb_build_object(
        'ingles_acreditado', (ARRAY['si','examen','no','si'])[1 + r.n % 4],
        'canal_preferido',   (ARRAY['whatsapp','whatsapp','email','llamada'])[1 + r.n % 4],
        'alojamiento',       (ARRAY['buscando','ayuda','resuelto'])[1 + r.n % 3],
        'viaja_con',         to_jsonb(ARRAY[(ARRAY['sola','pareja','sola','amistad','familia'])[1 + r.n % 5]]),
        'papeles', jsonb_build_object(
            'titulo', 'tiene',
            'notas', (ARRAY['tiene','en_tramite'])[1 + r.n % 2],
            'certificado_ingles', (ARRAY['tiene','en_tramite','falta','tiene'])[1 + r.n % 4],
            'cv', (ARRAY['falta','en_tramite','tiene'])[1 + r.n % 3])
    ) || d.formulario_inicial
FROM reparto r
LEFT JOIN ciudad o ON o.nombre = r.origen AND o.pais = 'ES'
LEFT JOIN ciudad t ON t.nombre = r.destino AND t.pais = 'IE'
WHERE d.profe_id = r.id;

-- Unas pocas dudas sin responder, para que la bandeja "Necesitan atención" tenga de todo.
-- El evento va después del último contacto del equipo y solo se añade si esa profe no tiene ya una abierta.
INSERT INTO evento (profe_id, tipo, payload, ts)
SELECT p.id, 'ayuda', jsonb_build_object('paso_id', g.paso_id, 'motivo', 'duda_paso'), x.ts
FROM profe p
JOIN progreso_paso g ON g.profe_id = p.id AND g.estado = 'en_curso'
CROSS JOIN LATERAL (SELECT max(i.ts) AS ts FROM interaccion i
                    WHERE i.profe_id = p.id AND i.canal <> 'recordatorio') u
CROSS JOIN LATERAL (SELECT greatest(p.ultimo_acceso, u.ts + interval '1 hour', g.inicio) AS ts) x
WHERE p.codigo ~ '^F[0-9]{3}$' AND substr(p.codigo, 2)::int % 17 = 0 AND p.estado = 'activa' AND x.ts <= now()
  AND NOT EXISTS (SELECT 1 FROM evento e WHERE e.profe_id = p.id AND e.tipo = 'ayuda' AND e.ts >= x.ts);

COMMIT;
