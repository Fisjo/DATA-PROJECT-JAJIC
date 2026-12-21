from app.servicios.semaforo import EstadoSemaforo, Historico, calcular_semaforo, referencia_paso

HIST = Historico(p50=10, p75=15, p90=25, muestra=40)


def test_normal_hasta_el_p75():
    ref = referencia_paso(HIST, dias_esperados=99)
    assert ref is not None and ref.fuente == "historico"
    assert calcular_semaforo(dias_en_paso=8, dias_sin_actividad=2, referencia=ref) == EstadoSemaforo.NORMAL
    # Por encima de la mediana pero sin pasar del p75 sigue siendo normal (decisión del 21 dic).
    assert calcular_semaforo(dias_en_paso=15, dias_sin_actividad=0, referencia=ref) == EstadoSemaforo.NORMAL


def test_mas_lento_por_encima_del_p75():
    ref = referencia_paso(HIST, dias_esperados=None)
    assert calcular_semaforo(dias_en_paso=16, dias_sin_actividad=0, referencia=ref) == EstadoSemaforo.MAS_LENTO
    assert calcular_semaforo(dias_en_paso=25, dias_sin_actividad=0, referencia=ref) == EstadoSemaforo.MAS_LENTO


def test_parado_por_encima_del_p90():
    ref = referencia_paso(HIST, dias_esperados=None)
    assert calcular_semaforo(dias_en_paso=26, dias_sin_actividad=0, referencia=ref) == EstadoSemaforo.PARADO


def test_parado_por_14_dias_sin_actividad():
    ref = referencia_paso(HIST, dias_esperados=None)
    assert calcular_semaforo(dias_en_paso=1, dias_sin_actividad=14, referencia=ref) == EstadoSemaforo.PARADO
    assert calcular_semaforo(dias_en_paso=1, dias_sin_actividad=13, referencia=ref) == EstadoSemaforo.NORMAL


def test_sin_historico_usa_dias_esperados():
    ref = referencia_paso(None, dias_esperados=10)
    assert ref is not None and ref.fuente == "dias_esperados"
    assert (ref.p50, ref.p75, ref.p90) == (10, 15, 20)  # supuesto: p75 = 1,5 × y p90 = 2 × dias_esperados
    assert calcular_semaforo(15, 0, ref) == EstadoSemaforo.NORMAL
    assert calcular_semaforo(16, 0, ref) == EstadoSemaforo.MAS_LENTO
    assert calcular_semaforo(21, 0, ref) == EstadoSemaforo.PARADO


def test_historico_con_poca_muestra_se_ignora():
    ref = referencia_paso(Historico(p50=2, p75=2.5, p90=3, muestra=4), dias_esperados=30, muestra_minima=10)
    assert ref is not None and ref.fuente == "dias_esperados" and ref.p50 == 30


def test_sin_referencia_solo_cuenta_la_inactividad():
    assert referencia_paso(None, None) is None
    assert calcular_semaforo(500, 0, None) == EstadoSemaforo.NORMAL
    assert calcular_semaforo(500, 20, None) == EstadoSemaforo.PARADO


def test_historico_sin_p75_ni_p90_no_rompe_el_orden():
    ref = referencia_paso(Historico(p50=10, p75=None, p90=None, muestra=40), dias_esperados=None)
    assert ref is not None and ref.p50 <= ref.p75 <= ref.p90
