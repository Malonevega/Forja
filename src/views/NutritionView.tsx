import {useLiveQuery} from 'dexie-react-hooks';
import {
  Check,
  Plus,
  RefreshCw,
  Search,
  ShoppingBasket,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {type FormEvent, useMemo, useRef, useState} from 'react';
import {db, diaSemanaHoy, fechaHoyISO, generarId} from '../data/db';
import {
  type ComidaPlanificada,
  generarListaSuperSemanal,
  generarPlanAlimentacionSemanal,
  LISTA_RESTRICCIONES_ALIMENTARIAS,
  normalizarTextoFiltro,
  obtenerEstrategiaNutricionalObjetivo,
  RESTRICCIONES_ALIMENTARIAS,
  textoCoincideConRestriccion,
} from '../domain/mealPlanGenerator';
import {
  calcularPlanNutricionalInicial,
  formatearEtiquetaAjusteCalorico,
  LISTA_OBJETIVOS_PROGRAMA,
  obtenerConfigObjetivo,
} from '../domain/nutritionCalculator';
import type {
  Alimento,
  ComidaRegistrada,
  ObjetivoPrograma,
  PerfilUsuario,
  RestriccionAlimentaria,
} from '../domain/types';

const DIAS_CORTOS: Record<number, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
  7: 'Dom',
};

const MOMENTOS_DIARIO: {id: ComidaRegistrada['momento']; label: string}[] = [
  {id: 'desayuno', label: 'Desayuno'},
  {id: 'comida', label: 'Comida'},
  {id: 'postentreno', label: 'Pre / Post Entreno'},
  {id: 'cena', label: 'Cena'},
  {id: 'snack', label: 'Snack'},
];

interface NutritionViewProps {
  perfil: PerfilUsuario;
}

