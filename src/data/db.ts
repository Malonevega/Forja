import Dexie, {type Table} from 'dexie';
import {calcularSugerenciaProgresion, obtenerIncrementoEquipo} from '../domain/progressionEngine';
import type {
  Alimento,
  ComidaRegistrada,
  Ejercicio,
  EjercicioSesion,
  MedicionCorporal,
  PerfilUsuario,
  PlanNutricional,
  PlantillaRutina,
  RevisionSemanal,
  SerieRegistrada,
  SesionEntrenamiento,
} from '../domain/types';
import {ALIMENTOS_SEMILLA} from './seedFoods';
import {EJERCICIOS_SEMILLA} from './seedExercises';
import {PLANTILLAS_SEMILLA} from './seedTemplates';

export class ForjaDatabase extends Dexie {
  perfil!: Table<PerfilUsuario, string>;
  planNutricional!: Table<PlanNutricional, string>;
  ejercicios!: Table<Ejercicio, string>;
  plantillas!: Table<PlantillaRutina, string>;
  sesiones!: Table<SesionEntrenamiento, string>;
  series!: Table<SerieRegistrada, string>;
  mediciones!: Table<MedicionCorporal, string>;
  alimentos!: Table<Alimento, string>;
  comidas!: Table<ComidaRegistrada, string>;
  revisiones!: Table<RevisionSemanal, string>;

  constructor() {
    super('ForjaRecompDB');
    this.version(1).stores({
      perfil: 'id',
      planNutricional: 'id',
      ejercicios: 'id, musculoPrincipal, equipo, tipo, evitarPorMolestia',
      plantillas: 'id, diaSemana',
      sesiones: 'id, fechaISO, plantillaId, estado',
      series: 'id, sesionId, ejercicioSesionId, ejercicioId, completada',
      mediciones: 'id, fechaISO',
      alimentos: 'id, nombre, esFavorito',
      comidas: 'id, fechaISO, momento',
      revisiones: 'id, semanaInicioISO, estado',
    });
  }
}

export const db = new ForjaDatabase();

/**
 * Siembra la biblioteca original, la división semanal de 5 días y los alimentos base
 * si la base local está vacía.
 */
export async function inicializarBaseDeDatos(): Promise<void> {
  const ejerciciosCount = await db.ejercicios.count();
  if (ejerciciosCount === 0) {
    await db.ejercicios.bulkPut(EJERCICIOS_SEMILLA);
  }

  const plantillasCount = await db.plantillas.count();
  if (plantillasCount === 0) {
    await db.plantillas.bulkPut(PLANTILLAS_SEMILLA);
  }

  const alimentosExistentes = await db.alimentos.toArray();
  const existentesPorId = new Map(alimentosExistentes.map((a) => [a.id, a]));
  const alimentosASincronizar = ALIMENTOS_SEMILLA.filter((semilla) => {
    const actual = existentesPorId.get(semilla.id);
    return !actual || actual.incompatibleCon === undefined;
  }).map((semilla) => {
    const actual = existentesPorId.get(semilla.id);
    return actual ? {...semilla, esFavorito: actual.esFavorito} : semilla;
  });

  if (alimentosASincronizar.length > 0) {
    await db.alimentos.bulkPut(alimentosASincronizar);
  }
}

export function generarId(prefijo: string): string {
  return `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function fechaHoyISO(): string {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diaSemanaHoy(): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const jsDay = new Date().getDay(); // 0=Dom ... 6=Sab
  return (jsDay === 0 ? 7 : jsDay) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

/**
 * Obtiene las últimas series efectivas completadas para un ejercicio específico
 * desde la sesión completada más reciente.
 */
export async function obtenerUltimasSeriesEjercicio(ejercicioId: string): Promise<SerieRegistrada[]> {
  const sesionesCompletadas = await db.sesiones
    .where('estado')
    .equals('completada')
    .reverse()
    .sortBy('iniciadaEn');

  for (const sesion of sesionesCompletadas) {
    const series = await db.series
      .where('sesionId')
      .equals(sesion.id)
      .filter((s) => s.ejercicioId === ejercicioId && s.tipo === 'efectiva' && s.completada)
      .sortBy('numeroSerie');
    if (series.length > 0) {
      return series;
    }
  }
  return [];
}

/**
 * Crea una nueva sesión de entrenamiento a partir de una plantilla, precargando peso y
 * repeticiones sugeridas con el motor de progresión doble.
 */
export async function iniciarSesionDesdePlantilla(
  plantilla: PlantillaRutina,
  perfil?: PerfilUsuario,
): Promise<SesionEntrenamiento> {
  const sesionId = generarId('ses');
  const ahora = new Date().toISOString();

  const ejerciciosSesion: EjercicioSesion[] = [];
  const seriesIniciales: SerieRegistrada[] = [];

  const ejerciciosOrdenados = [...plantilla.ejercicios].sort((a, b) => a.orden - b.orden);

  for (let i = 0; i < ejerciciosOrdenados.length; i++) {
    const item = ejerciciosOrdenados[i];
    const ejSesionId = generarId(`ejs${i}`);
    const ejercicio = await db.ejercicios.get(item.ejercicioId);
    const ultimas = await obtenerUltimasSeriesEjercicio(item.ejercicioId);

    const incremento = ejercicio ? obtenerIncrementoEquipo(ejercicio.equipo, perfil) : 2.5;
    const sugerencia = calcularSugerenciaProgresion(
      ultimas,
      {repsMin: item.repsMin, repsMax: item.repsMax, rirObjetivo: item.rirObjetivo},
      incremento,
    );

    ejerciciosSesion.push({
      id: ejSesionId,
      ejercicioId: item.ejercicioId,
      orden: i + 1,
      seriesObjetivo: item.seriesObjetivo,
      repsMin: item.repsMin,
      repsMax: item.repsMax,
      rirObjetivo: item.rirObjetivo,
      descansoSegundos: item.descansoSegundos,
      notasSesion: item.notas ?? '',
    });

    // Precargar peso y repeticiones sugeridas para que registrar tome < 5 segundos
    const pesoBase = sugerencia.pesoSugeridoKg;
    const repsBase = sugerencia.repsSugeridas;

    for (let s = 1; s <= item.seriesObjetivo; s++) {
      seriesIniciales.push({
        id: generarId(`ser${i}_${s}`),
        sesionId,
        ejercicioSesionId: ejSesionId,
        ejercicioId: item.ejercicioId,
        numeroSerie: s,
        tipo: 'efectiva',
        pesoKg: pesoBase,
        repeticiones: repsBase,
        rirReal: null,
        completada: false,
      });
    }
  }

  const nuevaSesion: SesionEntrenamiento = {
    id: sesionId,
    fechaISO: fechaHoyISO(),
    plantillaId: plantilla.id,
    nombreSesion: plantilla.nombre,
    estado: 'en_curso',
    iniciadaEn: ahora,
    duracionSegundos: 0,
    notasGenerales: '',
    ejercicios: ejerciciosSesion,
  };

  await db.transaction('rw', db.sesiones, db.series, async () => {
    await db.sesiones.put(nuevaSesion);
    if (seriesIniciales.length > 0) {
      await db.series.bulkPut(seriesIniciales);
    }
  });

  return nuevaSesion;
}
