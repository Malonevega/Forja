import type {
  MacrosDiarios,
  NivelActividad,
  ObjetivoPrograma,
  PerfilUsuario,
  PlanNutricional,
} from './types';

export const LIMITES_SEGURIDAD_NUTRICION = {
  DEFICIT_MIN_INICIAL_PCT: 10,
  DEFICIT_MAX_INICIAL_PCT: 15,
  DEFICIT_MAX_ABSOLUTO_PCT: 25,
  SUPERAVIT_MAX_PCT: 15,
  PROTEINA_MIN_G_KG: 1.8,
  PROTEINA_MAX_G_KG: 2.2,
  GRASA_MIN_G_KG: 0.7,
  KCAL_MIN_HOMBRE: 1500,
  KCAL_MIN_MUJER: 1200,
} as const;

export interface ConfigObjetivoPrograma {
  id: ObjetivoPrograma;
  titulo: string;
  tituloCorto: string;
  descripcion: string;
  tipoAjuste: 'deficit' | 'superavit' | 'mantenimiento';
  ajusteDefaultPct: number; // con signo: negativo = déficit, positivo = superávit
  ajusteMinPct: number;
  ajusteMaxPct: number;
  proteinaDefaultGKg: number;
  metaRitmoSemanal: string;
  enfoqueEntrenamiento: string;
  rangoSeriesSemanal: {min: number; max: number};
}

export const OBJETIVOS_PROGRAMA: Record<ObjetivoPrograma, ConfigObjetivoPrograma> = {
  recomposicion: {
    id: 'recomposicion',
    titulo: 'Recomposición corporal',
    tituloCorto: 'Recomposición',
    descripcion: 'Ganar masa muscular y perder grasa a la vez con déficit ligero.',
    tipoAjuste: 'deficit',
    ajusteDefaultPct: -12,
    ajusteMinPct: -15,
    ajusteMaxPct: -10,
    proteinaDefaultGKg: 2.0,
    metaRitmoSemanal: '-0.25 % a -0.5 % peso/sem',
    enfoqueEntrenamiento: 'Progresión doble estricta y volumen medio-alto (10–20 series/músculo).',
    rangoSeriesSemanal: {min: 10, max: 20},
  },
  perder_grasa: {
    id: 'perder_grasa',
    titulo: 'Perder grasa',
    tituloCorto: 'Perder grasa',
    descripcion: 'Definición enfocada en reducir grasa corporal protegiendo tu masa muscular.',
    tipoAjuste: 'deficit',
    ajusteDefaultPct: -18,
    ajusteMinPct: -22,
    ajusteMaxPct: -15,
    proteinaDefaultGKg: 2.1,
    metaRitmoSemanal: '-0.5 % a -0.75 % peso/sem',
    enfoqueEntrenamiento: 'Preservar fuerza en básicos y volumen controlado (10–16 series/músculo).',
    rangoSeriesSemanal: {min: 10, max: 16},
  },
  bajar_peso: {
    id: 'bajar_peso',
    titulo: 'Bajar de peso',
    tituloCorto: 'Bajar de peso',
    descripcion: 'Descenso constante y sostenible con déficit moderado y alta saciedad.',
    tipoAjuste: 'deficit',
    ajusteDefaultPct: -16,
    ajusteMinPct: -20,
    ajusteMaxPct: -12,
    proteinaDefaultGKg: 1.9,
    metaRitmoSemanal: '-0.4 % a -0.7 % peso/sem',
    enfoqueEntrenamiento: 'Mantener fuerza base, buena recuperación y volumen moderado (10–16 series).',
    rangoSeriesSemanal: {min: 10, max: 16},
  },
  ganar_musculo: {
    id: 'ganar_musculo',
    titulo: 'Ganar músculo',
    tituloCorto: 'Ganar músculo',
    descripcion: 'Superávit calórico controlado para hipertrofia limpia sin acumular grasa excesiva.',
    tipoAjuste: 'superavit',
    ajusteDefaultPct: 8,
    ajusteMinPct: 5,
    ajusteMaxPct: 12,
    proteinaDefaultGKg: 1.9,
    metaRitmoSemanal: '+0.2 % a +0.35 % peso/sem',
    enfoqueEntrenamiento: 'Sobrecarga progresiva prioritaria y volumen alto (14–20 series/músculo).',
    rangoSeriesSemanal: {min: 14, max: 20},
  },
  mantener: {
    id: 'mantener',
    titulo: 'Mantenimiento',
    tituloCorto: 'Mantenimiento',
    descripcion: 'Estabilizar peso corporal mientras mejoras fuerza y rendimiento en el gimnasio.',
    tipoAjuste: 'mantenimiento',
    ajusteDefaultPct: 0,
    ajusteMinPct: 0,
    ajusteMaxPct: 0,
    proteinaDefaultGKg: 1.8,
    metaRitmoSemanal: 'Peso estable (±0.1 %/sem)',
    enfoqueEntrenamiento: 'Consolidar cargas y técnica con volumen equilibrado (12–18 series/músculo).',
    rangoSeriesSemanal: {min: 12, max: 18},
  },
};

