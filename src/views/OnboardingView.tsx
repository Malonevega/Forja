import {AlertTriangle, ArrowRight, Check, Plus, X} from 'lucide-react';
import {type FormEvent, useMemo, useState} from 'react';
import {db, fechaHoyISO, generarId} from '../data/db';
import {
  LISTA_RESTRICCIONES_ALIMENTARIAS,
  normalizarTextoFiltro,
} from '../domain/mealPlanGenerator';
import {
  calcularPlanNutricionalInicial,
  formatearEtiquetaAjusteCalorico,
  LISTA_OBJETIVOS_PROGRAMA,
  obtenerConfigObjetivo,
} from '../domain/nutritionCalculator';
import type {
  NivelActividad,
  ObjetivoPrograma,
  PerfilUsuario,
  RestriccionAlimentaria,
  Sexo,
} from '../domain/types';

interface OnboardingViewProps {
  perfilExistente?: PerfilUsuario;
  onCompletado: () => void;
}

export function OnboardingView({perfilExistente, onCompletado}: OnboardingViewProps) {
  const objetivoInicial: ObjetivoPrograma = perfilExistente?.objetivo ?? 'recomposicion';
  const configInicial = obtenerConfigObjetivo(objetivoInicial);

  const ajusteInicial =
    perfilExistente?.ajusteCaloricoPorcentaje !== undefined
      ? perfilExistente.ajusteCaloricoPorcentaje
      : configInicial.tipoAjuste === 'deficit'
        ? -(perfilExistente?.deficitPorcentaje ?? Math.abs(configInicial.ajusteDefaultPct))
        : configInicial.ajusteDefaultPct;

  const [nombre, setNombre] = useState(perfilExistente?.nombre ?? '');
  const [sexo, setSexo] = useState<Sexo>(perfilExistente?.sexo ?? 'masculino');
  const [edad, setEdad] = useState(String(perfilExistente?.edad ?? 29));
  const [estaturaCm, setEstaturaCm] = useState(String(perfilExistente?.estaturaCm ?? 176));
  const [pesoKg, setPesoKg] = useState(String(perfilExistente?.pesoActualKg ?? 80));
  const [cinturaCm, setCinturaCm] = useState(String(perfilExistente?.cinturaCm ?? 86));
  const [porcentajeGrasa, setPorcentajeGrasa] = useState(
    perfilExistente?.porcentajeGrasa ? String(perfilExistente.porcentajeGrasa) : '',
  );
  const [nivelActividad, setNivelActividad] = useState<NivelActividad>(
    perfilExistente?.nivelActividad ?? 'oficina_gym',
  );
  const [objetivo, setObjetivo] = useState<ObjetivoPrograma>(objetivoInicial);
  const [restricciones, setRestricciones] = useState<RestriccionAlimentaria[]>(
    perfilExistente?.restriccionesAlimentarias ?? [],
  );
  const [restriccionesTexto, setRestriccionesTexto] = useState<string[]>(
    perfilExistente?.restriccionesPersonalizadas ?? [],
  );
  const [textoRestriccion, setTextoRestriccion] = useState('');
  const [proteinaPorKg, setProteinaPorKg] = useState(
    perfilExistente?.proteinaPorKg ?? configInicial.proteinaDefaultGKg,
  );
  const [ajusteCaloricoPct, setAjusteCaloricoPct] = useState<number>(ajusteInicial);
  const [lesionesOMolestias, setLesionesOMolestias] = useState(
    perfilExistente?.lesionesOMolestias ?? '',
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleRestriccion = (id: RestriccionAlimentaria) => {
    setRestricciones((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const agregarRestriccionTexto = () => {
    const entradas = textoRestriccion
      .split(/[,;]+/)
      .map((item) => item.trim())
      .filter((item) => item.length >= 2);
    if (entradas.length === 0) return;

    setRestriccionesTexto((prev) => {
      const existentesNorm = new Set(prev.map((item) => normalizarTextoFiltro(item)));
      const nuevas = [...prev];
      for (const entrada of entradas) {
        const norm = normalizarTextoFiltro(entrada);
        if (norm.length < 2 || existentesNorm.has(norm)) continue;
        existentesNorm.add(norm);
        nuevas.push(entrada);
      }
      return nuevas;
    });
    setTextoRestriccion('');
  };

  const quitarRestriccionTexto = (valor: string) => {
    setRestriccionesTexto((prev) => prev.filter((item) => item !== valor));
  };

  const configObjetivo = obtenerConfigObjetivo(objetivo);

  const handleSeleccionarObjetivo = (nuevoObjetivo: ObjetivoPrograma) => {
    const cfg = obtenerConfigObjetivo(nuevoObjetivo);
    setObjetivo(nuevoObjetivo);
    setAjusteCaloricoPct(cfg.ajusteDefaultPct);
    setProteinaPorKg(cfg.proteinaDefaultGKg);
  };

  const planPreview = useMemo(() => {
    const peso = Math.max(40, parseFloat(pesoKg) || 80);
    const estatura = Math.max(130, parseFloat(estaturaCm) || 176);
    const edadNum = Math.max(16, parseInt(edad, 10) || 29);

    return calcularPlanNutricionalInicial({
      pesoActualKg: peso,
      estaturaCm: estatura,
      edad: edadNum,
      sexo,
      nivelActividad,
      objetivo,
      proteinaPorKg,
      deficitPorcentaje: ajusteCaloricoPct < 0 ? Math.abs(ajusteCaloricoPct) : 0,
      ajusteCaloricoPorcentaje: ajusteCaloricoPct,
    });
  }, [pesoKg, estaturaCm, edad, sexo, nivelActividad, objetivo, proteinaPorKg, ajusteCaloricoPct]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const pesoNum = parseFloat(pesoKg);
    const estaturaNum = parseFloat(estaturaCm);
    const edadNum = parseInt(edad, 10);
    const cinturaNum = parseFloat(cinturaCm);
    const grasaNum = porcentajeGrasa.trim() ? parseFloat(porcentajeGrasa) : undefined;

    if (!pesoNum || pesoNum < 35 || pesoNum > 250) {
      setError('Ingresa un peso válido en kilogramos (35 a 250 kg).');
      return;
    }
    if (!estaturaNum || estaturaNum < 120 || estaturaNum > 230) {
      setError('Ingresa una estatura válida en centímetros (120 a 230 cm).');
      return;
    }
    if (!edadNum || edadNum < 16 || edadNum > 90) {
      setError('Ingresa una edad válida (16 a 90 años).');
      return;
    }
    if (!cinturaNum || cinturaNum < 50 || cinturaNum > 180) {
      setError('Ingresa una medida de cintura válida en centímetros.');
      return;
    }

    setGuardando(true);
    try {
      const restriccionesFinales = [...restriccionesTexto];
      const pendientes = textoRestriccion
        .split(/[,;]+/)
        .map((item) => item.trim())
        .filter((item) => item.length >= 2);
      if (pendientes.length > 0) {
        const existentesNorm = new Set(
          restriccionesFinales.map((item) => normalizarTextoFiltro(item)),
        );
        for (const entrada of pendientes) {
          const norm = normalizarTextoFiltro(entrada);
          if (norm.length < 2 || existentesNorm.has(norm)) continue;
          existentesNorm.add(norm);
          restriccionesFinales.push(entrada);
        }
      }

      const ahora = new Date().toISOString();
      const nuevoPerfil: PerfilUsuario = {
        id: 'principal',
        nombre: nombre.trim() || 'Atleta',
        pesoInicialKg: perfilExistente?.pesoInicialKg ?? pesoNum,
        pesoActualKg: pesoNum,
        estaturaCm: estaturaNum,
        edad: edadNum,
        sexo,
        cinturaCm: cinturaNum,
        porcentajeGrasa: grasaNum && !Number.isNaN(grasaNum) ? grasaNum : undefined,
        nivelActividad,
        lesionesOMolestias: lesionesOMolestias.trim(),
        objetivo,
        restriccionesAlimentarias: restricciones,
        restriccionesPersonalizadas: restriccionesFinales,
        proteinaPorKg,
        deficitPorcentaje: ajusteCaloricoPct < 0 ? Math.abs(ajusteCaloricoPct) : 0,
        ajusteCaloricoPorcentaje: ajusteCaloricoPct,
        incrementoBarraKg: perfilExistente?.incrementoBarraKg ?? 2.5,
        incrementoMancuernaKg: perfilExistente?.incrementoMancuernaKg ?? 2,
        incrementoMaquinaKg: perfilExistente?.incrementoMaquinaKg ?? 2.5,
        sonidoTemporizador: perfilExistente?.sonidoTemporizador ?? true,
        vibracionTemporizador: perfilExistente?.vibracionTemporizador ?? true,
        recordatorioEntrenoHora: perfilExistente?.recordatorioEntrenoHora ?? '07:00',
        recordatorioPesoHora: perfilExistente?.recordatorioPesoHora ?? '06:30',
        creadoEn: perfilExistente?.creadoEn ?? ahora,
        actualizadoEn: ahora,
      };

      const plan = calcularPlanNutricionalInicial(nuevoPerfil);

      await db.transaction('rw', db.perfil, db.planNutricional, db.mediciones, async () => {
        await db.perfil.put(nuevoPerfil);
        await db.planNutricional.put(plan);

        const totalMediciones = await db.mediciones.count();
        if (totalMediciones === 0) {
          await db.mediciones.put({
            id: generarId('med'),
            fechaISO: fechaHoyISO(),
            pesoKg: pesoNum,
            cinturaCm: cinturaNum,
            notas: 'Medición inicial de onboarding',
          });
        }
      });

      onCompletado();
    } catch {
      setError('No se pudo guardar el perfil en el dispositivo. Intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0B0E] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-xs font-semibold tracking-wider text-amber-400">
            FORJA · CONFIGURACIÓN INICIAL
          </p>
          <h1 className="font-display mt-2 text-4xl font-bold tracking-tight text-[#F4F5F7] sm:text-5xl">
            Tu punto de partida y objetivo del programa
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9CA3AF]">
            Todo se guarda únicamente en tu dispositivo y funciona sin internet. Al elegir tu
            objetivo y datos biométricos, el programa ajusta automáticamente tus calorías, macros y
            enfoque semanal de volumen.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Columna de captura */}
          <div className="space-y-6 rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-7">
            {/* Cuadro de Objetivo del Programa */}
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Objetivo del programa
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Selecciona la meta principal; el cálculo nutricional y las recomendaciones del
                programa se adaptan al instante.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {LISTA_OBJETIVOS_PROGRAMA.map((op) => {
                  const seleccionado = objetivo === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => handleSeleccionarObjetivo(op.id)}
                      className={`flex min-h-[72px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-colors ${
                        seleccionado
                          ? 'border-amber-500 bg-[#1B1E27]'
                          : 'border-[#262A36] bg-[#0A0B0E] hover:border-[#3B4152]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold ${
                            seleccionado ? 'text-amber-400' : 'text-[#F4F5F7]'
                          }`}
                        >
                          {op.titulo}
                        </span>
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-[#9CA3AF]">
                          {op.ajusteDefaultPct === 0
                            ? '0 %'
                            : op.ajusteDefaultPct > 0
                              ? `+${op.ajusteDefaultPct} %`
                              : `${op.ajusteDefaultPct} %`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[#9CA3AF]">{op.descripcion}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Datos biométricos */}
            <div className="border-t border-[#262A36] pt-5">
              <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Datos personales y biométricos
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">
                    Nombre o apodo (opcional)
                  </label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. René"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">
                    Sexo (para ecuación Mifflin-St Jeor)
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(['masculino', 'femenino'] as const).map((op) => (
                      <button
                        key={op}
                        type="button"
                        onClick={() => setSexo(op)}
                        className={`min-h-[44px] rounded-xl border text-sm font-medium capitalize transition-colors ${
                          sexo === op
                            ? 'border-amber-500 bg-[#1B1E27] text-amber-400'
                            : 'border-[#262A36] bg-[#0A0B0E] text-[#9CA3AF]'
                        }`}
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">
                    Peso actual (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={pesoKg}
                    onChange={(e) => setPesoKg(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 font-mono text-sm tabular-nums text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">Estatura (cm)</label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={estaturaCm}
                    onChange={(e) => setEstaturaCm(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 font-mono text-sm tabular-nums text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">Edad (años)</label>
                  <input
                    type="number"
                    required
                    value={edad}
                    onChange={(e) => setEdad(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 font-mono text-sm tabular-nums text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">
                    Cintura al ombligo (cm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={cinturaCm}
                    onChange={(e) => setCinturaCm(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 font-mono text-sm tabular-nums text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">
                    % de grasa estimado (opcional)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={porcentajeGrasa}
                    onChange={(e) => setPorcentajeGrasa(e.target.value)}
                    placeholder="Ej. 17"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 font-mono text-sm tabular-nums text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF]">
                    Actividad diaria (además de 5 días gym)
                  </label>
                  <select
                    value={nivelActividad}
                    onChange={(e) => setNivelActividad(e.target.value as NivelActividad)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 text-sm text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                  >
                    <option value="oficina_gym">Trabajo sentado + gym 5 días</option>
                    <option value="moderado_gym">Caminata moderada + gym 5 días</option>
                    <option value="activo_gym">Trabajo de pie / activo + gym 5 días</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Ajuste fino según objetivo */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#262A36] pt-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9CA3AF]">
                    {configObjetivo.tipoAjuste === 'superavit'
                      ? 'Superávit calórico'
                      : configObjetivo.tipoAjuste === 'mantenimiento'
                        ? 'Balance calórico'
                        : 'Déficit calórico'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-amber-400">
                    {configObjetivo.tipoAjuste === 'mantenimiento'
                      ? '0 %'
                      : configObjetivo.tipoAjuste === 'superavit'
                        ? `+${ajusteCaloricoPct} %`
                        : `${Math.abs(ajusteCaloricoPct)} %`}
                  </span>
                </div>

                {configObjetivo.tipoAjuste === 'mantenimiento' ? (
                  <p className="mt-2.5 text-xs text-[#6B7280]">
                    Calorías alineadas al 100 % con tu mantenimiento estimado.
                  </p>
                ) : configObjetivo.tipoAjuste === 'superavit' ? (
                  <>
                    <input
                      type="range"
                      min={configObjetivo.ajusteMinPct}
                      max={configObjetivo.ajusteMaxPct}
                      step={1}
                      value={ajusteCaloricoPct}
                      onChange={(e) => setAjusteCaloricoPct(Number(e.target.value))}
                      className="mt-2 w-full accent-amber-500"
                    />
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Rango limpio: +{configObjetivo.ajusteMinPct} % a +{configObjetivo.ajusteMaxPct}{' '}
                      %
                    </p>
                  </>
                ) : (
                  <>
                    <input
                      type="range"
                      min={Math.abs(configObjetivo.ajusteMaxPct)}
                      max={Math.abs(configObjetivo.ajusteMinPct)}
                      step={1}
                      value={Math.abs(ajusteCaloricoPct)}
                      onChange={(e) => setAjusteCaloricoPct(-Number(e.target.value))}
                      className="mt-2 w-full accent-amber-500"
                    />
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Rango sugerido: {Math.abs(configObjetivo.ajusteMaxPct)} % a{' '}
                      {Math.abs(configObjetivo.ajusteMinPct)} % (máx. seguridad 25 %)
                    </p>
                  </>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9CA3AF]">Proteína objetivo</span>
                  <span className="font-mono font-semibold tabular-nums text-amber-400">
                    {proteinaPorKg.toFixed(1)} g/kg
                  </span>
                </div>
                <input
                  type="range"
                  min={1.8}
                  max={2.2}
                  step={0.1}
                  value={proteinaPorKg}
                  onChange={(e) => setProteinaPorKg(Number(e.target.value))}
                  className="mt-2 w-full accent-amber-500"
                />
                <p className="mt-1 text-xs text-[#6B7280]">Rango objetivo: 1.8 a 2.2 g/kg</p>
              </div>
            </div>

            {/* Restricciones digestivas o de salud */}
            <div className="border-t border-[#262A36] pt-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
                  Restricciones digestivas o de salud (opcional)
                </h2>
                <span className="text-xs text-[#9CA3AF]">Menú regional México</span>
              </div>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Marca las condiciones que apliquen para excluir ingredientes irritantes o
                incompatibles en tu plan de alimentación.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {LISTA_RESTRICCIONES_ALIMENTARIAS.map((rest) => {
                  const activa = restricciones.includes(rest.id);
                  return (
                    <button
                      key={rest.id}
                      type="button"
                      onClick={() => toggleRestriccion(rest.id)}
                      className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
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

              {/* Restricciones personalizadas por texto */}
              <div className="mt-4">
                <label className="block text-xs font-medium text-[#9CA3AF]">
                  Agregar otra restricción o alimento a evitar por texto
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={textoRestriccion}
                    onChange={(e) => setTextoRestriccion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        agregarRestriccionTexto();
                      }
                    }}
                    placeholder="Ej. huevo, aguacate, cilantro, plátano..."
                    className="min-h-[44px] flex-1 rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3.5 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={agregarRestriccionTexto}
                    disabled={textoRestriccion.trim().length < 2}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/25 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                    Agregar
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  Puedes escribir una o varias separadas por coma; el menú excluirá automáticamente
                  esos ingredientes.
                </p>

                {restriccionesTexto.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {restriccionesTexto.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => quitarRestriccionTexto(item)}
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
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF]">
                Lesiones o molestias articulares actuales (opcional)
              </label>
              <textarea
                rows={2}
                value={lesionesOMolestias}
                onChange={(e) => setLesionesOMolestias(e.target.value)}
                placeholder="Ej. Molestia leve en hombro derecho en press vertical o rodilla izquierda..."
                className="mt-1.5 w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] p-3 text-sm text-[#F4F5F7] placeholder:text-[#4B5563] focus:border-amber-500 focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {error}
              </p>
            )}
          </div>

          {/* Columna de cálculo determinista en tiempo real */}
          <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-5">
            <div>
              <p className="text-xs font-semibold text-amber-400">CÁLCULO DETERMINISTA DE PARTIDA</p>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F4F5F7]">
                {configObjetivo.titulo}
              </h2>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                {formatearEtiquetaAjusteCalorico(
                  planPreview.ajusteCaloricoPorcentaje ?? ajusteCaloricoPct,
                )}{' '}
                · Meta: {configObjetivo.metaRitmoSemanal}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 border-b border-[#262A36] pb-4">
                <div>
                  <p className="text-xs text-[#9CA3AF]">TMB estimada</p>
                  <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#F4F5F7]">
                    {planPreview.tmb}{' '}
                    <span className="text-xs font-normal text-[#9CA3AF]">kcal</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#9CA3AF]">Mantenimiento (TDEE)</p>
                  <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#F4F5F7]">
                    {planPreview.mantenimientoKcal}{' '}
                    <span className="text-xs font-normal text-[#9CA3AF]">kcal</span>
                  </p>
                </div>
              </div>

              {/* Día de Entreno */}
              <div className="mt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[#F4F5F7]">
                    Día de entreno (Lun–Vie)
                  </span>
                  <span className="font-mono text-xl font-bold tabular-nums text-amber-400">
                    {planPreview.diaEntreno.calorias} kcal
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-[#0A0B0E] p-3 text-center">
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Proteína</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                      {planPreview.diaEntreno.proteinaG} g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Carbos</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                      {planPreview.diaEntreno.carbohidratosG} g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Grasas</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                      {planPreview.diaEntreno.grasasG} g
                    </p>
                  </div>
                </div>
              </div>

              {/* Día de Descanso */}
              <div className="mt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[#F4F5F7]">
                    Día de descanso (Sáb–Dom)
                  </span>
                  <span className="font-mono text-xl font-bold tabular-nums text-[#F4F5F7]">
                    {planPreview.diaDescanso.calorias} kcal
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-[#0A0B0E] p-3 text-center">
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Proteína</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                      {planPreview.diaDescanso.proteinaG} g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Carbos</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                      {planPreview.diaDescanso.carbohidratosG} g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Grasas</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                      {planPreview.diaDescanso.grasasG} g
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-[#0A0B0E] p-3 text-xs leading-relaxed text-[#9CA3AF]">
                <p className="font-semibold text-[#D1D5DB]">Enfoque en gimnasio</p>
                <p className="mt-0.5">{configObjetivo.enfoqueEntrenamiento}</p>
                <p className="mt-2">
                  Reparto sugerido: ~{planPreview.diaEntreno.proteinaPorComidaG} g de proteína en{' '}
                  {planPreview.diaEntreno.comidasSugeridas} comidas diarias.
                </p>
              </div>

              {planPreview.alertaSeguridad && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{planPreview.alertaSeguridad}</span>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="submit"
                disabled={guardando}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-bold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50"
              >
                {perfilExistente ? (
                  <>
                    <Check className="h-4 w-4 stroke-[2.75]" />
                    Guardar cambios
                  </>
                ) : (
                  <>
                    Guardar y entrar a FORJA
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
              <p className="text-center text-xs text-[#6B7280]">
                Herramienta personal de apoyo; no sustituye valoración médica o nutricional.
              </p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
