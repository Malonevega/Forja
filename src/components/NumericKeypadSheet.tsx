import {Check, Delete, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {TipoSerie} from '../domain/types';

export interface KeypadInitialData {
  serieId: string;
  ejercicioNombre: string;
  numeroSerie: number;
  pesoKg: number;
  repeticiones: number;
  rirReal: number | null;
  tipo: TipoSerie;
  incrementoKg: number;
  campoInicial: 'peso' | 'reps';
  repsMin: number;
  repsMax: number;
  rirObjetivo: number;
}

interface NumericKeypadSheetProps {
  data: KeypadInitialData | null;
  onClose: () => void;
  onSave: (payload: {
    serieId: string;
    pesoKg: number;
    repeticiones: number;
    rirReal: number | null;
    tipo: TipoSerie;
    marcarCompletada: boolean;
  }) => void;
}

const RIR_OPCIONES = [0, 1, 2, 3, 4];

export function NumericKeypadSheet({data, onClose, onSave}: NumericKeypadSheetProps) {
  const [campoActivo, setCampoActivo] = useState<'peso' | 'reps'>('peso');
  const [pesoTexto, setPesoTexto] = useState('0');
  const [repsTexto, setRepsTexto] = useState('8');
  const [rirReal, setRirReal] = useState<number | null>(2);
  const [tipo, setTipo] = useState<TipoSerie>('efectiva');
  const [reemplazarAlEscribir, setReemplazarAlEscribir] = useState(true);

  useEffect(() => {
    if (!data) return;
    setCampoActivo(data.campoInicial);
    setPesoTexto(data.pesoKg > 0 ? String(data.pesoKg) : '');
    setRepsTexto(data.repeticiones > 0 ? String(data.repeticiones) : '');
    setRirReal(data.rirReal ?? data.rirObjetivo);
    setTipo(data.tipo);
    setReemplazarAlEscribir(true);
  }, [data]);

  if (!data) return null;

  const valorActual = campoActivo === 'peso' ? pesoTexto : repsTexto;
  const setValorActual = (v: string) => {
    if (campoActivo === 'peso') setPesoTexto(v);
    else setRepsTexto(v);
  };

  const presionarTecla = (tecla: string) => {
    if (tecla === 'DEL') {
      setReemplazarAlEscribir(false);
      setValorActual(valorActual.slice(0, -1));
      return;
    }

    if (tecla === '.') {
      if (campoActivo === 'reps') return;
      if (reemplazarAlEscribir) {
        setValorActual('0.');
        setReemplazarAlEscribir(false);
        return;
      }
      if (!valorActual.includes('.')) {
        setValorActual(valorActual === '' ? '0.' : `${valorActual}.`);
      }
      return;
    }

    const base = reemplazarAlEscribir ? '' : valorActual;
    setReemplazarAlEscribir(false);

    if (campoActivo === 'peso') {
      const siguiente = `${base}${tecla}`;
      if (siguiente.length <= 6) setValorActual(siguiente);
    } else {
      const siguiente = `${base}${tecla}`;
      if (siguiente.length <= 3) setValorActual(siguiente);
    }
  };

  const ajustarDelta = (delta: number) => {
    setReemplazarAlEscribir(false);
    if (campoActivo === 'peso') {
      const num = parseFloat(pesoTexto) || 0;
      const nuevo = Math.max(0, Number((num + delta).toFixed(2)));
      setPesoTexto(String(nuevo));
    } else {
      const num = parseInt(repsTexto, 10) || 0;
      const nuevo = Math.max(0, num + delta);
      setRepsTexto(String(nuevo));
    }
  };

  const confirmar = (marcarCompletada: boolean) => {
    const pesoNum = Math.max(0, parseFloat(pesoTexto) || 0);
    const repsNum = Math.max(0, parseInt(repsTexto, 10) || 0);
    onSave({
      serieId: data.serieId,
      pesoKg: pesoNum,
      repeticiones: repsNum,
      rirReal: tipo === 'calentamiento' ? null : rirReal,
      tipo,
      marcarCompletada,
    });
  };

  const paso = campoActivo === 'peso' ? data.incrementoKg : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border-t border-[#262A36] bg-[#13151B] px-4 pt-3 pb-safe sm:rounded-2xl sm:border sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#323746] sm:hidden" />

        {/* Cabecera */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#F4F5F7]">{data.ejercicioNombre}</p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Serie {data.numeroSerie} · Meta {data.repsMin}–{data.repsMax} reps · RIR {data.rirObjetivo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]"
            aria-label="Cerrar teclado"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selectores Peso / Reps */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCampoActivo('peso');
              setReemplazarAlEscribir(true);
            }}
            className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
              campoActivo === 'peso'
                ? 'border-amber-500 bg-[#1B1E27]'
                : 'border-[#262A36] bg-[#0A0B0E]'
            }`}
          >
            <span className="text-xs text-[#9CA3AF]">Peso (kg)</span>
            <span className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#F4F5F7]">
              {pesoTexto || '0'}
              <span className="ml-1 text-xs font-normal text-[#9CA3AF]">kg</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCampoActivo('reps');
              setReemplazarAlEscribir(true);
            }}
            className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
              campoActivo === 'reps'
                ? 'border-amber-500 bg-[#1B1E27]'
                : 'border-[#262A36] bg-[#0A0B0E]'
            }`}
          >
            <span className="text-xs text-[#9CA3AF]">Repeticiones</span>
            <span className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#F4F5F7]">
              {repsTexto || '0'}
              <span className="ml-1 text-xs font-normal text-[#9CA3AF]">reps</span>
            </span>
          </button>
        </div>

        {/* Tipo de serie + RIR táctil */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-[#262A36] bg-[#0A0B0E] p-0.5">
            <button
              type="button"
              onClick={() => setTipo('efectiva')}
              className={`min-h-[36px] rounded-md px-2.5 text-xs font-semibold transition-colors ${
                tipo === 'efectiva' ? 'bg-[#1B1E27] text-amber-400' : 'text-[#9CA3AF]'
              }`}
            >
              Efectiva
            </button>
            <button
              type="button"
              onClick={() => setTipo('calentamiento')}
              className={`min-h-[36px] rounded-md px-2.5 text-xs font-semibold transition-colors ${
                tipo === 'calentamiento' ? 'bg-[#1B1E27] text-[#F4F5F7]' : 'text-[#9CA3AF]'
              }`}
            >
              Calent.
            </button>
          </div>

          {tipo === 'efectiva' && (
            <div className="flex items-center gap-1">
              <span className="mr-1 text-xs text-[#9CA3AF]">RIR</span>
              {RIR_OPCIONES.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRirReal(val)}
                  className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors ${
                    rirReal === val
                      ? 'border-amber-500 bg-amber-500 text-[#0A0B0E]'
                      : 'border-[#262A36] bg-[#0A0B0E] text-[#D1D5DB] hover:border-[#3B4152]'
                  }`}
                >
                  {val === 4 ? '4+' : val}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Incrementos rápidos según equipo */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => ajustarDelta(-paso)}
            className="min-h-[44px] rounded-xl border border-[#262A36] bg-[#1B1E27] font-mono text-sm font-semibold tabular-nums text-[#F4F5F7] active:scale-[0.98]"
          >
            − {paso} {campoActivo === 'peso' ? 'kg' : 'rep'}
          </button>
          <button
            type="button"
            onClick={() => ajustarDelta(paso)}
            className="min-h-[44px] rounded-xl border border-[#262A36] bg-[#1B1E27] font-mono text-sm font-semibold tabular-nums text-amber-400 active:scale-[0.98]"
          >
            + {paso} {campoActivo === 'peso' ? 'kg' : 'rep'}
          </button>
        </div>

        {/* Teclado numérico grande */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'DEL'].map((tecla) => (
            <button
              key={tecla}
              type="button"
              disabled={tecla === '.' && campoActivo === 'reps'}
              onClick={() => presionarTecla(tecla)}
              className={`flex min-h-[50px] items-center justify-center rounded-xl border border-[#262A36] bg-[#0A0B0E] font-mono text-lg font-semibold tabular-nums text-[#F4F5F7] transition-colors active:bg-[#1B1E27] disabled:opacity-25`}
            >
              {tecla === 'DEL' ? <Delete className="h-5 w-5 text-[#9CA3AF]" /> : tecla}
            </button>
          ))}
        </div>

        {/* Acciones finales */}
        <div className="mt-3 mb-2 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => confirmar(false)}
            className="min-h-[48px] rounded-xl border border-[#262A36] bg-[#1B1E27] px-3 text-sm font-semibold text-[#D1D5DB] transition-colors hover:text-[#F4F5F7]"
          >
            Guardar
          </button>
          <button
            type="button"
            onClick={() => confirmar(true)}
            className="col-span-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98]"
          >
            <Check className="h-4 w-4 stroke-[2.75]" />
            Registrar serie
          </button>
        </div>
      </div>
    </div>
  );
}