export const LISTA_OBJETIVOS_PROGRAMA: ConfigObjetivoPrograma[] = [
  OBJETIVOS_PROGRAMA.recomposicion,
  OBJETIVOS_PROGRAMA.perder_grasa,
  OBJETIVOS_PROGRAMA.bajar_peso,
  OBJETIVOS_PROGRAMA.ganar_musculo,
  OBJETIVOS_PROGRAMA.mantener,
];

export function obtenerConfigObjetivo(objetivo?: ObjetivoPrograma): ConfigObjetivoPrograma {
  if (!objetivo || !(objetivo in OBJETIVOS_PROGRAMA)) {
    return OBJETIVOS_PROGRAMA.recomposicion;
  }
  return OBJETIVOS_PROGRAMA[objetivo];
}

const FACTORES_ACTIVIDAD: Record<NivelActividad, number> = {
  oficina_gym: 1.55,
  moderado_gym: 1.62,
  activo_gym: 1.72,
};

/**
 * Tasa Metabólica Basal usando ecuación de Mifflin-St Jeor.
 */
export function calcularTMB(
  perfil: Pick<PerfilUsuario, 'pesoActualKg' | 'estaturaCm' | 'edad' | 'sexo'>,
): number {
  const base = 10 * perfil.pesoActualKg + 6.25 * perfil.estaturaCm - 5 * perfil.edad;
  const ajusteSexo = perfil.sexo === 'masculino' ? 5 : -161;
  return Math.round(base + ajusteSexo);
}

/**
 * Calorías estimadas de mantenimiento (TDEE) según actividad diaria + 5 días de gimnasio.
 */
export function calcularMantenimiento(
  perfil: Pick<PerfilUsuario, 'pesoActualKg' | 'estaturaCm' | 'edad' | 'sexo' | 'nivelActividad'>,
): number {
  const tmb = calcularTMB(perfil);
  const factor = FACTORES_ACTIVIDAD[perfil.nivelActividad] ?? 1.55;
  return Math.round(tmb * factor);
}

export interface ResultadoValidacionCalorica {
  esSeguro: boolean;
  caloriasAjustadas: number;
  deficitRealPct: number;
  alerta?: string;
}

/**
 * Evalúa y aplica límites de seguridad deterministas sobre cualquier objetivo calórico.
 * Nunca permite déficits > 25% ni calorías por debajo del piso fisiológico mínimo.
 */
export function validarLimitesSeguridadCalorica(
  caloriasPropuestas: number,
  mantenimientoKcal: number,
  sexo: PerfilUsuario['sexo'],
): ResultadoValidacionCalorica {
  const pisoSexo =
    sexo === 'masculino'
      ? LIMITES_SEGURIDAD_NUTRICION.KCAL_MIN_HOMBRE
      : LIMITES_SEGURIDAD_NUTRICION.KCAL_MIN_MUJER;

  const pisoPorDeficit = Math.round(
    mantenimientoKcal * (1 - LIMITES_SEGURIDAD_NUTRICION.DEFICIT_MAX_ABSOLUTO_PCT / 100),
  );
  const minimoSeguro = Math.max(pisoSexo, pisoPorDeficit);

  if (caloriasPropuestas < minimoSeguro) {
    const deficitAjustado = Number(
      (((mantenimientoKcal - minimoSeguro) / mantenimientoKcal) * 100).toFixed(1),
    );
    return {
      esSeguro: false,
      caloriasAjustadas: minimoSeguro,
      deficitRealPct: Math.max(0, deficitAjustado),
      alerta: `Límite de seguridad aplicado: las calorías se ajustaron al mínimo seguro de ${minimoSeguro} kcal (déficit máximo 25 %).`,
    };
  }

  const deficitRealPct = Number(
    (((mantenimientoKcal - caloriasPropuestas) / mantenimientoKcal) * 100).toFixed(1),
  );

  return {
    esSeguro: true,
    caloriasAjustadas: Math.round(caloriasPropuestas),
    deficitRealPct: Math.max(0, deficitRealPct),
  };
}

function distribuirMacros(
  caloriasObjetivo: number,
  pesoKg: number,
  proteinaPorKg: number,
  grasaPorKg: number,
  comidasSugeridas: number,
): MacrosDiarios {
  const proteinaClamp = Math.min(
    LIMITES_SEGURIDAD_NUTRICION.PROTEINA_MAX_G_KG,
    Math.max(LIMITES_SEGURIDAD_NUTRICION.PROTEINA_MIN_G_KG, proteinaPorKg),
  );
  const grasaClamp = Math.max(LIMITES_SEGURIDAD_NUTRICION.GRASA_MIN_G_KG, grasaPorKg);

  const proteinaG = Math.round(pesoKg * proteinaClamp);
  const grasasG = Math.round(pesoKg * grasaClamp);
  const kcalProteinaYGrasa = proteinaG * 4 + grasasG * 9;
  const kcalRestantes = Math.max(0, caloriasObjetivo - kcalProteinaYGrasa);
  const carbohidratosG = Math.round(kcalRestantes / 4);
  const caloriasReales = proteinaG * 4 + grasasG * 9 + carbohidratosG * 4;

  return {
    calorias: caloriasReales,
    proteinaG,
    carbohidratosG,
    grasasG,
    proteinaPorComidaG: Math.round(proteinaG / comidasSugeridas),
    comidasSugeridas,
  };
}