export function NutritionView({perfil}: NutritionViewProps) {
  const hoyISO = fechaHoyISO();
  const hoyDia = diaSemanaHoy();

  const [subvista, setSubvista] = useState<'plan' | 'diario'>('plan');
  const [diaSeleccionado, setDiaSeleccionado] = useState<number>(hoyDia);
  const [overridesOpciones, setOverridesOpciones] = useState<Record<string, number>>({});
  const [modalListaSuper, setModalListaSuper] = useState(false);
  const [avisoToast, setAvisoToast] = useState<string | null>(null);

  // Estado para registro en diario
  const [modalAgregarAlimento, setModalAgregarAlimento] = useState(false);
  const [momentoRegistro, setMomentoRegistro] = useState<ComidaRegistrada['momento']>('comida');
  const [busquedaAlimento, setBusquedaAlimento] = useState('');
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const [alimentoSeleccionado, setAlimentoSeleccionado] = useState<Alimento | null>(null);
  const [multiplicador, setMultiplicador] = useState<number>(1);

  // Modal nuevo alimento propio
  const [modalNuevoAlimento, setModalNuevoAlimento] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevaPorcionG, setNuevaPorcionG] = useState('100');
  const [nuevaEtiqueta, setNuevaEtiqueta] = useState('100 g');
  const [nuevasKcal, setNuevasKcal] = useState('');
  const [nuevaProt, setNuevaProt] = useState('');
  const [nuevosCarbs, setNuevosCarbs] = useState('');
  const [nuevasGrasas, setNuevasGrasas] = useState('');

  const planGuardado = useLiveQuery(() => db.planNutricional.get('plan-actual'), []);
  const plantillas = useLiveQuery(() => db.plantillas.orderBy('diaSemana').toArray(), []) ?? [];
  const alimentos = useLiveQuery(() => db.alimentos.toArray(), []) ?? [];
  const comidasHoy =
    useLiveQuery(() => db.comidas.where('fechaISO').equals(hoyISO).toArray(), [hoyISO]) ?? [];

  const planActivo = useMemo(
    () => planGuardado ?? calcularPlanNutricionalInicial(perfil),
    [planGuardado, perfil],
  );

  const restriccionesActivas = perfil.restriccionesAlimentarias ?? [];
  const restriccionesTexto = perfil.restriccionesPersonalizadas ?? [];
  const totalRestricciones = restriccionesActivas.length + restriccionesTexto.length;
  const [mostrarPanelRestricciones, setMostrarPanelRestricciones] = useState(false);
  const [nuevaRestriccionTexto, setNuevaRestriccionTexto] = useState('');
  const [ocultarIncompatibles, setOcultarIncompatibles] = useState(true);
  const planSectionRef = useRef<HTMLDivElement>(null);

  const configObjetivo = obtenerConfigObjetivo(perfil.objetivo);
  const estrategiaObjetivo = obtenerEstrategiaNutricionalObjetivo(
    perfil.objetivo,
    restriccionesActivas,
    restriccionesTexto,
  );
  const ajustePct =
    planActivo.ajusteCaloricoPorcentaje ??
    perfil.ajusteCaloricoPorcentaje ??
    (configObjetivo.tipoAjuste === 'deficit'
      ? -perfil.deficitPorcentaje
      : configObjetivo.ajusteDefaultPct);

  const planSemanal = useMemo(
    () =>
      generarPlanAlimentacionSemanal(
        planActivo,
        perfil.objetivo,
        plantillas,
        overridesOpciones,
        restriccionesActivas,
        restriccionesTexto,
      ),
    [
      planActivo,
      perfil.objetivo,
      plantillas,
      overridesOpciones,
      restriccionesActivas,
      restriccionesTexto,
    ],
  );

  const diaPlanActivo =
    planSemanal.find((d) => d.diaSemana === diaSeleccionado) ?? planSemanal[0];

  const diaPlanHoy = planSemanal.find((d) => d.diaSemana === hoyDia) ?? planSemanal[0];
  const metaHoy = diaPlanHoy?.objetivoMacros ?? planActivo.diaEntreno;

  const listaSuper = useMemo(() => generarListaSuperSemanal(planSemanal), [planSemanal]);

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

  const mostrarToast = (texto: string) => {
    setAvisoToast(texto);
    window.setTimeout(() => setAvisoToast(null), 2400);
  };

  const handleCambiarObjetivo = async (nuevoObjetivo: ObjetivoPrograma) => {
    const cfg = obtenerConfigObjetivo(nuevoObjetivo);
    const actualizado: PerfilUsuario = {
      ...perfil,
      objetivo: nuevoObjetivo,
      proteinaPorKg: cfg.proteinaDefaultGKg,
      deficitPorcentaje: cfg.tipoAjuste === 'deficit' ? Math.abs(cfg.ajusteDefaultPct) : 0,
      ajusteCaloricoPorcentaje: cfg.ajusteDefaultPct,
      actualizadoEn: new Date().toISOString(),
    };
    const nuevoPlan = calcularPlanNutricionalInicial(actualizado);

    await db.transaction('rw', db.perfil, db.planNutricional, async () => {
      await db.perfil.put(actualizado);
      await db.planNutricional.put(nuevoPlan);
    });

    setOverridesOpciones({});
    mostrarToast(`Menú recalculado para ${cfg.titulo}`);
  };

  const handleToggleRestriccion = async (id: RestriccionAlimentaria) => {
    const actuales = perfil.restriccionesAlimentarias ?? [];
    const nuevas = actuales.includes(id)
      ? actuales.filter((r) => r !== id)
      : [...actuales, id];

    await db.perfil.update(perfil.id, {
      restriccionesAlimentarias: nuevas,
      actualizadoEn: new Date().toISOString(),
    });
    setOverridesOpciones({});
    mostrarToast(
      nuevas.includes(id)
        ? `Restricción activada: ${RESTRICCIONES_ALIMENTARIAS[id].tituloCorto}`
        : `Restricción desactivada: ${RESTRICCIONES_ALIMENTARIAS[id].tituloCorto}`,
    );
  };

  const handleAgregarRestriccionTexto = async () => {
    const entradas = nuevaRestriccionTexto
      .split(/[,;]+/)
      .map((item) => item.trim())
      .filter((item) => item.length >= 2);
    if (entradas.length === 0) return;

    const actuales = perfil.restriccionesPersonalizadas ?? [];
    const existentesNorm = new Set(actuales.map((item) => normalizarTextoFiltro(item)));
    const agregadas: string[] = [];

    for (const entrada of entradas) {
      const norm = normalizarTextoFiltro(entrada);
      if (norm.length < 2 || existentesNorm.has(norm)) continue;
      existentesNorm.add(norm);
      agregadas.push(entrada);
    }

    if (agregadas.length === 0) {
      setNuevaRestriccionTexto('');
      return;
    }

    await db.perfil.update(perfil.id, {
      restriccionesPersonalizadas: [...actuales, ...agregadas],
      actualizadoEn: new Date().toISOString(),
    });
    setNuevaRestriccionTexto('');
    setOverridesOpciones({});
    mostrarToast(`Restricción agregada: ${agregadas.join(', ')}`);
  };

  const handleEliminarRestriccionTexto = async (valor: string) => {
    const actuales = perfil.restriccionesPersonalizadas ?? [];
    const nuevas = actuales.filter((item) => item !== valor);
    await db.perfil.update(perfil.id, {
      restriccionesPersonalizadas: nuevas,
      actualizadoEn: new Date().toISOString(),
    });
    setOverridesOpciones({});
    mostrarToast(`Restricción eliminada: ${valor}`);
  };

  const handleAplicarYGenerarDieta = async () => {
    if (nuevaRestriccionTexto.trim().length >= 2) {
      await handleAgregarRestriccionTexto();
    }
    setMostrarPanelRestricciones(false);
    setSubvista('plan');
    mostrarToast('Dieta semanal generada con tus restricciones activas');
    window.setTimeout(() => {
      planSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }, 80);
  };

  const handleRegenerarMenuSemanal = () => {
    const nuevosOverrides: Record<string, number> = {};
    for (const dia of planSemanal) {
      for (const comida of dia.comidas) {
        const clave = `${dia.diaSemana}-${comida.momento}`;
        nuevosOverrides[clave] = (comida.opcionIndice + 1) % comida.totalOpciones;
      }
    }
    setOverridesOpciones(nuevosOverrides);
    setMostrarPanelRestricciones(false);
    setSubvista('plan');
    mostrarToast('Nueva combinación semanal generada con tus filtros');
  };

  const handleRotarPlatillo = (diaSemana: number, comida: ComidaPlanificada) => {
    const clave = `${diaSemana}-${comida.momento}`;
    setOverridesOpciones((prev) => ({
      ...prev,
      [clave]: (comida.opcionIndice + 1) % comida.totalOpciones,
    }));
  };

  const handleRegistrarComidaDelPlan = async (comida: ComidaPlanificada) => {
    await db.comidas.put({
      id: generarId('com'),
      fechaISO: hoyISO,
      momento: comida.momento,
      alimentoId: comida.id,
      nombreAlimento: comida.nombrePlatillo,
      multiplicador: 1,
      calorias: Math.round(comida.calorias),
      proteinaG: Math.round(comida.proteinaG),
      carbohidratosG: Math.round(comida.carbohidratosG),
      grasasG: Math.round(comida.grasasG),
    });
    mostrarToast(`Registrado en tu diario de hoy: ${comida.etiquetaMomento}`);
  };

  const handleToggleFavorito = async (alimento: Alimento) => {
    await db.alimentos.update(alimento.id, {esFavorito: !alimento.esFavorito});
  };

  const handleRegistrarAlimento = async () => {
    if (!alimentoSeleccionado || multiplicador <= 0) return;
    await db.comidas.put({
      id: generarId('com'),
      fechaISO: hoyISO,
      momento: momentoRegistro,
      alimentoId: alimentoSeleccionado.id,
      nombreAlimento: alimentoSeleccionado.nombre,
      multiplicador,
      calorias: Math.round(alimentoSeleccionado.calorias * multiplicador),
      proteinaG: Math.round(alimentoSeleccionado.proteinaG * multiplicador),
      carbohidratosG: Math.round(alimentoSeleccionado.carbohidratosG * multiplicador),
      grasasG: Math.round(alimentoSeleccionado.grasasG * multiplicador),
    });
    setAlimentoSeleccionado(null);
    setMultiplicador(1);
    setModalAgregarAlimento(false);
    mostrarToast('Alimento registrado en hoy');
  };

  const handleEliminarRegistro = async (id: string) => {
    await db.comidas.delete(id);
  };

  const handleCrearAlimento = async (e: FormEvent) => {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    const p = Math.max(0, parseFloat(nuevaProt) || 0);
    const c = Math.max(0, parseFloat(nuevosCarbs) || 0);
    const g = Math.max(0, parseFloat(nuevasGrasas) || 0);
    const kcalCalc = Math.round(p * 4 + c * 4 + g * 9);
    const kcal = Math.max(0, parseInt(nuevasKcal, 10) || kcalCalc);

    const nuevo: Alimento = {
      id: generarId('ali-custom'),
      nombre: nuevoNombre.trim(),
      porcionG: Math.max(1, parseFloat(nuevaPorcionG) || 100),
      unidadEtiqueta: nuevaEtiqueta.trim() || `${nuevaPorcionG} g`,
      categoria: 'otro',
      calorias: kcal,
      proteinaG: p,
      carbohidratosG: c,
      grasasG: g,
      esFavorito: true,
    };

    await db.alimentos.put(nuevo);
    setNuevoNombre('');
    setNuevasKcal('');
    setNuevaProt('');
    setNuevosCarbs('');
    setNuevasGrasas('');
    setModalNuevoAlimento(false);
    mostrarToast('Alimento guardado en tu catálogo');
  };

  const alimentosFiltrados = useMemo(() => {
    const q = busquedaAlimento.trim().toLowerCase();
    return alimentos
      .filter((a) => {
        if (soloFavoritos && !a.esFavorito) return false;
        if (ocultarIncompatibles) {
          if (
            restriccionesActivas.length > 0 &&
            (a.incompatibleCon ?? []).some((r) => restriccionesActivas.includes(r))
          ) {
            return false;
          }
          if (
            restriccionesTexto.length > 0 &&
            textoCoincideConRestriccion(a.nombre, restriccionesTexto)
          ) {
            return false;
          }
        }
        if (!q) return true;
        return a.nombre.toLowerCase().includes(q);
      })
      .sort((a, b) => Number(b.esFavorito) - Number(a.esFavorito) || a.nombre.localeCompare(b.nombre));
  }, [
    alimentos,
    busquedaAlimento,
    soloFavoritos,
    ocultarIncompatibles,
    restriccionesActivas,
    restriccionesTexto,
  ]);

  const categoriasSuper: ('Proteínas' | 'Carbohidratos' | 'Grasas saludables' | 'Frutas y verduras')[] = [
    'Proteínas',
    'Carbohidratos',
    'Grasas saludables',
    'Frutas y verduras',
  ];

  return (
    <div className="space-y-6">
      {/* Encabezado y selector de subvista */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-[#9CA3AF]">
            {configObjetivo.titulo.toUpperCase()} · {formatearEtiquetaAjusteCalorico(ajustePct)}
          </p>
          <h1 className="font-display mt-0.5 text-3xl font-bold text-[#F4F5F7] sm:text-4xl">
            Plan de Alimentación y Diario
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-[#262A36] bg-[#13151B] p-1">
          <button
            type="button"
            onClick={() => setSubvista('plan')}
            className={`min-h-[40px] whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              subvista === 'plan'
                ? 'bg-amber-500 text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-[#F4F5F7]'
            }`}
          >
            Plan semanal
          </button>
          <button
            type="button"
            onClick={() => setSubvista('diario')}
            className={`min-h-[40px] whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              subvista === 'diario'
                ? 'bg-amber-500 text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-[#F4F5F7]'
            }`}
          >
            Diario de hoy ({comidasHoy.length})
          </button>
        </div>
      </div>

      {/* Confirmación temporal */}
      {avisoToast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-[#1B1E27] px-4 py-2.5 text-xs font-medium text-amber-300"
        >
          <Check className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{avisoToast}</span>
        </div>
      )}

      {/* Selector rápido de objetivo y restricciones digestivas/salud */}
      <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#F4F5F7]">
              Menú regional México ·{' '}
              <span className="text-amber-400">{configObjetivo.titulo}</span>
            </p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">{estrategiaObjetivo.resumen}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMostrarPanelRestricciones((prev) => !prev)}
              className={`min-h-[42px] whitespace-nowrap rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                totalRestricciones > 0 || mostrarPanelRestricciones
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-[#262A36] bg-[#1B1E27] text-[#F4F5F7] hover:border-amber-500/50'
              }`}
            >
              Restricciones ({totalRestricciones})
            </button>
            {subvista === 'plan' && (
              <>
                <button
                  type="button"
                  onClick={handleRegenerarMenuSemanal}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#262A36] bg-[#1B1E27] px-3.5 text-xs font-semibold text-[#F4F5F7] hover:border-amber-500/50"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                  Generar otro menú
                </button>
                <button
                  type="button"
                  onClick={() => setModalListaSuper(true)}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#262A36] bg-[#1B1E27] px-3.5 text-xs font-semibold text-[#F4F5F7] hover:border-amber-500/50"
                >
                  <ShoppingBasket className="h-4 w-4 text-amber-400" />
                  Lista de súper
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {LISTA_OBJETIVOS_PROGRAMA.map((op) => {
            const activo = perfil.objetivo === op.id;
            return (
              <button
                key={op.id}
                type="button"
                onClick={() => handleCambiarObjetivo(op.id)}
                className={`min-h-[38px] whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  activo
                    ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                    : 'border-[#262A36] bg-[#0A0B0E] text-[#9CA3AF] hover:border-[#3B4152] hover:text-[#F4F5F7]'
                }`}
              >
                {op.tituloCorto}
              </button>
            );
          })}
        </div>

        {totalRestricciones > 0 && !mostrarPanelRestricciones && (
          <p className="mt-3 text-xs text-[#9CA3AF]">
            Filtros digestivos / salud activos:{' '}
            <span className="font-medium text-amber-300">
              {[
                ...restriccionesActivas
                  .map((r) => RESTRICCIONES_ALIMENTARIAS[r]?.tituloCorto)
                  .filter(Boolean),
                ...restriccionesTexto,
              ].join(' · ')}
            </span>
          </p>
        )}

        {mostrarPanelRestricciones && (
          <div className="mt-4 border-t border-[#262A36] pt-4">
            <p className="text-xs font-semibold text-[#F4F5F7]">
              Adapta tu dieta a problemas digestivos o condiciones de salud
            </p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Al activar o escribir una restricción, el menú semanal, el catálogo diario y la lista
              de súper excluyen de inmediato los alimentos incompatibles.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {LISTA_RESTRICCIONES_ALIMENTARIAS.map((rest) => {
                const activa = restriccionesActivas.includes(rest.id);
                return (
                  <button
                    key={rest.id}
                    type="button"
                    onClick={() => handleToggleRestriccion(rest.id)}
                    className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
                      activa
                        ? 'border-amber-500 bg-amber-500/15'
                        : 'border-[#262A36] bg-[#0A0B0E] hover:border-[#3B4152]'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold ${
                        activa ? 'text-amber-300' : 'text-[#F4F5F7]'
                      }`}
                    >
                      {rest.titulo}
                    </span>
                    <span className="mt-0.5 text-[11px] leading-snug text-[#9CA3AF]">
                      {rest.descripcion}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Restricción libre por texto */}
            <div className="mt-4 border-t border-[#262A36] pt-4">
              <label className="block text-xs font-semibold text-[#F4F5F7]">
                Añadir restricción por texto (alimento, alergia o ingrediente)
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={nuevaRestriccionTexto}
                  onChange={(e) => setNuevaRestriccionTexto(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAgregarRestriccionTexto();
                    }
                  }}
                  placeholder="Ej. sin huevo, aguacate, plátano, cilantro..."
                  className="min-h-[44px] flex-1 rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAgregarRestriccionTexto()}
                  disabled={nuevaRestriccionTexto.trim().length < 2}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                  Agregar
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#6B7280]">
                Separa con comas para agregar varias a la vez. Toca una restricción agregada para
                quitarla.
              </p>

              {restriccionesTexto.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {restriccionesTexto.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => void handleEliminarRestriccionTexto(item)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-amber-500/60 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 transition-colors hover:border-red-400/60 hover:bg-red-500/15 hover:text-red-200"
                      aria-label={`Quitar restricción ${item}`}
                    >
                      <span>{item}</span>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-[#262A36] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-[#6B7280]">
                Orientación general basada en alimentos regionales de México; en diagnósticos
                médicos activos valida tus porciones con un médico o nutriólogo.
              </p>
              <button
                type="button"
                onClick={() => void handleAplicarYGenerarDieta()}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-5 text-xs font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98]"
              >
                <Check className="h-4 w-4 stroke-[2.75]" />
                Aplicar y ver dieta
              </button>
            </div>
          </div>
        )}
      </section>

      {subvista === 'plan' ? (
        <div ref={planSectionRef} className="space-y-5">
          {/* Selector de día Lun-Dom */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {planSemanal.map((dia) => {
              const activo = dia.diaSemana === diaSeleccionado;
              return (
                <button
                  key={dia.diaSemana}
                  type="button"
                  onClick={() => setDiaSeleccionado(dia.diaSemana)}
                  className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border px-1 py-2 transition-colors ${
                    activo
                      ? 'border-amber-500 bg-amber-500 text-[#0A0B0E]'
                      : 'border-[#262A36] bg-[#13151B] text-[#D1D5DB] hover:border-[#3B4152]'
                  }`}
                >
                  <span className="text-xs font-bold">{DIAS_CORTOS[dia.diaSemana]}</span>
                  <span
                    className={`mt-0.5 text-[10px] font-medium ${
                      activo ? 'text-[#0A0B0E]/80' : 'text-[#9CA3AF]'
                    }`}
                  >
                    {dia.esDiaEntreno ? 'Entreno' : 'Desc.'}
                  </span>
                </button>
              );
            })}
          </div>

          {diaPlanActivo && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Columna principal: 4 comidas escaladas en gramos */}
              <div className="space-y-4 lg:col-span-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
                      {diaPlanActivo.nombreDia} · {diaPlanActivo.etiquetaEntreno}
                    </h2>
                    <p className="text-xs text-[#9CA3AF]">
                      Porciones calculadas en gramos exactos para tu peso ({perfil.pesoActualKg} kg)
                      y objetivo.
                    </p>
                  </div>
                  <p className="font-mono text-sm font-bold tabular-nums text-amber-400">
                    {diaPlanActivo.totalesPlan.calorias} kcal · P {diaPlanActivo.totalesPlan.proteinaG}g
                    · C {diaPlanActivo.totalesPlan.carbohidratosG}g · G{' '}
                    {diaPlanActivo.totalesPlan.grasasG}g
                  </p>
                </div>

                {diaPlanActivo.comidas.map((comida) => (
                  <article
                    key={comida.id}
                    className="rounded-2xl border border-[#262A36] bg-[#13151B] p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-xs text-[#9CA3AF]">
                          {comida.etiquetaMomento} · {comida.horarioSugerido} · Opción{' '}
                          {comida.opcionIndice + 1}/{comida.totalOpciones}
                        </p>
                        <h3 className="mt-0.5 text-base font-bold text-[#F4F5F7]">
                          {comida.nombrePlatillo}
                        </h3>
                      </div>

                      <div className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#D1D5DB]">
                        <span className="text-amber-400">{comida.calorias} kcal</span> · P{' '}
                        {comida.proteinaG}g · C {comida.carbohidratosG}g · G {comida.grasasG}g
                      </div>
                    </div>

                    {/* Lista de ingredientes con gramos exactos */}
                    <ul className="mt-3 divide-y divide-[#262A36] rounded-xl bg-[#0A0B0E] px-3.5 py-1">
                      {comida.ingredientes.map((ing, idx) => (
                        <li
                          key={`${comida.id}-ing-${idx}`}
                          className="flex items-center justify-between gap-3 py-2 text-xs"
                        >
                          <span className="text-[#E5E7EB]">{ing.nombre}</span>
                          <span className="shrink-0 font-mono font-semibold tabular-nums text-amber-300">
                            {ing.medidaPractica}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <p className="mt-2.5 text-xs leading-relaxed text-[#9CA3AF]">
                      {comida.notaPreparacion}
                    </p>

                    <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-[#262A36] pt-3">
                      <button
                        type="button"
                        onClick={() => handleRotarPlatillo(diaPlanActivo.diaSemana, comida)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#262A36] bg-[#1B1E27] px-3 text-xs font-semibold text-[#D1D5DB] hover:border-amber-500/50 hover:text-[#F4F5F7]"
                      >
                        <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                        Cambiar opción
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRegistrarComidaDelPlan(comida)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 text-xs font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98]"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                        Registrar en hoy
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Columna lateral: Resumen del día y pautas del objetivo */}
              <aside className="space-y-4 lg:col-span-4">
                <div className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5">
                  <p className="text-xs font-semibold text-amber-400">OBJETIVO DEL DÍA</p>
                  <h3 className="font-display mt-0.5 text-2xl font-bold text-[#F4F5F7]">
                    {diaPlanActivo.esDiaEntreno ? 'Día de Entreno' : 'Día de Descanso'}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    Ritmo esperado: {configObjetivo.metaRitmoSemanal}
                  </p>

                  <div className="mt-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-[#0A0B0E] px-3.5 py-2.5">
                      <span className="text-[#9CA3AF]">Calorías meta / menú</span>
                      <span className="font-mono font-bold tabular-nums text-amber-400">
                        {diaPlanActivo.objetivoMacros.calorias} / {diaPlanActivo.totalesPlan.calorias}{' '}
                        kcal
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#0A0B0E] px-3.5 py-2.5">
                      <span className="text-[#9CA3AF]">Proteína</span>
                      <span className="font-mono font-bold tabular-nums text-[#F4F5F7]">
                        {diaPlanActivo.objetivoMacros.proteinaG} g ({perfil.proteinaPorKg.toFixed(1)}{' '}
                        g/kg)
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#0A0B0E] px-3.5 py-2.5">
                      <span className="text-[#9CA3AF]">Carbohidratos</span>
                      <span className="font-mono font-bold tabular-nums text-[#F4F5F7]">
                        {diaPlanActivo.objetivoMacros.carbohidratosG} g
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#0A0B0E] px-3.5 py-2.5">
                      <span className="text-[#9CA3AF]">Grasas saludables</span>
                      <span className="font-mono font-bold tabular-nums text-[#F4F5F7]">
                        {diaPlanActivo.objetivoMacros.grasasG} g
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5">
                  <h3 className="font-display text-xl font-bold text-[#F4F5F7]">
                    Claves para {configObjetivo.tituloCorto}
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#D1D5DB]">
                    {estrategiaObjetivo.pautas.map((pauta, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-amber-400">0{i + 1}.</span>
                        <span>{pauta}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            </div>
          )}
        </div>
      ) : (
        /* Subvista: Diario de Hoy */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Resumen de macros consumidos vs restantes */}
          <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-[#9CA3AF]">BALANCE DE HOY · {hoyISO}</p>
                <h2 className="font-display mt-0.5 text-2xl font-bold text-[#F4F5F7]">
                  Consumido vs. Meta
                </h2>
              </div>
              <p className="font-mono text-xl font-bold tabular-nums text-amber-400">
                {Math.max(0, metaHoy.calorias - consumidoHoy.calorias)}{' '}
                <span className="text-xs font-normal text-[#9CA3AF]">kcal rest.</span>
              </p>
            </div>

            <div className="mt-4 space-y-3.5">
              {[
                {
                  label: 'Calorías',
                  actual: consumidoHoy.calorias,
                  meta: metaHoy.calorias,
                  unidad: 'kcal',
                },
                {
                  label: 'Proteína',
                  actual: consumidoHoy.proteinaG,
                  meta: metaHoy.proteinaG,
                  unidad: 'g',
                },
                {
                  label: 'Carbohidratos',
                  actual: consumidoHoy.carbohidratosG,
                  meta: metaHoy.carbohidratosG,
                  unidad: 'g',
                },
                {
                  label: 'Grasas',
                  actual: consumidoHoy.grasasG,
                  meta: metaHoy.grasasG,
                  unidad: 'g',
                },
              ].map((m) => {
                const pct = m.meta > 0 ? Math.min(100, Math.round((m.actual / m.meta) * 100)) : 0;
                const excedido = m.actual > m.meta * 1.05;
                return (
                  <div key={m.label}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-[#F4F5F7]">{m.label}</span>
                      <span className="font-mono tabular-nums text-[#D1D5DB]">
                        <strong className={excedido ? 'text-red-400' : 'text-[#F4F5F7]'}>
                          {m.actual}
                        </strong>{' '}
                        / {m.meta} {m.unidad}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#0A0B0E]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          excedido ? 'bg-red-500' : 'bg-amber-500'
                        }`}
                        style={{width: `${pct}%`}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setMomentoRegistro('comida');
                setAlimentoSeleccionado(null);
                setModalAgregarAlimento(true);
              }}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-[#0A0B0E] hover:bg-amber-400"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
              Registrar alimento
            </button>
          </section>

          {/* Comidas registradas hoy por momento */}
          <section className="space-y-3 lg:col-span-7">
            {MOMENTOS_DIARIO.map((mom) => {
              const items = comidasHoy.filter((c) => c.momento === mom.id);
              const kcalMom = items.reduce((acc, i) => acc + i.calorias, 0);
              return (
                <div
                  key={mom.id}
                  className="rounded-2xl border border-[#262A36] bg-[#13151B] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#F4F5F7]">{mom.label}</h3>
                      <p className="font-mono text-xs tabular-nums text-[#9CA3AF]">
                        {kcalMom} kcal · {items.length} registro{items.length === 1 ? '' : 's'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMomentoRegistro(mom.id);
                        setAlimentoSeleccionado(null);
                        setModalAgregarAlimento(true);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#262A36] bg-[#1B1E27] px-3 text-xs font-semibold text-[#F4F5F7] hover:border-amber-500/50"
                    >
                      <Plus className="h-3.5 w-3.5 text-amber-400" />
                      Agregar
                    </button>
                  </div>

                  {items.length > 0 && (
                    <div className="mt-3 divide-y divide-[#262A36] border-t border-[#262A36]">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm text-[#F4F5F7]">
                              {item.nombreAlimento}
                              {item.multiplicador !== 1 && (
                                <span className="ml-1.5 font-mono text-xs text-amber-400">
                                  ×{item.multiplicador}
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-xs tabular-nums text-[#9CA3AF]">
                              {item.calorias} kcal · P {item.proteinaG}g · C {item.carbohidratosG}g ·
                              G {item.grasasG}g
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleEliminarRegistro(item.id)}
                            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#1B1E27] hover:text-red-400"
                            aria-label="Eliminar registro"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* Modal: Lista de súper semanal */}
      {modalListaSuper && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setModalListaSuper(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-amber-400">
                  COMPRAS PARA 7 DÍAS · {configObjetivo.tituloCorto.toUpperCase()}
                </p>
                <h3 className="font-display mt-0.5 text-2xl font-bold text-[#F4F5F7]">
                  Lista de Súper Semanal
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalListaSuper(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {categoriasSuper.map((cat) => {
                const itemsCat = listaSuper.filter((i) => i.categoria === cat);
                if (itemsCat.length === 0) return null;
                return (
                  <div key={cat}>
                    <p className="text-xs font-semibold text-amber-400">{cat}</p>
                    <ul className="mt-1.5 divide-y divide-[#262A36] rounded-xl bg-[#0A0B0E] px-3.5">
                      {itemsCat.map((item) => (
                        <li
                          key={item.nombre}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <span className="text-[#E5E7EB]">{item.nombre}</span>
                          <span className="shrink-0 font-mono font-bold tabular-nums text-[#F4F5F7]">
                            {item.cantidadFormateada}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setModalListaSuper(false)}
              className="mt-4 min-h-[44px] w-full rounded-xl bg-amber-500 text-sm font-bold text-[#0A0B0E] hover:bg-amber-400"
            >
              Cerrar lista
            </button>
          </div>
        </div>
      )}

      {/* Modal: Agregar alimento al diario */}
      {modalAgregarAlimento && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setModalAgregarAlimento(false)}
        >
          <div
            className="flex max-h-[86vh] w-full max-w-md flex-col rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Registrar alimento
              </h3>
              <button
                type="button"
                onClick={() => setModalAgregarAlimento(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {alimentoSeleccionado ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-[#0A0B0E] p-4">
                  <p className="text-sm font-bold text-[#F4F5F7]">{alimentoSeleccionado.nombre}</p>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    Porción base: {alimentoSeleccionado.unidadEtiqueta ?? `${alimentoSeleccionado.porcionG} g`}
                  </p>
                  <p className="mt-3 font-mono text-base font-bold tabular-nums text-amber-400">
                    {Math.round(alimentoSeleccionado.calorias * multiplicador)} kcal · P{' '}
                    {Math.round(alimentoSeleccionado.proteinaG * multiplicador)}g · C{' '}
                    {Math.round(alimentoSeleccionado.carbohidratosG * multiplicador)}g · G{' '}
                    {Math.round(alimentoSeleccionado.grasasG * multiplicador)}g
                  </p>
                </div>

                <div>
                  <label className="block text-xs text-[#9CA3AF]">Cantidad de porciones</label>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {[0.5, 1, 1.5, 2].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMultiplicador(val)}
                        className={`min-h-[42px] rounded-xl border font-mono text-xs font-bold tabular-nums ${
                          multiplicador === val
                            ? 'border-amber-500 bg-amber-500 text-[#0A0B0E]'
                            : 'border-[#262A36] bg-[#0A0B0E] text-[#F4F5F7]'
                        }`}
                      >
                        ×{val}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="10"
                    value={multiplicador}
                    onChange={(e) => setMultiplicador(Math.max(0.25, parseFloat(e.target.value) || 1))}
                    className="mt-2.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAlimentoSeleccionado(null)}
                    className="min-h-[46px] rounded-xl border border-[#262A36] bg-[#1B1E27] text-sm font-semibold text-[#F4F5F7]"
                  >
                    Cambiar
                  </button>
                  <button
                    type="button"
                    onClick={handleRegistrarAlimento}
                    className="min-h-[46px] rounded-xl bg-amber-500 text-sm font-bold text-[#0A0B0E] hover:bg-amber-400"
                  >
                    Guardar en hoy
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-3 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                    <input
                      type="text"
                      value={busquedaAlimento}
                      onChange={(e) => setBusquedaAlimento(e.target.value)}
                      placeholder="Buscar pollo, arroz, huevo..."
                      className="min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] pr-3 pl-9 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSoloFavoritos((prev) => !prev)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold ${
                      soloFavoritos
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                        : 'border-[#262A36] bg-[#0A0B0E] text-[#9CA3AF]'
                    }`}
                  >
                    Favoritos
                  </button>
                </div>

                {totalRestricciones > 0 && (
                  <label className="mt-2.5 flex cursor-pointer items-center justify-between rounded-xl bg-[#0A0B0E] px-3 py-2 text-xs text-[#9CA3AF]">
                    <span>Ocultar alimentos incompatibles con mis restricciones</span>
                    <input
                      type="checkbox"
                      checked={ocultarIncompatibles}
                      onChange={(e) => setOcultarIncompatibles(e.target.checked)}
                      className="h-4 w-4 accent-amber-500"
                    />
                  </label>
                )}

                <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto">
                  {alimentosFiltrados.map((ali) => (
                    <div
                      key={ali.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setAlimentoSeleccionado(ali);
                          setMultiplicador(1);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium text-[#F4F5F7]">{ali.nombre}</p>
                        <p className="font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                          {ali.unidadEtiqueta ?? `${ali.porcionG} g`} · {ali.calorias} kcal · P{' '}
                          {ali.proteinaG}g
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFavorito(ali)}
                        className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27]"
                        aria-label="Marcar favorito"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            ali.esFavorito ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setModalAgregarAlimento(false);
                    setModalNuevoAlimento(true);
                  }}
                  className="mt-3 min-h-[44px] w-full rounded-xl border border-dashed border-[#323746] text-xs font-semibold text-[#D1D5DB] hover:border-amber-500/60 hover:text-amber-400"
                >
                  + Crear alimento personalizado
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal: Crear alimento personalizado */}
      {modalNuevoAlimento && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setModalNuevoAlimento(false)}
        >
          <form
            onSubmit={handleCrearAlimento}
            className="w-full max-w-md space-y-3.5 rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Nuevo alimento
              </h3>
              <button
                type="button"
                onClick={() => setModalNuevoAlimento(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="block text-xs text-[#9CA3AF]">
              Nombre del alimento o platillo
              <input
                type="text"
                required
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                placeholder="Ej. Quesadilla de panela en tortilla de maíz"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-sm text-[#F4F5F7]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-[#9CA3AF]">
                Porción (g)
                <input
                  type="number"
                  value={nuevaPorcionG}
                  onChange={(e) => setNuevaPorcionG(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
                />
              </label>
              <label className="block text-xs text-[#9CA3AF]">
                Etiqueta porción
                <input
                  type="text"
                  value={nuevaEtiqueta}
                  onChange={(e) => setNuevaEtiqueta(e.target.value)}
                  placeholder="Ej. 1 pieza"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-sm text-[#F4F5F7]"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="block text-xs text-[#9CA3AF]">
                Proteína (g)
                <input
                  type="number"
                  step="0.5"
                  required
                  value={nuevaProt}
                  onChange={(e) => setNuevaProt(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-2.5 font-mono text-sm tabular-nums text-[#F4F5F7]"
                />
              </label>
              <label className="block text-xs text-[#9CA3AF]">
                Carbos (g)
                <input
                  type="number"
                  step="0.5"
                  required
                  value={nuevosCarbs}
                  onChange={(e) => setNuevosCarbs(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-2.5 font-mono text-sm tabular-nums text-[#F4F5F7]"
                />
              </label>
              <label className="block text-xs text-[#9CA3AF]">
                Grasas (g)
                <input
                  type="number"
                  step="0.5"
                  required
                  value={nuevasGrasas}
                  onChange={(e) => setNuevasGrasas(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-2.5 font-mono text-sm tabular-nums text-[#F4F5F7]"
                />
              </label>
            </div>

            <label className="block text-xs text-[#9CA3AF]">
              Calorías (opcional, se calculan automáticamente si lo dejas vacío)
              <input
                type="number"
                value={nuevasKcal}
                onChange={(e) => setNuevasKcal(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
              />
            </label>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-amber-500 text-sm font-bold text-[#0A0B0E] hover:bg-amber-400"
            >
              Guardar alimento
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
