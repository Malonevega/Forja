import {useLiveQuery} from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {type FormEvent, useMemo, useState} from 'react';
import {db, generarId} from '../data/db';
import {obtenerConfigObjetivo} from '../domain/nutritionCalculator';
import {calcularVolumenSemanalPorMusculo} from '../domain/progressionEngine';
import type {
  Ejercicio,
  EjercicioPlantilla,
  EquipoEjercicio,
  GrupoMuscular,
  PlantillaRutina,
  RolEjercicio,
  TipoEjercicio,
} from '../domain/types';

const DIAS_SEMANA: {dia: 1 | 2 | 3 | 4 | 5 | 6 | 7; corto: string; largo: string}[] = [
  {dia: 1, corto: 'Lun', largo: 'Lunes'},
  {dia: 2, corto: 'Mar', largo: 'Martes'},
  {dia: 3, corto: 'Mié', largo: 'Miércoles'},
  {dia: 4, corto: 'Jue', largo: 'Jueves'},
  {dia: 5, corto: 'Vie', largo: 'Viernes'},
  {dia: 6, corto: 'Sáb', largo: 'Sábado'},
  {dia: 7, corto: 'Dom', largo: 'Domingo'},
];

const GRUPOS_MUSCULARES: GrupoMuscular[] = [
  'Pecho',
  'Espalda',
  'Hombros',
  'Cuádriceps',
  'Isquiotibiales',
  'Glúteos',
  'Bíceps',
  'Tríceps',
  'Pantorrillas',
  'Abdomen',
];

const EQUIPOS: EquipoEjercicio[] = ['Barra', 'Mancuerna', 'Polea', 'Máquina', 'Peso corporal'];

