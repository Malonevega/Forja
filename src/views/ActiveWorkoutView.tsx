import {useLiveQuery} from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  FileText,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {type KeypadInitialData, NumericKeypadSheet} from '../components/NumericKeypadSheet';
import {RestTimerBar} from '../components/RestTimerBar';
import {db, generarId, iniciarSesionDesdePlantilla} from '../data/db';
import {
  buscarSustitutosSeguros,
  calcular1RMEpley,
  obtenerIncrementoEquipo,
} from '../domain/progressionEngine';
import type {
  Ejercicio,
  EjercicioSesion,
  PerfilUsuario,
  PlantillaRutina,
  SerieRegistrada,
  SesionEntrenamiento,
  TipoSerie,
} from '../domain/types';
import {formatearSegundos, notificarFinDescanso} from '../utils/feedback';

interface ActiveWorkoutViewProps {
  perfil: PerfilUsuario;
  sesionEnCurso?: SesionEntrenamiento;
  onVolverAHoy: () => void;
}

interface ResumenFinal {
  nombreSesion: string;
  duracionSegundos: number;
  seriesEfectivas: number;
  tonelajeKg: number;
  mejor1RM: {ejercicio: string; valorKg: number} | null;
}

export function ActiveWorkoutView({
  perfil,
  sesionEnCurso,
  onVolverAHoy,
}: ActiveWorkoutViewProps) {
  const ejercicios = useLiveQuery(() => db.ejercicios.toArray(), []) ?? [];
  const plantillas = useLiveQuery(() => db.plantillas.orderBy('diaSemana').toArray(), []) ?? [];
  const seriesSesion =
    useLiveQuery(
      () =>
        sesionEnCurso
          ? db.series.where('sesionId').equals(sesionEnCurso.id).toArray()
          : Promise.resolve([] as SerieRegistrada[]),
      [sesionEnCurso?.id],
    ) ?? [];

  const ejerciciosMap = useMemo(() => {
    const map: Record<string, Ejercicio> = {};
    for (const e of ejercicios) map[e.id] = e;
    return map;
  }, [ejercicios]);

  // Reloj de sesión activo
  const [segundosTranscurridos, setSegundosTranscurridos] = useState(0);
  useEffect(() => {
    if (!sesionEnCurso) {
      setSegundosTranscurridos(0);
      return;
    }
    const calcular = () => {
      const inicioMs = new Date(sesionEnCurso.iniciadaEn).getTime();
      setSegundosTranscurridos(Math.max(0, Math.floor((Date.now() - inicioMs) / 1000)));
    };
    calcular();
    const id = window.setInterval(calcular, 1000);
    return () => window.clearInterval(id);
  }, [sesionEnCurso]);

  // Estado del temporizador de descanso
  const [descansoActivo, setDescansoActivo] = useState<{
    restantes: number;
    totales: number;
    pausado: boolean;
    etiqueta: string;
  } | null>(null);
  const notificadoRef = useRef(false);

  useEffect(() => {
    if (!descansoActivo || descansoActivo.pausado) return;
    if (descansoActivo.restantes <= 0) {
      if (!notificadoRef.current) {
        notificadoRef.current = true;
        notificarFinDescanso({
          sonido: perfil.sonidoTemporizador,
          vibracion: perfil.vibracionTemporizador,
        });
      }
      return;
    }
    const timer = window.setInterval(() => {
      setDescansoActivo((prev) => {
        if (!prev || prev.pausado) return prev;
        if (prev.restantes <= 1) {
          return {...prev, restantes: 0};
        }
        return {...prev, restantes: prev.restantes - 1};
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [descansoActivo, perfil.sonidoTemporizador, perfil.vibracionTemporizador]);

  const iniciarDescanso = (segundos: number, etiqueta: string) => {
    notificadoRef.current = false;
    setDescansoActivo({
      restantes: segundos,
      totales: segundos,
      pausado: false,
      etiqueta,
    });
  };

  // Modales y hojas táctiles
  const [keypadData, setKeypadData] = useState<KeypadInitialData | null>(null);
  const [notaAbiertaId, setNotaAbiertaId] = useState<string | null>(null);
  const [sustituirEjSes, setSustituirEjSes] = useState<EjercicioSesion | null>(null);
  const [marcarMolestia, setMarcarMolestia] = useState(false);
  const [notaMolestia, setNotaMolestia] = useState('');
  const [modalAgregarEj, setModalAgregarEj] = useState(false);
  const [busquedaEj, setBusquedaEj] = useState('');
  const [confirmarAccion, setConfirmarAccion] = useState<'finalizar' | 'cancelar' | null>(null);
  const [resumenFinal, setResumenFinal] = useState<ResumenFinal | null>(null);
  const [iniciandoPlantilla, setIniciandoPlantilla] = useState(false);

  // Abrir teclado táctil en < 1 toque
  const abrirKeypad = (
    ejSes: EjercicioSesion,
    serie: SerieRegistrada,
    campoInicial: 'peso' | 'reps',
  ) => {
    const ej = ejerciciosMap[ejSes.ejercicioId];
    const incrementoKg = ej ? obtenerIncrementoEquipo(ej.equipo, perfil) : 2.5;
    setKeypadData({
      serieId: serie.id,
      ejercicioNombre: ej?.nombre ?? 'Ejercicio',
      numeroSerie: serie.numeroSerie,
      pesoKg: serie.pesoKg,
      repeticiones: serie.repeticiones,
      rirReal: serie.rirReal,
      tipo: serie.tipo,
      incrementoKg,
      campoInicial,
      repsMin: ejSes.repsMin,
      repsMax: ejSes.repsMax,
      rirObjetivo: ejSes.rirObjetivo,
    });
  };

  const handleGuardarDesdeKeypad = async (payload: {
    serieId: string;
    pesoKg: number;
    repeticiones: number;
    rirReal: number | null;
    tipo: TipoSerie;
    marcarCompletada: boolean;
  }) => {
    const serieActual = seriesSesion.find((s) => s.id === payload.serieId);
    if (!serieActual || !sesionEnCurso) {
      setKeypadData(null);
      return;
    }

    const completada = payload.marcarCompletada ? true : serieActual.completada;
    await db.series.update(payload.serieId, {
      pesoKg: payload.pesoKg,
      repeticiones: payload.repeticiones,
      rirReal: payload.rirReal,
      tipo: payload.tipo,
      completada,
      completadaEn: completada ? new Date().toISOString() : undefined,
    });

    // Propagar el peso a las series posteriores pendientes del mismo ejercicio para acelerar el registro
    const siguientesPendientes = seriesSesion.filter(
      (s) =>
        s.ejercicioSesionId === serieActual.ejercicioSesionId &&
        s.numeroSerie > serieActual.numeroSerie &&
        !s.completada &&
        s.tipo === 'efectiva' &&
        s.pesoKg === 0,
    );
    if (siguientesPendientes.length > 0 && payload.pesoKg > 0 && payload.tipo === 'efectiva') {
      await Promise.all(
        siguientesPendientes.map((s) => db.series.update(s.id, {pesoKg: payload.pesoKg})),
      );
    }

    if (payload.marcarCompletada && payload.tipo === 'efectiva') {
      const ejSes = sesionEnCurso.ejercicios.find((e) => e.id === serieActual.ejercicioSesionId);
      const ej = ejSes ? ejerciciosMap[ejSes.ejercicioId] : undefined;
      iniciarDescanso(ejSes?.descansoSegundos ?? 120, ej?.nombre ?? 'Siguiente serie');
    }

    setKeypadData(null);
  };

  const handleToggleCompletarSerie = async (ejSes: EjercicioSesion, serie: SerieRegistrada) => {
    const nuevoEstado = !serie.completada;
    const rirAsignado =
      nuevoEstado && serie.tipo === 'efectiva' && serie.rirReal === null
        ? ejSes.rirObjetivo
        : serie.rirReal;

    await db.series.update(serie.id, {
      completada: nuevoEstado,
      rirReal: rirAsignado,
      completadaEn: nuevoEstado ? new Date().toISOString() : undefined,
    });

    if (nuevoEstado && serie.tipo === 'efectiva') {
      const ej = ejerciciosMap[ejSes.ejercicioId];
      iniciarDescanso(ejSes.descansoSegundos, ej?.nombre ?? 'Siguiente serie');
    }
  };

  const handleToggleTipoSerie = async (serie: SerieRegistrada) => {
    const nuevoTipo: TipoSerie = serie.tipo === 'efectiva' ? 'calentamiento' : 'efectiva';
    await db.series.update(serie.id, {
      tipo: nuevoTipo,
      rirReal: nuevoTipo === 'calentamiento' ? null : serie.rirReal,
    });
  };

  const handleAgregarSerie = async (ejSes: EjercicioSesion, tipo: TipoSerie) => {
    if (!sesionEnCurso) return;
    const existentes = seriesSesion
      .filter((s) => s.ejercicioSesionId === ejSes.id)
      .sort((a, b) => a.numeroSerie - b.numeroSerie);

    const ultima = existentes[existentes.length - 1];
    const numeroSerie = existentes.length + 1;

    await db.series.put({
      id: generarId('ser'),
      sesionId: sesionEnCurso.id,
      ejercicioSesionId: ejSes.id,
      ejercicioId: ejSes.ejercicioId,
      numeroSerie,
      tipo,
      pesoKg: tipo === 'calentamiento' && ultima ? Math.round(ultima.pesoKg * 0.5) : ultima?.pesoKg ?? 0,
      repeticiones: tipo === 'calentamiento' ? 8 : ultima?.repeticiones ?? ejSes.repsMin,
      rirReal: null,
      completada: false,
    });
  };

  const handleEliminarSerie = async (serieId: string) => {
    await db.series.delete(serieId);
  };

  const handleActualizarNotaEjercicio = async (ejSesId: string, texto: string) => {
    if (!sesionEnCurso) return;
    const actualizados = sesionEnCurso.ejercicios.map((e) =>
      e.id === ejSesId ? {...e, notasSesion: texto} : e,
    );
    await db.sesiones.update(sesionEnCurso.id, {ejercicios: actualizados});
  };

  const handleConfirmarSustitucion = async (nuevoEjercicio: Ejercicio) => {
    if (!sesionEnCurso || !sustituirEjSes) return;

    await db.transaction('rw', db.ejercicios, db.sesiones, db.series, async () => {
      if (marcarMolestia) {
        await db.ejercicios.update(sustituirEjSes.ejercicioId, {
          evitarPorMolestia: true,
          notaMolestia:
            notaMolestia.trim() || `Molestia reportada el ${sesionEnCurso.fechaISO}`,
        });
      }

      const actualizados = sesionEnCurso.ejercicios.map((e) =>
        e.id === sustituirEjSes.id
          ? {
              ...e,
              ejercicioId: nuevoEjercicio.id,
              sustituidoDesdeId: sustituirEjSes.ejercicioId,
            }
          : e,
      );
      await db.sesiones.update(sesionEnCurso.id, {ejercicios: actualizados});

      const seriesDelBloque = seriesSesion.filter(
        (s) => s.ejercicioSesionId === sustituirEjSes.id && !s.completada,
      );
      await Promise.all(
        seriesDelBloque.map((s) =>
          db.series.update(s.id, {ejercicioId: nuevoEjercicio.id, pesoKg: 0}),
        ),
      );
    });

    setSustituirEjSes(null);
    setMarcarMolestia(false);
    setNotaMolestia('');
  };

  const handleAgregarEjercicioExtra = async (ejercicio: Ejercicio) => {
    if (!sesionEnCurso) return;
    const ejSesId = generarId('ejs');
    const nuevoBloque: EjercicioSesion = {
      id: ejSesId,
      ejercicioId: ejercicio.id,
      orden: sesionEnCurso.ejercicios.length + 1,
      seriesObjetivo: 3,
      repsMin: 8,
      repsMax: 12,
      rirObjetivo: 2,
      descansoSegundos: 90,
      notasSesion: '',
    };

    await db.transaction('rw', db.sesiones, db.series, async () => {
      await db.sesiones.update(sesionEnCurso.id, {
        ejercicios: [...sesionEnCurso.ejercicios, nuevoBloque],
      });
      await db.series.bulkPut(
        [1, 2, 3].map((num) => ({
          id: generarId(`ser${num}`),
          sesionId: sesionEnCurso.id,
          ejercicioSesionId: ejSesId,
          ejercicioId: ejercicio.id,
          numeroSerie: num,
          tipo: 'efectiva' as const,
          pesoKg: 0,
          repeticiones: 10,
          rirReal: null,
          completada: false,
        })),
      );
    });
    setModalAgregarEj(false);
    setBusquedaEj('');
  };

  const handleFinalizarSesion = async () => {
    if (!sesionEnCurso) return;
    const efectivasCompletadas = seriesSesion.filter(
      (s) => s.tipo === 'efectiva' && s.completada,
    );

    const tonelajeKg = efectivasCompletadas.reduce(
      (acc, s) => acc + s.pesoKg * s.repeticiones,
      0,
    );

    let mejor1RM: {ejercicio: string; valorKg: number} | null = null;
    for (const s of efectivasCompletadas) {
      const est = calcular1RMEpley(s.pesoKg, s.repeticiones);
      if (!mejor1RM || est > mejor1RM.valorKg) {
        mejor1RM = {
          ejercicio: ejerciciosMap[s.ejercicioId]?.nombre ?? 'Ejercicio',
          valorKg: est,
        };
      }
    }

    await db.sesiones.update(sesionEnCurso.id, {
      estado: 'completada',
      finalizadaEn: new Date().toISOString(),
      duracionSegundos: segundosTranscurridos,
    });

    setDescansoActivo(null);
    setConfirmarAccion(null);
    setResumenFinal({
      nombreSesion: sesionEnCurso.nombreSesion,
      duracionSegundos: segundosTranscurridos,
      seriesEfectivas: efectivasCompletadas.length,
      tonelajeKg: Math.round(tonelajeKg),
      mejor1RM,
    });
  };

  const handleCancelarSesion = async () => {
    if (!sesionEnCurso) return;
    await db.transaction('rw', db.sesiones, db.series, async () => {
      await db.series.where('sesionId').equals(sesionEnCurso.id).delete();
      await db.sesiones.delete(sesionEnCurso.id);
    });
    setDescansoActivo(null);
    setConfirmarAccion(null);
    onVolverAHoy();
  };

  const handleIniciarDesdeSelector = async (plantilla: PlantillaRutina) => {
    setIniciandoPlantilla(true);
    try {
      await iniciarSesionDesdePlantilla(plantilla, perfil);
    } finally {
      setIniciandoPlantilla(false);
    }
  };

  // Pantalla de resumen post-entrenamiento
  if (resumenFinal) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#262A36] bg-[#13151B] p-6">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-7 w-7 text-amber-400" />
          <div>
            <p className="text-xs font-semibold text-amber-400">SESIÓN GUARDADA EN EL DISPOSITIVO</p>
            <h1 className="font-display text-3xl font-bold text-[#F4F5F7]">
              {resumenFinal.nombreSesion} completada
            </h1>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#0A0B0E] p-3.5">
            <p className="text-xs text-[#9CA3AF]">Duración</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#F4F5F7]">
              {formatearSegundos(resumenFinal.duracionSegundos)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0A0B0E] p-3.5">
            <p className="text-xs text-[#9CA3AF]">Series efect.</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#F4F5F7]">
              {resumenFinal.seriesEfectivas}
            </p>
          </div>
          <div className="rounded-xl bg-[#0A0B0E] p-3.5">
            <p className="text-xs text-[#9CA3AF]">Tonelaje</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-400">
              {resumenFinal.tonelajeKg} <span className="text-xs font-normal text-[#9CA3AF]">kg</span>
            </p>
          </div>
        </div>

        {resumenFinal.mejor1RM && resumenFinal.mejor1RM.valorKg > 0 && (
          <div className="mt-4 rounded-xl border border-[#262A36] bg-[#0A0B0E] p-4">
            <p className="text-xs text-[#9CA3AF]">Mayor 1RM estimado (Epley)</p>
            <p className="mt-1 text-sm font-semibold text-[#F4F5F7]">
              {resumenFinal.mejor1RM.ejercicio} ·{' '}
              <span className="font-mono tabular-nums text-amber-400">
                {resumenFinal.mejor1RM.valorKg} kg
              </span>
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setResumenFinal(null);
            onVolverAHoy();
          }}
          className="mt-6 min-h-[48px] w-full rounded-xl bg-amber-500 text-sm font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400"
        >
          Volver a Hoy
        </button>
      </div>
    );
  }

  // Si no hay sesión activa, selector rápido de sesión
  if (!sesionEnCurso) {
    const diasEntreno = plantillas.filter((p) => !p.esDescanso);
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs text-[#9CA3AF]">ENTRENAMIENTO ACTIVO</p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#F4F5F7]">
            Elige una sesión para iniciar
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Las cargas y repeticiones se precargan automáticamente con tu historial y la progresión
            doble.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {diasEntreno.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-2xl border border-[#262A36] bg-[#13151B] p-4"
            >
              <div>
                <p className="text-xs text-[#9CA3AF]">
                  Día {tpl.diaSemana} · {tpl.ejercicios.length} ejercicios
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold text-[#F4F5F7]">
                  {tpl.nombre}
                </h2>
                <p className="mt-1 text-xs text-[#9CA3AF]">{tpl.enfoque}</p>
              </div>
              <button
                type="button"
                disabled={iniciandoPlantilla}
                onClick={() => handleIniciarDesdeSelector(tpl)}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Iniciar {tpl.nombre}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const totalSeriesEfectivas = seriesSesion.filter((s) => s.tipo === 'efectiva').length;
  const completadasEfectivas = seriesSesion.filter(
    (s) => s.tipo === 'efectiva' && s.completada,
  ).length;

  const sustitutosDisponibles = sustituirEjSes
    ? buscarSustitutosSeguros(
        ejerciciosMap[sustituirEjSes.ejercicioId],
        ejercicios,
        sesionEnCurso.ejercicios.map((e) => e.ejercicioId),
      )
    : [];

  const ejerciciosFiltradosAgregar = ejercicios.filter((e) => {
    const q = busquedaEj.trim().toLowerCase();
    if (!q) return !e.evitarPorMolestia;
    return (
      e.nombre.toLowerCase().includes(q) ||
      e.musculoPrincipal.toLowerCase().includes(q) ||
      e.equipo.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 pb-24">
      {/* Cabecera de sesión activa */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#262A36] bg-[#13151B] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5 text-xs text-[#9CA3AF]">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono font-semibold tabular-nums text-[#F4F5F7]">
              {formatearSegundos(segundosTranscurridos)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {completadasEfectivas}/{totalSeriesEfectivas} series efectivas
            </span>
          </div>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#F4F5F7]">
            {sesionEnCurso.nombreSesion}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmarAccion('cancelar')}
            className="min-h-[44px] rounded-xl border border-[#262A36] px-3.5 text-xs font-semibold text-[#9CA3AF] hover:border-red-500/40 hover:text-red-300"
          >
            Descartar
          </button>
          <button
            type="button"
            onClick={() => setConfirmarAccion('finalizar')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98]"
          >
            <Check className="h-4 w-4 stroke-[2.75]" />
            Finalizar
          </button>
        </div>
      </div>

      {/* Temporizador de descanso persistente */}
      {descansoActivo && (
        <div className="sticky top-14 z-30 lg:top-4">
          <RestTimerBar
            segundosRestantes={descansoActivo.restantes}
            segundosTotales={descansoActivo.totales}
            pausado={descansoActivo.pausado}
            etiquetaEjercicio={descansoActivo.etiqueta}
            onAjustar={(delta) =>
              setDescansoActivo((prev) => {
                if (!prev) return null;
                const nuevos = Math.max(0, prev.restantes + delta);
                notificadoRef.current = nuevos === 0;
                return {
                  ...prev,
                  restantes: nuevos,
                  totales: Math.max(prev.totales, nuevos),
                };
              })
            }
            onTogglePausa={() =>
              setDescansoActivo((prev) => (prev ? {...prev, pausado: !prev.pausado} : null))
            }
            onOmitir={() => setDescansoActivo(null)}
          />
        </div>
      )}

      {/* Tarjetas de ejercicios */}
      <div className="space-y-4">
        {sesionEnCurso.ejercicios.map((ejSes) => {
          const ej = ejerciciosMap[ejSes.ejercicioId];
          const seriesDelEjercicio = seriesSesion
            .filter((s) => s.ejercicioSesionId === ejSes.id)
            .sort((a, b) => a.numeroSerie - b.numeroSerie);

          const notaVisible = notaAbiertaId === ejSes.id;

          return (
            <section
              key={ejSes.id}
              className="rounded-2xl border border-[#262A36] bg-[#13151B] p-4"
            >
              {/* Encabezado del ejercicio */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#F4F5F7]">
                    {ej?.nombre ?? 'Ejercicio'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    {ej?.musculoPrincipal} · {ej?.equipo} · Meta {ejSes.repsMin}–{ejSes.repsMax}{' '}
                    reps · RIR {ejSes.rirObjetivo} · Descanso {ejSes.descansoSegundos}s
                  </p>
                  {ej?.evitarPorMolestia && (
                    <p className="mt-1 text-xs font-medium text-amber-400">
                      Marcado como a evitar ({ej.notaMolestia || 'molestia articular'}) — considera
                      sustituirlo.
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setNotaAbiertaId(notaVisible ? null : ejSes.id)}
                    className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors ${
                      notaVisible || ejSes.notasSesion
                        ? 'border-amber-500/40 bg-[#1B1E27] text-amber-400'
                        : 'border-transparent text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]'
                    }`}
                    aria-label="Notas del ejercicio"
                    title="Notas técnicas y de sesión"
                  >
                    <FileText className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSustituirEjSes(ejSes);
                      setMarcarMolestia(false);
                      setNotaMolestia('');
                    }}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-amber-400"
                    aria-label="Sustituir ejercicio o reportar molestia"
                    title="Sustituir o reportar molestia articular"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Panel desplegable de notas técnicas + nota de sesión */}
              {notaVisible && (
                <div className="mt-3 space-y-2 rounded-xl bg-[#0A0B0E] p-3">
                  {ej?.notasTecnicas && (
                    <p className="text-xs leading-relaxed text-[#9CA3AF]">
                      <span className="font-semibold text-[#D1D5DB]">Técnica:</span>{' '}
                      {ej.notasTecnicas}
                    </p>
                  )}
                  <textarea
                    rows={2}
                    value={ejSes.notasSesion}
                    onChange={(e) => handleActualizarNotaEjercicio(ejSes.id, e.target.value)}
                    placeholder="Anota ajustes de asiento, sensaciones o molestias en esta sesión..."
                    className="w-full rounded-lg border border-[#262A36] bg-[#13151B] p-2.5 text-xs text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
                  />
                </div>
              )}

              {/* Encabezado de columnas de series */}
              <div className="mt-3 grid grid-cols-12 items-center gap-1.5 px-1 text-[11px] font-medium text-[#6B7280]">
                <span className="col-span-2">Serie</span>
                <span className="col-span-3 text-center">Peso (kg)</span>
                <span className="col-span-3 text-center">Reps</span>
                <span className="col-span-2 text-center">RIR</span>
                <span className="col-span-2 text-right">Listo</span>
              </div>

              {/* Filas de series táctiles */}
              <div className="mt-1.5 space-y-1.5">
                {seriesDelEjercicio.map((serie) => (
                  <div
                    key={serie.id}
                    className={`grid grid-cols-12 items-center gap-1.5 rounded-xl border px-1.5 py-1.5 transition-colors ${
                      serie.completada
                        ? 'border-amber-500/35 bg-amber-500/10'
                        : 'border-[#262A36] bg-[#0A0B0E]'
                    }`}
                  >
                    {/* Tipo / número */}
                    <button
                      type="button"
                      onClick={() => handleToggleTipoSerie(serie)}
                      className="col-span-2 flex min-h-[44px] flex-col items-center justify-center rounded-lg text-center hover:bg-[#1B1E27]"
                      title="Toca para alternar entre Efectiva y Calentamiento"
                    >
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          serie.tipo === 'calentamiento' ? 'text-[#9CA3AF]' : 'text-[#F4F5F7]'
                        }`}
                      >
                        {serie.tipo === 'calentamiento' ? 'CAL' : serie.numeroSerie}
                      </span>
                    </button>

                    {/* Peso */}
                    <button
                      type="button"
                      onClick={() => abrirKeypad(ejSes, serie, 'peso')}
                      className="col-span-3 flex min-h-[44px] items-center justify-center rounded-lg border border-[#262A36] bg-[#13151B] font-mono text-sm font-bold tabular-nums text-[#F4F5F7] active:border-amber-500"
                    >
                      {serie.pesoKg}
                    </button>

                    {/* Reps */}
                    <button
                      type="button"
                      onClick={() => abrirKeypad(ejSes, serie, 'reps')}
                      className="col-span-3 flex min-h-[44px] items-center justify-center rounded-lg border border-[#262A36] bg-[#13151B] font-mono text-sm font-bold tabular-nums text-[#F4F5F7] active:border-amber-500"
                    >
                      {serie.repeticiones}
                    </button>

                    {/* RIR */}
                    <button
                      type="button"
                      onClick={() => abrirKeypad(ejSes, serie, 'reps')}
                      className="col-span-2 flex min-h-[44px] items-center justify-center rounded-lg font-mono text-xs font-semibold tabular-nums text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]"
                    >
                      {serie.tipo === 'calentamiento'
                        ? '—'
                        : serie.rirReal !== null
                          ? serie.rirReal === 4
                            ? '4+'
                            : serie.rirReal
                          : `~${ejSes.rirObjetivo}`}
                    </button>

                    {/* Botón completar (1 toque) */}
                    <div className="col-span-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleToggleCompletarSerie(ejSes, serie)}
                        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors active:scale-95 ${
                          serie.completada
                            ? 'bg-amber-500 text-[#0A0B0E]'
                            : 'border border-[#262A36] bg-[#1B1E27] text-[#9CA3AF] hover:border-amber-500/50 hover:text-[#F4F5F7]'
                        }`}
                        aria-label={
                          serie.completada ? 'Desmarcar serie completada' : 'Completar serie'
                        }
                      >
                        <Check className="h-5 w-5 stroke-[2.75]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Controles de series por ejercicio */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAgregarSerie(ejSes, 'efectiva')}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#262A36] bg-[#1B1E27] px-3 text-xs font-semibold text-[#F4F5F7] hover:border-amber-500/50"
                  >
                    <Plus className="h-3.5 w-3.5 text-amber-400" />
                    Serie efectiva
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAgregarSerie(ejSes, 'calentamiento')}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#262A36] px-3 text-xs font-medium text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]"
                  >
                    + Calentamiento
                  </button>
                </div>

                {seriesDelEjercicio.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const ultima = seriesDelEjercicio[seriesDelEjercicio.length - 1];
                      if (ultima) handleEliminarSerie(ultima.id);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs text-[#6B7280] hover:text-red-300"
                    title="Eliminar última serie"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Quitar última
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Agregar ejercicio extra a esta sesión */}
      <button
        type="button"
        onClick={() => setModalAgregarEj(true)}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#323746] bg-[#13151B] text-sm font-semibold text-[#D1D5DB] transition-colors hover:border-amber-500/60 hover:text-amber-400"
      >
        <Dumbbell className="h-4 w-4" />
        Agregar ejercicio a esta sesión
      </button>

      {/* Teclado numérico táctil (< 5 s) */}
      <NumericKeypadSheet
        data={keypadData}
        onClose={() => setKeypadData(null)}
        onSave={handleGuardarDesdeKeypad}
      />

      {/* Modal: Sustituir ejercicio / Reportar molestia articular */}
      {sustituirEjSes && ejerciciosMap[sustituirEjSes.ejercicioId] && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setSustituirEjSes(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-amber-400">SUSTITUCIÓN EN SESIÓN</p>
                <h3 className="font-display mt-0.5 text-2xl font-bold text-[#F4F5F7]">
                  {ejerciciosMap[sustituirEjSes.ejercicioId].nombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSustituirEjSes(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#262A36] bg-[#0A0B0E] p-3">
              <input
                type="checkbox"
                checked={marcarMolestia}
                onChange={(e) => setMarcarMolestia(e.target.checked)}
                className="mt-1 h-4 w-4 accent-amber-500"
              />
              <div>
                <span className="flex items-center gap-1.5 text-sm font-semibold text-[#F4F5F7]">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Reportar molestia articular
                </span>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Marca este ejercicio como &ldquo;a evitar&rdquo; hasta que tú lo reactives en la
                  biblioteca.
                </p>
              </div>
            </label>

            {marcarMolestia && (
              <input
                type="text"
                value={notaMolestia}
                onChange={(e) => setNotaMolestia(e.target.value)}
                placeholder="Ej. Molestia en hombro anterior al bajar"
                className="mt-2.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-xs text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
              />
            )}

            <p className="mt-4 text-xs font-semibold text-[#9CA3AF]">
              Variantes compatibles para{' '}
              {ejerciciosMap[sustituirEjSes.ejercicioId].musculoPrincipal}
            </p>

            <div className="mt-2 space-y-2">
              {sustitutosDisponibles.length === 0 ? (
                <p className="rounded-xl bg-[#0A0B0E] p-3 text-xs text-[#9CA3AF]">
                  No hay otros ejercicios disponibles sin molestia para este músculo. Puedes crear
                  uno en la biblioteca.
                </p>
              ) : (
                sustitutosDisponibles.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => handleConfirmarSustitucion(alt)}
                    className="flex min-h-[54px] w-full flex-col items-start rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 py-2.5 text-left transition-colors hover:border-amber-500/60 hover:bg-[#1B1E27]"
                  >
                    <span className="text-sm font-semibold text-[#F4F5F7]">{alt.nombre}</span>
                    <span className="mt-0.5 text-xs text-[#9CA3AF]">
                      {alt.equipo} · {alt.tipo}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Agregar ejercicio extra */}
      {modalAgregarEj && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setModalAgregarEj(false)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-md flex-col rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#F4F5F7]">Agregar ejercicio</h3>
              <button
                type="button"
                onClick={() => setModalAgregarEj(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="text"
                value={busquedaEj}
                onChange={(e) => setBusquedaEj(e.target.value)}
                placeholder="Buscar por nombre, músculo o equipo..."
                className="min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] pr-3 pl-10 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto">
              {ejerciciosFiltradosAgregar.map((ej) => (
                <button
                  key={ej.id}
                  type="button"
                  onClick={() => handleAgregarEjercicioExtra(ej)}
                  className="flex min-h-[52px] w-full flex-col items-start rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 py-2 text-left hover:border-amber-500/60"
                >
                  <span className="text-sm font-medium text-[#F4F5F7]">
                    {ej.nombre}
                    {ej.evitarPorMolestia && (
                      <span className="ml-2 text-xs text-amber-400">(A evitar)</span>
                    )}
                  </span>
                  <span className="text-xs text-[#9CA3AF]">
                    {ej.musculoPrincipal} · {ej.equipo} · {ej.tipo}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirmación finalizar / descartar */}
      {confirmarAccion && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setConfirmarAccion(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-bold text-[#F4F5F7]">
              {confirmarAccion === 'finalizar'
                ? '¿Finalizar entrenamiento?'
                : '¿Descartar sesión en curso?'}
            </h3>
            <p className="mt-2 text-sm text-[#9CA3AF]">
              {confirmarAccion === 'finalizar'
                ? `Se guardarán ${completadasEfectivas} series efectivas completadas en tu historial local.`
                : 'Se borrarán todas las series capturadas en esta sesión.'}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmarAccion(null)}
                className="min-h-[44px] rounded-xl border border-[#262A36] bg-[#1B1E27] text-sm font-semibold text-[#F4F5F7]"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={
                  confirmarAccion === 'finalizar' ? handleFinalizarSesion : handleCancelarSesion
                }
                className={`min-h-[44px] rounded-xl text-sm font-bold ${
                  confirmarAccion === 'finalizar'
                    ? 'bg-amber-500 text-[#0A0B0E] hover:bg-amber-400'
                    : 'bg-red-500/90 text-white hover:bg-red-500'
                }`}
              >
                {confirmarAccion === 'finalizar' ? 'Sí, guardar' : 'Sí, descartar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