export function formatearEtiquetaAjusteCalorico(ajustePct: number): string {
  if (ajustePct < 0) return `Déficit ${Math.abs(ajustePct).toFixed(ajustePct % 1 === 0 ? 0 : 1)} %`;
  if (ajustePct > 0) return `Superávit +${ajustePct.toFixed(ajustePct % 1 === 0 ? 0 : 1)} %`;
  return 'Mantenimiento (0 %)';
}

/**
 * Calcula el plan nutricional según el objetivo del programa elegido por el usuario:
 * - Recomposición / Perder grasa / Bajar de peso: déficit seguro (nunca > 25 %).
 * - Ganar músculo: superávit controlado (+5 % a +12 %).
 * - Mantenimiento: calorías de equilibrio (0 %).
 * En todos los casos asigna más carbohidratos en días de entreno (Lun–Vie) que en descanso (Sáb–Dom).
 */
export function calcularPlanNutricionalInicial(
  perfil: Pick<
    PerfilUsuario,
    'pesoActualKg' | 'estaturaCm' | 'edad' | 'sexo' | 'nivelActividad' | 'proteinaPorKg' | 'deficitPorcentaje'
  > & {
    objetivo?: ObjetivoPrograma;
    ajusteCaloricoPorcentaje?: number;
  },
): PlanNutricional {
  const objetivo: ObjetivoPrograma = perfil.objetivo ?? 'recomposicion';
  const config = obtenerConfigObjetivo(objetivo);
  const tmb = calcularTMB(perfil);
  const mantenimientoKcal = calcularMantenimiento(perfil);

  let ajusteSolicitadoPct: number;
  if (config.tipoAjuste === 'mantenimiento') {
    ajusteSolicitadoPct = 0;
  } else if (config.tipoAjuste === 'superavit') {
    const raw =
      perfil.ajusteCaloricoPorcentaje !== undefined && perfil.ajusteCaloricoPorcentaje > 0
        ? perfil.ajusteCaloricoPorcentaje
        : config.ajusteDefaultPct;
    ajusteSolicitadoPct = Math.min(LIMITES_SEGURIDAD_NUTRICION.SUPERAVIT_MAX_PCT, Math.max(0, raw));
  } else {
    const magnitud =
      perfil.ajusteCaloricoPorcentaje !== undefined && perfil.ajusteCaloricoPorcentaje < 0
        ? Math.abs(perfil.ajusteCaloricoPorcentaje)
        : perfil.deficitPorcentaje;
    const clamped = Math.min(
      LIMITES_SEGURIDAD_NUTRICION.DEFICIT_MAX_ABSOLUTO_PCT,
      Math.max(0, magnitud),
    );
    ajusteSolicitadoPct = -clamped;
  }

  const kcalPromedioSolicitado = Math.round(mantenimientoKcal * (1 + ajusteSolicitadoPct / 100));
  const validacion = validarLimitesSeguridadCalorica(
    kcalPromedioSolicitado,
    mantenimientoKcal,
    perfil.sexo,
  );

  // Ciclado suave: 5 días de entreno (+80 kcal sobre promedio) y 2 días de descanso (-200 kcal),
  // manteniendo el promedio calórico semanal.
  const kcalEntrenoBase = validacion.caloriasAjustadas + 80;
  const kcalDescansoBase = validacion.caloriasAjustadas - 200;

  const validacionDescanso = validarLimitesSeguridadCalorica(
    kcalDescansoBase,
    mantenimientoKcal,
    perfil.sexo,
  );

  const grasaEntrenoGKg = config.tipoAjuste === 'superavit' ? 0.85 : 0.75;
  const grasaDescansoGKg = config.tipoAjuste === 'superavit' ? 0.95 : 0.85;

  const diaEntreno = distribuirMacros(
    kcalEntrenoBase,
    perfil.pesoActualKg,
    perfil.proteinaPorKg,
    grasaEntrenoGKg,
    4,
  );
  const diaDescanso = distribuirMacros(
    validacionDescanso.caloriasAjustadas,
    perfil.pesoActualKg,
    perfil.proteinaPorKg,
    grasaDescansoGKg,
    4,
  );

  const ajusteRealPct = Number(
    (((validacion.caloriasAjustadas - mantenimientoKcal) / mantenimientoKcal) * 100).toFixed(1),
  );

  return {
    id: 'plan-actual',
    actualizadoEn: new Date().toISOString(),
    objetivo,
    tmb,
    mantenimientoKcal,
    deficitPorcentaje: validacion.deficitRealPct,
    ajusteCaloricoPorcentaje: ajusteRealPct,
    metaRitmoSemanal: config.metaRitmoSemanal,
    diaEntreno,
    diaDescanso,
    alertaSeguridad: validacion.alerta ?? validacionDescanso.alerta,
  };
}
