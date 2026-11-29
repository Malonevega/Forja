import type {
  Ejercicio,
  EquipoEjercicio,
  GrupoMuscular,
  PerfilUsuario,
  PlantillaRutina,
  SerieRegistrada,
} from './types';

export type AccionProgresion = 'subir_peso' | 'subir_reps' | 'mantener' | 'bajar_ligero' | 'sin_historial';

export interface SugerenciaProgresion {
  accion: AccionProgresion;
  pesoSugeridoKg: number;
  repsSugeridas: number;
  motivo: string;
}

export interface ResumenVolumenMuscular {
  musculo: GrupoMuscular;
  seriesEfectivasSemana: number;
  sesionesPorSemana: number;
  estado: 'bajo' | 'optimo' | 'alto';
}

export interface EvaluacionFatigaSemana {
  semanaISO: string;
  ejerciciosPrincipalesConCaida: number;
  promedioDiferenciaRir: number; // rirReal - rirObjetivo (negativo = más fatigado de lo planeado)
}

export interface DiagnosticoFatiga {
  proponerDescarga: boolean;
  reduccionVolumenPct: number;
  motivos: string[];
}

/**
 * Incremento de carga según equipo y preferencias del usuario.
 */
export function obtenerIncrementoEquipo(
  equipo: EquipoEjercicio,
  perfil?: Pick<PerfilUsuario, 'incrementoBarraKg' | 'incrementoMancuernaKg' | 'incrementoMaquinaKg'>,
): number {
  const incBarra = perfil?.incrementoBarraKg ?? 2.5;
  const incMancuerna = perfil?.incrementoMancuernaKg ?? 2;
  const incMaquina = perfil?.incrementoMaquinaKg ?? 2.5;

  switch (equipo) {
    case 'Barra':
      return incBarra;
    case 'Mancuerna':
      return incMancuerna;
    case 'Polea':
    case 'Máquina':
      return incMaquina;
    case 'Peso corporal':
      return 2.5;
  }
}

/**
 * Fórmula de Epley para estimación de 1RM (referencia de tendencia).
 */
export function calcular1RMEpley(pesoKg: number, repeticiones: number): number {
  if (pesoKg <= 0 || repeticiones <= 0) return 0;
  if (repeticiones === 1) return Number(pesoKg.toFixed(1));
  return Number((pesoKg * (1 + repeticiones / 30)).toFixed(1));
}

/**
 * Motor determinista de progresión doble:
 * - Si completas el tope del rango de repeticiones en las series efectivas con el RIR objetivo (o mayor),
 *   sube el peso en el siguiente incremento disponible y reinicia objetivo en repsMin.
 * - Si no llegas al mínimo del rango en promedio, mantén el peso o baja un incremento si quedas >= 2 reps corto.
 * - En caso intermedio, mantén el peso y busca sumar repeticiones hacia repsMax.
 */
export function calcularSugerenciaProgresion(
  ultimasSeriesEfectivas: Pick<SerieRegistrada, 'pesoKg' | 'repeticiones' | 'rirReal' | 'tipo' | 'completada'>[],
  objetivo: {repsMin: number; repsMax: number; rirObjetivo: number},
  incrementoKg: number,
): SugerenciaProgresion {
  const efectivas = ultimasSeriesEfectivas.filter((s) => s.tipo === 'efectiva' && s.completada);

  if (efectivas.length === 0) {
    return {
      accion: 'sin_historial',
      pesoSugeridoKg: 0,
      repsSugeridas: objetivo.repsMin,
      motivo: 'Sin sesiones previas. Elige una carga que te deje en el RIR objetivo.',
    };
  }

  const pesoReferencia = efectivas[0].pesoKg;
  const todasEnTope = efectivas.every((s) => {
    const cumpleReps = s.repeticiones >= objetivo.repsMax;
    const cumpleRir = s.rirReal === null ? true : s.rirReal >= objetivo.rirObjetivo;
    return cumpleReps && cumpleRir;
  });

  if (todasEnTope) {
    const nuevoPeso = Number((pesoReferencia + incrementoKg).toFixed(2));
    return {
      accion: 'subir_peso',
      pesoSugeridoKg: nuevoPeso,
      repsSugeridas: objetivo.repsMin,
      motivo: `Completaste ${objetivo.repsMax} reps con RIR ${objetivo.rirObjetivo}+. Sube +${incrementoKg} kg.`,
    };
  }

  const promedioReps = efectivas.reduce((acc, s) => acc + s.repeticiones, 0) / efectivas.length;

  if (promedioReps < objetivo.repsMin - 1.5 && pesoReferencia > incrementoKg) {
    const pesoReducido = Number(Math.max(0, pesoReferencia - incrementoKg).toFixed(2));
    return {
      accion: 'bajar_ligero',
      pesoSugeridoKg: pesoReducido,
      repsSugeridas: objetivo.repsMin,
      motivo: `Quedaste por debajo de ${objetivo.repsMin} reps. Ajusta -${incrementoKg} kg para recuperar calidad.`,
    };
  }

  if (promedioReps < objetivo.repsMin) {
    return {
      accion: 'mantener',
      pesoSugeridoKg: pesoReferencia,
      repsSugeridas: objetivo.repsMin,
      motivo: `Mantén ${pesoReferencia} kg hasta consolidar al menos ${objetivo.repsMin} reps en todas las series.`,
    };
  }

  const siguienteRep = Math.min(objetivo.repsMax, Math.floor(promedioReps) + 1);
  return {
    accion: 'subir_reps',
    pesoSugeridoKg: pesoReferencia,
    repsSugeridas: siguienteRep,
    motivo: `Mantén ${pesoReferencia} kg y busca ${siguienteRep} reps controlando RIR ${objetivo.rirObjetivo}.`,
  };
}

