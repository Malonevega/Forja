import {useLiveQuery} from 'dexie-react-hooks';
import {Calendar, CheckCircle2, ChevronRight, Dumbbell, Play, RotateCcw} from 'lucide-react';
import {useMemo, useState} from 'react';
import {db, diaSemanaHoy, fechaHoyISO, iniciarSesionDesdePlantilla} from '../data/db';
import {
  formatearEtiquetaAjusteCalorico,
  obtenerConfigObjetivo,
} from '../domain/nutritionCalculator';
import type {Ejercicio, PerfilUsuario, PlantillaRutina, SesionEntrenamiento} from '../domain/types';
import {formatearSegundos} from '../utils/feedback';

const DIAS_CORTOS: Record<number, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
  7: 'Dom',
};

interface TodayViewProps {
  perfil: PerfilUsuario;
  sesionEnCurso?: SesionEntrenamiento;
  onIrAEntrenar: () => void;
  onIrARutinas: () => void;
  onIrANutricion: () => void;
}

export function TodayView({
  perfil,
  sesionEnCurso,
  onIrAEntrenar,
  onIrARutinas,
  onIrANutricion,
}: TodayViewProps) {
  const hoyDia = diaSemanaHoy();
  const hoyISO = fechaHoyISO();
  const [diaSeleccionado, setDiaSeleccionado] = useState<number>(hoyDia);
  const [iniciando, setIniciando] = useState(false);
  const [sesionDetalleId, setSesionDetalleId] = useState<string | null>(null);

  const plantillas = useLiveQuery(() => db.plantillas.orderBy('diaSemana').toArray(), []) ?? [];
  const ejercicios = useLiveQuery(() => db.ejercicios.toArray(), []) ?? [];
  const plan = useLiveQuery(() => db.planNutricional.get('plan-actual'), []);
  const sesionesRecientes =
    useLiveQuery(
      () => db.sesiones.where('estado').equals('completada').reverse().sortBy('iniciadaEn'),
      [],
    ) ?? [];
  const todasLasSeries = useLiveQuery(() => db.series.toArray(), []) ?? [];
  const comidasHoy =
    useLiveQuery(() => db.comidas.where('fechaISO').equals(hoyISO).toArray(), [hoyISO]) ?? [];

  const consumidoHoy = useMemo(
    () =>
      comidasHoy.reduce(
        (acc, c) => ({
          calorias: acc.calorias + c.calorias,
          proteinaG: acc.proteinaG + c.proteinaG,
          carbohidratosG: acc.carbohidratosG + c.carbohidratosG,
          grasasG: acc.grasasG + c.grasasG,
        }),
        {calorias: 0, proteinaG: 0, carbohidratosG: 0, grasasG: 0},
      ),
    [comidasHoy],
  );

  const ejerciciosMap = useMemo(() => {
    const map: Record<string, Ejercicio> = {};
    for (const e of ejercicios) map[e.id] = e;
    return map;
  }, [ejercicios]);

  const plantillaSeleccionada: PlantillaRutina | undefined = plantillas.find(
    (p) => p.diaSemana === diaSeleccionado,
  );

  // Sesiones completadas de los últimos 7 días
  const sesionesSemana = useMemo(() => {
    const hace7Dias = new Date();
    hace7Dias.setDate(hace7Dias.getDate() - 6);
    hace7Dias.setHours(0, 0, 0, 0);
    return sesionesRecientes.filter((s) => new Date(s.iniciadaEn) >= hace7Dias);
  }, [sesionesRecientes]);

  const seriesEfectivasSemana = useMemo(() => {
    const idsSemana = new Set(sesionesSemana.map((s) => s.id));
    return todasLasSeries.filter(
      (ser) => idsSemana.has(ser.sesionId) && ser.tipo === 'efectiva' && ser.completada,
    ).length;
  }, [sesionesSemana, todasLasSeries]);

  const esDiaEntreno = plantillaSeleccionada ? !plantillaSeleccionada.esDescanso : hoyDia <= 5;
  const macrosHoy = plan ? (esDiaEntreno ? plan.diaEntreno : plan.diaDescanso) : null;

  const handleIniciarSesion = async (plantilla: PlantillaRutina) => {
    if (sesionEnCurso) {
      onIrAEntrenar();
      return;
    }
    setIniciando(true);
    try {
      await iniciarSesionDesdePlantilla(plantilla, perfil);
      onIrAEntrenar();
    } finally {
      setIniciando(false);
    }
  };

  const fechaFormateada = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const sesionDetalle = sesionesRecientes.find((s) => s.id === sesionDetalleId);
  const seriesDetalle = useMemo(() => {
    if (!sesionDetalleId) return [];
    return todasLasSeries.filter((s) => s.sesionId === sesionDetalleId && s.completada);
  }, [sesionDetalleId, todasLasSeries]);

  const configObjetivo = obtenerConfigObjetivo(perfil.objetivo);
  const ajustePct =
    plan?.ajusteCaloricoPorcentaje ??
    perfil.ajusteCaloricoPorcentaje ??
    (configObjetivo.tipoAjuste === 'deficit' ? -perfil.deficitPorcentaje : configObjetivo.ajusteDefaultPct);

  return (
    <div className="space-y-6">
      {/* Saludo y fecha */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs capitalize text-[#9CA3AF]">{fechaFormateada}</p>
          <h1 className="font-display mt-0.5 text-3xl font-bold tracking-tight text-[#F4F5F7] sm:text-4xl">
            Hola, {perfil.nombre}
          </h1>
        </div>
        <p className="text-xs text-[#9CA3AF]">
          {configObjetivo.titulo} · {perfil.pesoActualKg} kg · Cintura {perfil.cinturaCm} cm
        </p>
      </div>

      {/* Banner de sesión en curso si existe */}
      {sesionEnCurso && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/50 bg-[#1B1E27] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-400">SESIÓN EN CURSO</p>
            <p className="font-display mt-0.5 text-2xl font-bold text-[#F4F5F7]">
              {sesionEnCurso.nombreSesion}
            </p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Tus series están respaldadas en el dispositivo. Retómala donde te quedaste.
            </p>
          </div>
          <button
            type="button"
            onClick={onIrAEntrenar}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-5 text-sm font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            Retomar sesión
          </button>
        </div>
      )}

      {/* Selector horizontal Lun-Dom */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {[1, 2, 3, 4, 5, 6, 7].map((dia) => {
          const tpl = plantillas.find((p) => p.diaSemana === dia);
          const activo = diaSeleccionado === dia;
          const esHoy = dia === hoyDia;
          return (
            <button
              key={dia}
              type="button"
              onClick={() => setDiaSeleccionado(dia)}
              className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border px-1 py-2 transition-colors ${
                activo
                  ? 'border-amber-500 bg-amber-500 text-[#0A0B0E]'
                  : 'border-[#262A36] bg-[#13151B] text-[#D1D5DB] hover:border-[#3B4152]'
              }`}
            >
              <span className={`text-xs font-semibold ${activo ? 'text-[#0A0B0E]' : 'text-[#9CA3AF]'}`}>
                {DIAS_CORTOS[dia]}
              </span>
              <span
                className={`mt-0.5 text-[11px] font-medium ${
                  activo
                    ? 'text-[#0A0B0E]/80'
                    : tpl?.esDescanso
                      ? 'text-[#6B7280]'
                      : 'text-[#F4F5F7]'
                }`}
              >
                {esHoy ? 'Hoy' : tpl?.esDescanso ? 'Desc.' : 'Gym'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Layout principal: 2 columnas en desktop */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ancla focal: Entrenamiento del día */}
        <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-7">
          {plantillaSeleccionada ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#9CA3AF]">
                    {DIAS_CORTOS[plantillaSeleccionada.diaSemana]} ·{' '}
                    {plantillaSeleccionada.esDescanso ? 'Jornada de recuperación' : 'Sesión programada'}
                  </p>
                  <h2 className="font-display mt-1 text-3xl font-bold text-[#F4F5F7]">
                    {plantillaSeleccionada.nombre}
                  </h2>
                  <p className="mt-1 text-sm text-[#9CA3AF]">{plantillaSeleccionada.enfoque}</p>
                </div>
                <button
                  type="button"
                  onClick={onIrARutinas}
                  className="min-h-[40px] shrink-0 whitespace-nowrap rounded-lg border border-[#262A36] px-3 text-xs font-medium text-[#D1D5DB] hover:bg-[#1B1E27] hover:text-[#F4F5F7]"
                >
                  Editar rutina
                </button>
              </div>

              {plantillaSeleccionada.esDescanso ? (
                <div className="mt-6 space-y-4">
                  <div className="rounded-xl border border-[#262A36] bg-[#0A0B0E] p-4 text-sm text-[#D1D5DB]">
                    <p className="font-semibold text-[#F4F5F7]">Enfoque de descanso inteligente</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                      Prioriza 7.5 a 8.5 h de sueño, 8,000 a 10,000 pasos ligeros, hidratación y
                      cumplir tu meta de proteína. El crecimiento muscular ocurre mientras te recuperas.
                    </p>
                  </div>

                  <div>
                    <p className="mb-2 text-xs text-[#9CA3AF]">
                      ¿Necesitas reponer o adelantar una sesión hoy?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {plantillas
                        .filter((p) => !p.esDescanso)
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            disabled={iniciando}
                            onClick={() => handleIniciarSesion(p)}
                            className="min-h-[40px] rounded-lg border border-[#262A36] bg-[#1B1E27] px-3 text-xs font-medium text-[#F4F5F7] hover:border-amber-500/50"
                          >
                            Entrenar {p.nombre}
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mt-4 flex items-center gap-3 text-xs text-[#9CA3AF]">
                    <span className="font-mono tabular-nums text-[#F4F5F7]">
                      {plantillaSeleccionada.ejercicios.length} ejercicios
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#F4F5F7]">
                      {plantillaSeleccionada.ejercicios.reduce((a, b) => a + b.seriesObjetivo, 0)}{' '}
                      series efectivas
                    </span>
                  </div>

                  <div className="mt-4 divide-y divide-[#262A36] border-t border-b border-[#262A36]">
                    {plantillaSeleccionada.ejercicios
                      .slice()
                      .sort((a, b) => a.orden - b.orden)
                      .map((item) => {
                        const ej = ejerciciosMap[item.ejercicioId];
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 py-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[#F4F5F7]">
                                {ej?.nombre ?? 'Ejercicio'}
                                {ej?.evitarPorMolestia && (
                                  <span className="ml-2 text-xs font-semibold text-amber-400">
                                    (A evitar)
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                                {ej?.musculoPrincipal} · {ej?.equipo} · Descanso{' '}
                                {item.descansoSegundos}s
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#D1D5DB]">
                              {item.seriesObjetivo} × {item.repsMin}–{item.repsMax} · RIR{' '}
                              {item.rirObjetivo}
                            </span>
                          </div>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    disabled={iniciando}
                    onClick={() => handleIniciarSesion(plantillaSeleccionada)}
                    className="mt-5 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {sesionEnCurso
                      ? 'Ir al entrenamiento activo'
                      : iniciando
                        ? 'Preparando progresión...'
                        : `Iniciar ${plantillaSeleccionada.nombre}`}
                  </button>
                </>
              )}
            </>
          ) : (
            <p className="text-sm text-[#9CA3AF]">Cargando división semanal...</p>
          )}
        </section>

        {/* Columna derecha: Nutrición del día + Historial semanal */}
        <div className="space-y-6 lg:col-span-5">
          {/* Objetivo nutricional de hoy */}
          <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-[#9CA3AF]">
                  {configObjetivo.tituloCorto} · {esDiaEntreno ? 'Día de entreno' : 'Día de descanso'}
                </p>
                <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F4F5F7]">
                  Calorías y Macros
                </h2>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  {formatearEtiquetaAjusteCalorico(ajustePct)} · {configObjetivo.metaRitmoSemanal}
                </p>
              </div>
              {macrosHoy && (
                <p className="font-mono text-2xl font-bold tabular-nums text-amber-400">
                  {macrosHoy.calorias}{' '}
                  <span className="text-xs font-normal text-[#9CA3AF]">kcal</span>
                </p>
              )}
            </div>

            {macrosHoy ? (
              <>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-[#0A0B0E] p-3">
                    <p className="text-xs text-[#9CA3AF]">Proteína</p>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F4F5F7]">
                      {Math.max(0, macrosHoy.proteinaG - consumidoHoy.proteinaG)} g
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#6B7280]">
                      {consumidoHoy.proteinaG}/{macrosHoy.proteinaG} g
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#0A0B0E] p-3">
                    <p className="text-xs text-[#9CA3AF]">Carbos</p>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F4F5F7]">
                      {Math.max(0, macrosHoy.carbohidratosG - consumidoHoy.carbohidratosG)} g
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#6B7280]">
                      {consumidoHoy.carbohidratosG}/{macrosHoy.carbohidratosG} g
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#0A0B0E] p-3">
                    <p className="text-xs text-[#9CA3AF]">Grasas</p>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F4F5F7]">
                      {Math.max(0, macrosHoy.grasasG - consumidoHoy.grasasG)} g
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#6B7280]">
                      {consumidoHoy.grasasG}/{macrosHoy.grasasG} g
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
                  <span className="font-mono tabular-nums">
                    Restantes hoy: {Math.max(0, macrosHoy.calorias - consumidoHoy.calorias)} kcal
                  </span>
                  <button
                    type="button"
                    onClick={onIrANutricion}
                    className="min-h-[38px] whitespace-nowrap rounded-lg border border-[#262A36] bg-[#1B1E27] px-3 text-xs font-semibold text-amber-400 hover:border-amber-500/50"
                  >
                    Ver plan de comidas
                  </button>
                </div>
              </>
            ) : null}
          </section>

          {/* Cumplimiento semanal y sesiones recientes */}
          <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">Actividad reciente</h2>
              <Calendar className="h-4 w-4 text-[#9CA3AF]" />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#0A0B0E] p-3">
                <p className="text-xs text-[#9CA3AF]">Sesiones (7 días)</p>
                <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#F4F5F7]">
                  {sesionesSemana.length}
                  <span className="text-sm font-normal text-[#9CA3AF]"> / 5</span>
                </p>
              </div>
              <div className="rounded-xl bg-[#0A0B0E] p-3">
                <p className="text-xs text-[#9CA3AF]">Series efectivas</p>
                <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#F4F5F7]">
                  {seriesEfectivasSemana}
                </p>
              </div>
            </div>

            {sesionesRecientes.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-[#262A36] p-4 text-center">
                <Dumbbell className="mx-auto h-5 w-5 text-[#6B7280]" />
                <p className="mt-2 text-xs text-[#9CA3AF]">
                  Aún no hay sesiones completadas. Inicia tu entrenamiento de hoy para estrenar tu
                  historial local.
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[#262A36]">
                {sesionesRecientes.slice(0, 4).map((ses) => (
                  <button
                    key={ses.id}
                    type="button"
                    onClick={() => setSesionDetalleId(ses.id)}
                    className="flex min-h-[52px] w-full items-center justify-between gap-2 py-2.5 text-left transition-colors hover:text-amber-400"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#F4F5F7]">
                          {ses.nombreSesion}
                        </p>
                        <p className="text-xs text-[#9CA3AF]">
                          {ses.fechaISO} · {formatearSegundos(ses.duracionSegundos)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#6B7280]" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Modal de detalle de sesión completada */}
      {sesionDetalle && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setSesionDetalleId(null)}
        >
          <div
            className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs text-[#9CA3AF]">
              {sesionDetalle.fechaISO} · Duración {formatearSegundos(sesionDetalle.duracionSegundos)}
            </p>
            <h3 className="font-display mt-1 text-2xl font-bold text-[#F4F5F7]">
              {sesionDetalle.nombreSesion}
            </h3>

            <div className="mt-4 space-y-3">
              {sesionDetalle.ejercicios.map((ejSes) => {
                const ej = ejerciciosMap[ejSes.ejercicioId];
                const serEj = seriesDetalle.filter((s) => s.ejercicioSesionId === ejSes.id);
                if (serEj.length === 0) return null;
                return (
                  <div key={ejSes.id} className="rounded-xl bg-[#0A0B0E] p-3">
                    <p className="text-sm font-semibold text-[#F4F5F7]">{ej?.nombre ?? 'Ejercicio'}</p>
                    <div className="mt-2 space-y-1">
                      {serEj.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between font-mono text-xs tabular-nums text-[#D1D5DB]"
                        >
                          <span className="text-[#9CA3AF]">
                            {s.tipo === 'calentamiento' ? 'Calent.' : `Serie ${s.numeroSerie}`}
                          </span>
                          <span>
                            {s.pesoKg} kg × {s.repeticiones} reps
                            {s.rirReal !== null ? ` · RIR ${s.rirReal}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSesionDetalleId(null)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#1B1E27] text-sm font-semibold text-[#F4F5F7] hover:bg-[#262A36]"
            >
              Cerrar resumen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
