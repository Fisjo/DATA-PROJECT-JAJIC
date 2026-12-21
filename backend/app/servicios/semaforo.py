"""Semáforo del progreso de una profe (README §2). Función pura: sin BBDD ni reloj.

- Parado: ≥ 14 días sin actividad, o días en el paso actual > p90 del paso.
- Más lento: días en el paso actual > p50 (mediana) del paso.
- Normal: el resto.

El p50/p90 sale de los `progreso_paso` cerrados de la BBDD (nunca de data/). Si no hay histórico
suficiente (menos de `muestra_minima` pasos cerrados), se usa `paso.dias_esperados`:
p50 = dias_esperados y p90 = 2 × dias_esperados (supuesto apuntado en docs/decisiones.md).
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
    p90: float
    fuente: str  # "historico" | "dias_esperados"


@dataclass(frozen=True)
class Historico:
    p50: float | None
    p90: float | None
    muestra: int


def referencia_paso(
    historico: Historico | None, dias_esperados: int | None, muestra_minima: int = 10
) -> Referencia | None:
    """Elige el p50/p90 del paso: histórico si hay muestra suficiente; si no, `dias_esperados`."""
    if historico and historico.muestra >= muestra_minima and historico.p50 is not None:
        p90 = historico.p90 if historico.p90 is not None else historico.p50
        return Referencia(p50=historico.p50, p90=max(p90, historico.p50), fuente="historico")
    if dias_esperados is not None:
        return Referencia(p50=float(dias_esperados), p90=2.0 * dias_esperados, fuente="dias_esperados")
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
    if dias_en_paso > referencia.p50:
        return EstadoSemaforo.MAS_LENTO
    return EstadoSemaforo.NORMAL