const TODOS_LOS_MUSCULOS: GrupoMuscular[] = [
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

/**
 * Calcula las series efectivas semanales planeadas por grupo muscular principal y frecuencia semanal.
 * Usa el rango recomendado según el objetivo activo (por defecto 10 a 20 series efectivas semanales).
 */
export function calcularVolumenSemanalPorMusculo(
  plantillas: PlantillaRutina[],
  ejerciciosPorId: Record<string, Ejercicio>,
  rangoObjetivo: {min: number; max: number} = {min: 10, max: 20},
): ResumenVolumenMuscular[] {
  const seriesMap = new Map<GrupoMuscular, number>();
  const sesionesMap = new Map<GrupoMuscular, Set<number>>();

  for (const m of TODOS_LOS_MUSCULOS) {
    seriesMap.set(m, 0);
    sesionesMap.set(m, new Set());
  }

  for (const plantilla of plantillas) {
    if (plantilla.esDescanso) continue;

    for (const item of plantilla.ejercicios) {
      const ejercicio = ejerciciosPorId[item.ejercicioId];
      if (!ejercicio) continue;

      const prev = seriesMap.get(ejercicio.musculoPrincipal) ?? 0;
      seriesMap.set(ejercicio.musculoPrincipal, prev + item.seriesObjetivo);
      sesionesMap.get(ejercicio.musculoPrincipal)?.add(plantilla.diaSemana);
    }
  }

  return TODOS_LOS_MUSCULOS.map((musculo) => {
    const series = seriesMap.get(musculo) ?? 0;
    const sesiones = sesionesMap.get(musculo)?.size ?? 0;
    let estado: ResumenVolumenMuscular['estado'] = 'optimo';
    if (series < rangoObjetivo.min) estado = 'bajo';
    else if (series > rangoObjetivo.max) estado = 'alto';

    return {
      musculo,
      seriesEfectivasSemana: series,
      sesionesPorSemana: sesiones,
      estado,
    };
  });
}

/**
 * Detecta señales objetivas de fatiga acumulada para proponer semana de descarga (-40% volumen).
 */
export function detectarFatigaYDescarga(ultimasDosSemanas: EvaluacionFatigaSemana[]): DiagnosticoFatiga {
  if (ultimasDosSemanas.length < 2) {
    return {proponerDescarga: false, reduccionVolumenPct: 0, motivos: []};
  }

  const [sem1, sem2] = ultimasDosSemanas.slice(-2);
  const motivos: string[] = [];

  if (sem1.ejerciciosPrincipalesConCaida >= 2 && sem2.ejerciciosPrincipalesConCaida >= 2) {
    motivos.push(
      'Caída de fuerza estimada en 2 o más ejercicios principales durante 2 semanas consecutivas.',
    );
  }

  if (sem1.promedioDiferenciaRir <= -1 && sem2.promedioDiferenciaRir <= -1) {
    motivos.push(
      'El RIR real ha sido consistentemente menor al objetivo (esfuerzo excesivo acumulado).',
    );
  }

  return {
    proponerDescarga: motivos.length > 0,
    reduccionVolumenPct: motivos.length > 0 ? 40 : 0,
    motivos,
  };
}

/**
 * Encuentra ejercicios sustitutos seguros ante molestias articulares o equipo ocupado.
 */
export function buscarSustitutosSeguros(
  ejercicioActual: Ejercicio,
  catalogo: Ejercicio[],
  excluirIds: string[] = [],
): Ejercicio[] {
  const excluidos = new Set([ejercicioActual.id, ...excluirIds]);

  return catalogo
    .filter(
      (e) =>
        !excluidos.has(e.id) &&
        !e.evitarPorMolestia &&
        e.musculoPrincipal === ejercicioActual.musculoPrincipal,
    )
    .sort((a, b) => {
      // Priorizar mismo tipo (compuesto/aislado) y diferente equipo para aliviar articulación
      const scoreA =
        (a.tipo === ejercicioActual.tipo ? 2 : 0) + (a.equipo !== ejercicioActual.equipo ? 1 : 0);
      const scoreB =
        (b.tipo === ejercicioActual.tipo ? 2 : 0) + (b.equipo !== ejercicioActual.equipo ? 1 : 0);
      return scoreB - scoreA;
    });
}
