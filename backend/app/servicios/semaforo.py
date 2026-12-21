"""Semáforo del progreso de una profe (README §2). Función pura: sin BBDD ni reloj.

- Parado: ≥ 14 días sin actividad, o días en el paso actual > p90 del paso.
- Más lento: días en el paso actual > p75 del paso (decisión del equipo, 21 dic; antes p50).
- Normal: el resto.

El p50/p75/p90 sale de los `progreso_paso` cerrados de la BBDD (nunca de data/). Si no hay histórico
suficiente (menos de `muestra_minima` pasos cerrados), se usa `paso.dias_esperados`:
p50 = dias_esperados, p75 = 1,5 × dias_esperados y p90 = 2 × dias_esperados (supuesto apuntado en
docs/decisiones.md; el p75 sin histórico está pendiente de confirmar con la empresa y el tutor).
El p50 se sigue devolviendo porque el panel lo enseña como mediana real.
"""

from dataclasses import dataclass
from enum import StrEnum


class EstadoSemaforo(StrEnum):
    NORMAL = "normal"
    MAS_LENTO = "mas_lento"
    PARADO = "parado"


@dataclass(frozen=True)
class Referencia:
    """Duración habitual de un paso, en días."""

    p50: float
    p75: float
    p90: float
    fuente: str  # "historico" | "dias_esperados"


@dataclass(frozen=True)
class Historico:
    p50: float | None
    p75: float | None
    p90: float | None
    muestra: int


def referencia_paso(
    historico: Historico | None, dias_esperados: int | None, muestra_minima: int = 10
) -> Referencia | None:
    """Elige el p50/p75/p90 del paso: histórico si hay muestra suficiente; si no, `dias_esperados`."""
    if historico and historico.muestra >= muestra_minima and historico.p50 is not None:
        p75 = max(historico.p75 if historico.p75 is not None else historico.p50, historico.p50)
        p90 = max(historico.p90 if historico.p90 is not None else p75, p75)
        return Referencia(p50=historico.p50, p75=p75, p90=p90, fuente="historico")
    if dias_esperados is not None:
        return Referencia(
            p50=float(dias_esperados), p75=1.5 * dias_esperados, p90=2.0 * dias_esperados, fuente="dias_esperados"
        )
    return None


def calcular_semaforo(
    dias_en_paso: int,
    dias_sin_actividad: int,
    referencia: Referencia | None,
    dias_inactividad: int = 14,
) -> EstadoSemaforo:
    if dias_sin_actividad >= dias_inactividad:
        return EstadoSemaforo.PARADO
    if referencia is None:
        return EstadoSemaforo.NORMAL
    if dias_en_paso > referencia.p90:
        return EstadoSemaforo.PARADO
    if dias_en_paso > referencia.p75:
        return EstadoSemaforo.MAS_LENTO
    return EstadoSemaforo.NORMAL
