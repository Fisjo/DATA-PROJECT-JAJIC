import { SEMAFORO } from './semaforo'
import type { EstadoSemaforo } from '../api/tipos'

export function ChipSemaforo({ estado, className = '' }: { estado: EstadoSemaforo; className?: string }) {
  return (
    <span className={`rounded-xl px-2.5 py-1 text-xs font-bold ${SEMAFORO[estado].clase} ${className}`}>
      {SEMAFORO[estado].texto}
    </span>
  )
}