export function RoutinesView() {
  const [subvista, setSubvista] = useState<'division' | 'biblioteca'>('division');
  const [diaActivo, setDiaActivo] = useState<number>(1);
  const [modalAgregar, setModalAgregar] = useState(false);
  const [busquedaModal, setBusquedaModal] = useState('');

  // Filtros biblioteca
  const [busquedaLib, setBusquedaLib] = useState('');
  const [filtroMusculo, setFiltroMusculo] = useState<string>('Todos');
  const [filtroEquipo, setFiltroEquipo] = useState<string>('Todos');
  const [soloEvitar, setSoloEvitar] = useState(false);
  const [modalNuevoEj, setModalNuevoEj] = useState(false);

  // Estado formulario nuevo ejercicio
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoMusculo, setNuevoMusculo] = useState<GrupoMuscular>('Pecho');
  const [nuevoEquipo, setNuevoEquipo] = useState<EquipoEjercicio>('Mancuerna');
  const [nuevoTipo, setNuevoTipo] = useState<TipoEjercicio>('compuesto');
  const [nuevoRol, setNuevoRol] = useState<RolEjercicio>('accesorio');
  const [nuevasNotas, setNuevasNotas] = useState('');

  const perfil = useLiveQuery(() => db.perfil.get('principal'), []);
  const plantillas = useLiveQuery(() => db.plantillas.orderBy('diaSemana').toArray(), []) ?? [];
  const ejercicios = useLiveQuery(() => db.ejercicios.toArray(), []) ?? [];

  const configObjetivo = obtenerConfigObjetivo(perfil?.objetivo);

  const ejerciciosMap = useMemo(() => {
    const map: Record<string, Ejercicio> = {};
    for (const e of ejercicios) map[e.id] = e;
    return map;
  }, [ejercicios]);

  const plantillaActiva: PlantillaRutina | undefined = plantillas.find(
    (p) => p.diaSemana === diaActivo,
  );

  const volumenSemanal = useMemo(
    () =>
      calcularVolumenSemanalPorMusculo(plantillas, ejerciciosMap, configObjetivo.rangoSeriesSemanal),
    [plantillas, ejerciciosMap, configObjetivo.rangoSeriesSemanal],
  );

  const actualizarPlantilla = async (cambios: Partial<PlantillaRutina>) => {
    if (!plantillaActiva) return;
    await db.plantillas.update(plantillaActiva.id, cambios);
  };

  const moverEjercicio = async (index: number, direccion: -1 | 1) => {
    if (!plantillaActiva) return;
    const ordenados = [...plantillaActiva.ejercicios].sort((a, b) => a.orden - b.orden);
    const destino = index + direccion;
    if (destino < 0 || destino >= ordenados.length) return;
    [ordenados[index], ordenados[destino]] = [ordenados[destino], ordenados[index]];
    const normalizados = ordenados.map((item, idx) => ({...item, orden: idx + 1}));
    await actualizarPlantilla({ejercicios: normalizados});
  };

  const actualizarItemEjercicio = async (
    itemId: string,
    cambios: Partial<EjercicioPlantilla>,
  ) => {
    if (!plantillaActiva) return;
    const nuevos = plantillaActiva.ejercicios.map((e) =>
      e.id === itemId ? {...e, ...cambios} : e,
    );
    await actualizarPlantilla({ejercicios: nuevos});
  };

  const eliminarItemEjercicio = async (itemId: string) => {
    if (!plantillaActiva) return;
    const nuevos = plantillaActiva.ejercicios
      .filter((e) => e.id !== itemId)
      .map((e, idx) => ({...e, orden: idx + 1}));
    await actualizarPlantilla({ejercicios: nuevos});
  };

  const agregarEjercicioAPlantilla = async (ejercicio: Ejercicio) => {
    if (!plantillaActiva) return;
    const nuevoItem: EjercicioPlantilla = {
      id: generarId('ep'),
      ejercicioId: ejercicio.id,
      orden: plantillaActiva.ejercicios.length + 1,
      seriesObjetivo: 3,
      repsMin: ejercicio.tipo === 'compuesto' ? 6 : 10,
      repsMax: ejercicio.tipo === 'compuesto' ? 10 : 15,
      rirObjetivo: ejercicio.tipo === 'compuesto' ? 2 : 1,
      descansoSegundos: ejercicio.tipo === 'compuesto' ? 120 : 75,
    };
    await actualizarPlantilla({
      esDescanso: false,
      ejercicios: [...plantillaActiva.ejercicios, nuevoItem],
    });
    setModalAgregar(false);
    setBusquedaModal('');
  };

  const handleToggleEvitar = async (ej: Ejercicio) => {
    await db.ejercicios.update(ej.id, {
      evitarPorMolestia: !ej.evitarPorMolestia,
      notaMolestia: !ej.evitarPorMolestia ? 'Marcado manualmente por molestia' : undefined,
    });
  };

  const handleCrearEjercicio = async (e: FormEvent) => {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    const nuevo: Ejercicio = {
      id: generarId('ej-custom'),
      nombre: nuevoNombre.trim(),
      musculoPrincipal: nuevoMusculo,
      musculosSecundarios: [],
      equipo: nuevoEquipo,
      tipo: nuevoTipo,
      rol: nuevoRol,
      notasTecnicas: nuevasNotas.trim() || 'Ejecución controlada manteniendo el RIR objetivo.',
      evitarPorMolestia: false,
      esPersonalizado: true,
    };
    await db.ejercicios.put(nuevo);
    setNuevoNombre('');
    setNuevasNotas('');
    setModalNuevoEj(false);
  };

  const ejerciciosBibliotecaFiltrados = useMemo(() => {
    const q = busquedaLib.trim().toLowerCase();
    return ejercicios
      .filter((e) => {
        if (soloEvitar && !e.evitarPorMolestia) return false;
        if (filtroMusculo !== 'Todos' && e.musculoPrincipal !== filtroMusculo) return false;
        if (filtroEquipo !== 'Todos' && e.equipo !== filtroEquipo) return false;
        if (!q) return true;
        return (
          e.nombre.toLowerCase().includes(q) ||
          e.musculoPrincipal.toLowerCase().includes(q) ||
          e.notasTecnicas.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.musculoPrincipal.localeCompare(b.musculoPrincipal));
  }, [ejercicios, busquedaLib, filtroMusculo, filtroEquipo, soloEvitar]);

  const ejerciciosModalFiltrados = useMemo(() => {
    const q = busquedaModal.trim().toLowerCase();
    return ejercicios.filter((e) => {
      if (!q) return true;
      return (
        e.nombre.toLowerCase().includes(q) ||
        e.musculoPrincipal.toLowerCase().includes(q) ||
        e.equipo.toLowerCase().includes(q)
      );
    });
  }, [ejercicios, busquedaModal]);

  return (
    <div className="space-y-6">
      {/* Encabezado + selector de subvista */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-[#9CA3AF]">PROGRAMACIÓN AVANZADA</p>
          <h1 className="font-display mt-0.5 text-3xl font-bold text-[#F4F5F7] sm:text-4xl">
            Rutinas y Biblioteca
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-[#262A36] bg-[#13151B] p-1">
          <button
            type="button"
            onClick={() => setSubvista('division')}
            className={`min-h-[40px] whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              subvista === 'division'
                ? 'bg-amber-500 text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-[#F4F5F7]'
            }`}
          >
            División semanal
          </button>
          <button
            type="button"
            onClick={() => setSubvista('biblioteca')}
            className={`min-h-[40px] whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              subvista === 'biblioteca'
                ? 'bg-amber-500 text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-[#F4F5F7]'
            }`}
          >
            Biblioteca ({ejercicios.length})
          </button>
        </div>
      </div>

      {subvista === 'division' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Columna izquierda: Editor del día */}
          <div className="space-y-4 lg:col-span-8">
            {/* Tabs de días Lun-Dom */}
            <div className="grid grid-cols-7 gap-1.5">
              {DIAS_SEMANA.map(({dia, corto}) => {
                const tpl = plantillas.find((p) => p.diaSemana === dia);
                const activo = diaActivo === dia;
                return (
                  <button
                    key={dia}
                    type="button"
                    onClick={() => setDiaActivo(dia)}
                    className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border transition-colors ${
                      activo
                        ? 'border-amber-500 bg-amber-500 text-[#0A0B0E]'
                        : 'border-[#262A36] bg-[#13151B] text-[#D1D5DB] hover:border-[#3B4152]'
                    }`}
                  >
                    <span className="text-xs font-bold">{corto}</span>
                    <span
                      className={`text-[10px] ${
                        activo ? 'text-[#0A0B0E]/80' : 'text-[#6B7280]'
                      }`}
                    >
                      {tpl?.esDescanso ? 'Desc.' : `${tpl?.ejercicios.length ?? 0} ej`}
                    </span>
                  </button>
                );
              })}
            </div>

            {plantillaActiva && (
              <div className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1 space-y-2">
                    <input
                      type="text"
                      value={plantillaActiva.nombre}
                      onChange={(e) => actualizarPlantilla({nombre: e.target.value})}
                      className="font-display w-full rounded-lg border border-transparent bg-transparent text-2xl font-bold text-[#F4F5F7] focus:border-[#262A36] focus:bg-[#0A0B0E] focus:px-2.5 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={plantillaActiva.enfoque}
                      onChange={(e) => actualizarPlantilla({enfoque: e.target.value})}
                      className="w-full rounded-lg border border-transparent bg-transparent text-xs text-[#9CA3AF] focus:border-[#262A36] focus:bg-[#0A0B0E] focus:px-2.5 focus:py-1 focus:outline-none"
                    />
                  </div>

                  <label className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-xs font-medium text-[#D1D5DB]">
                    <input
                      type="checkbox"
                      checked={plantillaActiva.esDescanso}
                      onChange={(e) => actualizarPlantilla({esDescanso: e.target.checked})}
                      className="h-4 w-4 accent-amber-500"
                    />
                    Día de descanso
                  </label>
                </div>

                {!plantillaActiva.esDescanso && (
                  <>
                    <div className="mt-5 space-y-3">
                      {plantillaActiva.ejercicios
                        .slice()
                        .sort((a, b) => a.orden - b.orden)
                        .map((item, idx, arr) => {
                          const ej = ejerciciosMap[item.ejercicioId];
                          return (
                            <div
                              key={item.id}
                              className="rounded-xl border border-[#262A36] bg-[#0A0B0E] p-3.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[#F4F5F7]">
                                    {idx + 1}. {ej?.nombre ?? 'Ejercicio'}
                                  </p>
                                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                                    {ej?.musculoPrincipal} · {ej?.equipo} ·{' '}
                                    {ej?.rol === 'base' ? 'Ejercicio base' : 'Accesorio'}
                                  </p>
                                </div>

                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moverEjercicio(idx, -1)}
                                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7] disabled:opacity-30"
                                    aria-label="Subir ejercicio"
                                  >
                                    <ArrowUp className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === arr.length - 1}
                                    onClick={() => moverEjercicio(idx, 1)}
                                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7] disabled:opacity-30"
                                    aria-label="Bajar ejercicio"
                                  >
                                    <ArrowDown className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => eliminarItemEjercicio(item.id)}
                                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#1B1E27] hover:text-red-400"
                                    aria-label="Eliminar ejercicio"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>

                              {/* Parámetros editables */}
                              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                                <label className="text-[11px] text-[#9CA3AF]">
                                  Series
                                  <input
                                    type="number"
                                    min={1}
                                    max={10}
                                    value={item.seriesObjetivo}
                                    onChange={(e) =>
                                      actualizarItemEjercicio(item.id, {
                                        seriesObjetivo: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      })
                                    }
                                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#262A36] bg-[#13151B] px-2.5 font-mono text-xs tabular-nums text-[#F4F5F7]"
                                  />
                                </label>
                                <label className="text-[11px] text-[#9CA3AF]">
                                  Reps mín
                                  <input
                                    type="number"
                                    min={1}
                                    max={30}
                                    value={item.repsMin}
                                    onChange={(e) =>
                                      actualizarItemEjercicio(item.id, {
                                        repsMin: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      })
                                    }
                                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#262A36] bg-[#13151B] px-2.5 font-mono text-xs tabular-nums text-[#F4F5F7]"
                                  />
                                </label>
                                <label className="text-[11px] text-[#9CA3AF]">
                                  Reps máx
                                  <input
                                    type="number"
                                    min={1}
                                    max={40}
                                    value={item.repsMax}
                                    onChange={(e) =>
                                      actualizarItemEjercicio(item.id, {
                                        repsMax: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      })
                                    }
                                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#262A36] bg-[#13151B] px-2.5 font-mono text-xs tabular-nums text-[#F4F5F7]"
                                  />
                                </label>
                                <label className="text-[11px] text-[#9CA3AF]">
                                  RIR meta
                                  <input
                                    type="number"
                                    min={0}
                                    max={4}
                                    value={item.rirObjetivo}
                                    onChange={(e) =>
                                      actualizarItemEjercicio(item.id, {
                                        rirObjetivo: Math.min(4, Math.max(0, parseInt(e.target.value, 10) || 0)),
                                      })
                                    }
                                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#262A36] bg-[#13151B] px-2.5 font-mono text-xs tabular-nums text-[#F4F5F7]"
                                  />
                                </label>
                                <label className="col-span-2 text-[11px] text-[#9CA3AF] sm:col-span-1">
                                  Descanso (s)
                                  <input
                                    type="number"
                                    min={30}
                                    max={300}
                                    step={15}
                                    value={item.descansoSegundos}
                                    onChange={(e) =>
                                      actualizarItemEjercicio(item.id, {
                                        descansoSegundos: Math.max(
                                          30,
                                          parseInt(e.target.value, 10) || 60,
                                        ),
                                      })
                                    }
                                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#262A36] bg-[#13151B] px-2.5 font-mono text-xs tabular-nums text-[#F4F5F7]"
                                  />
                                </label>
                              </div>
                            </div>
                          );
                        })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setModalAgregar(true)}
                      className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#323746] text-sm font-semibold text-[#D1D5DB] transition-colors hover:border-amber-500/60 hover:text-amber-400"
                    >
                      <Plus className="h-4 w-4" />
                      Agregar ejercicio a este día
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Columna derecha: Auditoría en vivo de volumen semanal adaptada al objetivo */}
          <aside className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-4">
            <p className="text-xs font-semibold text-amber-400">
              VOLUMEN SEMANAL · {configObjetivo.tituloCorto.toUpperCase()}
            </p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F4F5F7]">
              Meta: {configObjetivo.rangoSeriesSemanal.min}–{configObjetivo.rangoSeriesSemanal.max}{' '}
              series / músculo
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              {configObjetivo.enfoqueEntrenamiento}
            </p>

            <div className="mt-4 divide-y divide-[#262A36]">
              {volumenSemanal.map((v) => {
                const porcentaje = Math.min(100, (v.seriesEfectivasSemana / 20) * 100);
                const etiquetaEstado =
                  v.estado === 'optimo' ? 'Óptimo' : v.estado === 'bajo' ? 'Bajo' : 'Alto';
                return (
                  <div key={v.musculo} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#F4F5F7]">{v.musculo}</span>
                      <span className="font-mono tabular-nums text-[#D1D5DB]">
                        {v.seriesEfectivasSemana} ser · {v.sesionesPorSemana}d ·{' '}
                        <span
                          className={
                            v.estado === 'optimo'
                              ? 'text-amber-400'
                              : v.estado === 'bajo'
                                ? 'text-[#9CA3AF]'
                                : 'text-red-400'
                          }
                        >
                          {etiquetaEstado}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0A0B0E]">
                      <div
                        className={`h-full rounded-full ${
                          v.estado === 'optimo'
                            ? 'bg-amber-500'
                            : v.estado === 'bajo'
                              ? 'bg-[#4B5563]'
                              : 'bg-red-500'
                        }`}
                        style={{width: `${porcentaje}%`}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      ) : (
        /* Subvista: Biblioteca de ejercicios propia */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#262A36] bg-[#13151B] p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative flex-1 sm:min-w-[220px]">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="text"
                value={busquedaLib}
                onChange={(e) => setBusquedaLib(e.target.value)}
                placeholder="Buscar ejercicio o nota técnica..."
                className="min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] pr-3 pl-10 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <select
              value={filtroMusculo}
              onChange={(e) => setFiltroMusculo(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-sm text-[#F4F5F7]"
            >
              <option value="Todos">Todos los músculos</option>
              {GRUPOS_MUSCULARES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={filtroEquipo}
              onChange={(e) => setFiltroEquipo(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-sm text-[#F4F5F7]"
            >
              <option value="Todos">Todo el equipo</option>
              {EQUIPOS.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSoloEvitar((prev) => !prev)}
              className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                soloEvitar
                  ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                  : 'border-[#262A36] bg-[#0A0B0E] text-[#9CA3AF]'
              }`}
            >
              Solo a evitar
            </button>

            <button
              type="button"
              onClick={() => setModalNuevoEj(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-4 text-sm font-bold text-[#0A0B0E] hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              Nuevo ejercicio
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {ejerciciosBibliotecaFiltrados.map((ej) => (
              <div
                key={ej.id}
                className="flex flex-col justify-between rounded-2xl border border-[#262A36] bg-[#13151B] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-[#F4F5F7]">{ej.nombre}</h3>
                    {ej.evitarPorMolestia && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" />A evitar
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#9CA3AF]">
                    {ej.musculoPrincipal}
                    {ej.musculosSecundarios.length > 0
                      ? ` (+ ${ej.musculosSecundarios.join(', ')})`
                      : ''}{' '}
                    · {ej.equipo} · {ej.tipo} · {ej.rol === 'base' ? 'Base' : 'Accesorio'}
                  </p>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#D1D5DB]">
                    {ej.notasTecnicas}
                  </p>
                  {ej.evitarPorMolestia && ej.notaMolestia && (
                    <p className="mt-2 text-xs text-amber-300">Nota molestia: {ej.notaMolestia}</p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-end border-t border-[#262A36] pt-3">
                  <button
                    type="button"
                    onClick={() => handleToggleEvitar(ej)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      ej.evitarPorMolestia
                        ? 'border-amber-500/50 bg-[#1B1E27] text-amber-400'
                        : 'border-[#262A36] text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]'
                    }`}
                  >
                    {ej.evitarPorMolestia ? (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Quitar bloqueo
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Marcar a evitar
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal agregar ejercicio a plantilla */}
      {modalAgregar && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setModalAgregar(false)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-md flex-col rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Agregar a {plantillaActiva?.nombre}
              </h3>
              <button
                type="button"
                onClick={() => setModalAgregar(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              value={busquedaModal}
              onChange={(e) => setBusquedaModal(e.target.value)}
              placeholder="Buscar ejercicio o músculo..."
              className="mt-3 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
            />
            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto">
              {ejerciciosModalFiltrados.map((ej) => (
                <button
                  key={ej.id}
                  type="button"
                  onClick={() => agregarEjercicioAPlantilla(ej)}
                  className="flex min-h-[52px] w-full flex-col items-start rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 py-2 text-left hover:border-amber-500/60"
                >
                  <span className="text-sm font-medium text-[#F4F5F7]">{ej.nombre}</span>
                  <span className="text-xs text-[#9CA3AF]">
                    {ej.musculoPrincipal} · {ej.equipo} · {ej.tipo}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal crear ejercicio personalizado */}
      {modalNuevoEj && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setModalNuevoEj(false)}
        >
          <form
            onSubmit={handleCrearEjercicio}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Crear ejercicio propio
              </h3>
              <button
                type="button"
                onClick={() => setModalNuevoEj(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-[#9CA3AF]">Nombre del ejercicio</label>
              <input
                type="text"
                required
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                placeholder="Ej. Remo T-Bar con pecho apoyado"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-sm text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9CA3AF]">Músculo principal</label>
                <select
                  value={nuevoMusculo}
                  onChange={(e) => setNuevoMusculo(e.target.value as GrupoMuscular)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-2.5 text-sm text-[#F4F5F7]"
                >
                  {GRUPOS_MUSCULARES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF]">Equipo</label>
                <select
                  value={nuevoEquipo}
                  onChange={(e) => setNuevoEquipo(e.target.value as EquipoEjercicio)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-2.5 text-sm text-[#F4F5F7]"
                >
                  {EQUIPOS.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF]">Tipo</label>
                <select
                  value={nuevoTipo}
                  onChange={(e) => setNuevoTipo(e.target.value as TipoEjercicio)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-2.5 text-sm text-[#F4F5F7]"
                >
                  <option value="compuesto">Compuesto</option>
                  <option value="aislado">Aislado</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF]">Rol en rutina</label>
                <select
                  value={nuevoRol}
                  onChange={(e) => setNuevoRol(e.target.value as RolEjercicio)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-2.5 text-sm text-[#F4F5F7]"
                >
                  <option value="base">Base (no rotar sin aviso)</option>
                  <option value="accesorio">Accesorio (rotable)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9CA3AF]">Notas técnicas</label>
              <textarea
                rows={2}
                value={nuevasNotas}
                onChange={(e) => setNuevasNotas(e.target.value)}
                placeholder="Claves de postura, recorrido o control..."
                className="mt-1 w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] p-3 text-xs text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-amber-500 text-sm font-bold text-[#0A0B0E] hover:bg-amber-400"
            >
              Guardar en biblioteca
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
