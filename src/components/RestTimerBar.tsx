import {Pause, Play, Timer, X} from 'lucide-react';
import {formatearSegundos} from '../utils/feedback';

interface RestTimerBarProps {
  segundosRestantes: number;
  segundosTotales: number;
  pausado: boolean;
  etiquetaEjercicio: string;
  onAjustar: (delta: number) => void;
  onTogglePausa: () => void;
  onOmitir: () => void;
}

export function RestTimerBar({
  segundosRestantes,
  segundosTotales,
  pausado,
  etiquetaEjercicio,
  onAjustar,
  onTogglePausa,
  onOmitir,
}: RestTimerBarProps) {
  const progreso =
    segundosTotales > 0
      ? Math.max(0, Math.min(100, ((segundosTotales - segundosRestantes) / segundosTotales) * 100))
      : 100;

  return (
    <div className="overflow-hidden rounded-2xl border border-amber-500/40 bg-[#13151B] shadow-xl">
      <div className="h-1 w-full bg-[#1B1E27]">
        <div
          className="h-full bg-amber-500 transition-all duration-300"
          style={{width: `${progreso}%`}}
        />
      </div>

      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Timer className="h-5 w-5 shrink-0 text-amber-400" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-xl font-bold tabular-nums text-[#F4F5F7]">
                {formatearSegundos(segundosRestantes)}
              </span>
              <span className="text-xs text-[#9CA3AF]">
                {pausado ? 'Pausado' : 'Descanso'}
              </span>
            </div>
            <p className="truncate text-xs text-[#9CA3AF]">{etiquetaEjercicio}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onAjustar(-15)}
            className="flex min-h-[40px] min-w-[42px] items-center justify-center rounded-lg border border-[#262A36] bg-[#1B1E27] font-mono text-xs font-semibold tabular-nums text-[#D1D5DB] hover:text-[#F4F5F7]"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => onAjustar(30)}
            className="flex min-h-[40px] min-w-[42px] items-center justify-center rounded-lg border border-[#262A36] bg-[#1B1E27] font-mono text-xs font-semibold tabular-nums text-amber-400 hover:bg-[#232734]"
          >
            +30s
          </button>
          <button
            type="button"
            onClick={onTogglePausa}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#262A36] bg-[#1B1E27] text-[#F4F5F7]"
            aria-label={pausado ? 'Reanudar temporizador' : 'Pausar temporizador'}
          >
            {pausado ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOmitir}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]"
            aria-label="Omitir descanso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
