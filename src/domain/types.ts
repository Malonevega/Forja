export type Sexo = 'masculino' | 'femenino';

export type NivelActividad =
  | 'oficina_gym'     // Trabajo sentado + gym 5 días (1.55)
  | 'moderado_gym'    // Actividad diaria moderada + gym 5 días (1.62)
  | 'activo_gym';     // Trabajo activo/de pie + gym 5 días (1.72)

export type GrupoMuscular =
  | 'Pecho'
  | 'Espalda'
  | 'Hombros'
  | 'Cuádriceps'
  | 'Isquiotibiales'
  | 'Glúteos'
  | 'Bíceps'
  | 'Tríceps'
  | 'Pantorrillas'
  | 'Abdomen';

export type EquipoEjercicio =
  | 'Barra'
  | 'Mancuerna'
  | 'Polea'
  | 'Máquina'
  | 'Peso corporal';

export type TipoEjercicio = 'compuesto' | 'aislado';
export type RolEjercicio = 'base' | 'accesorio';
export type TipoSerie = 'calentamiento' | 'efectiva';

export type ObjetivoPrograma =
  | 'recomposicion'
  | 'perder_grasa'
  | 'bajar_peso'
  | 'ganar_musculo'
  | 'mantener';

export type RestriccionAlimentaria =
  | 'sin_lactosa'
  | 'sin_gluten'
  | 'bajo_fodmap'
  | 'gastritis_reflujo'
  | 'sin_mariscos_pescado'
  | 'sin_carne_roja'
  | 'sin_frutos_secos'
  | 'bajo_sodio'
  | 'control_glucemico';

export interface PerfilUsuario {
  id: 'principal';
  nombre: string;
  pesoInicialKg: number;
  pesoActualKg: number;
  estaturaCm: number;
  edad: number;
  sexo: Sexo;
  cinturaCm: number;
  porcentajeGrasa?: number;
  nivelActividad: NivelActividad;
  lesionesOMolestias: string;
  objetivo: ObjetivoPrograma;
  restriccionesAlimentarias?: RestriccionAlimentaria[];
  restriccionesPersonalizadas?: string[];
  proteinaPorKg: number; // 1.8 a 2.2
  deficitPorcentaje: number; // Magnitud del déficit (10-25) cuando el objetivo es déficit
  ajusteCaloricoPorcentaje?: number; // Con signo: negativo = déficit, positivo = superávit, 0 = mantenimiento
  incrementoBarraKg: number; // default 2.5
  incrementoMancuernaKg: number; // default 2
  incrementoMaquinaKg: number; // default 2.5
  sonidoTemporizador: boolean;
  vibracionTemporizador: boolean;
  recordatorioEntrenoHora: string;
  recordatorioPesoHora: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface MacrosDiarios {
  calorias: number;
  proteinaG: number;
  carbohidratosG: number;
  grasasG: number;
  proteinaPorComidaG: number;
  comidasSugeridas: number;
}

export interface PlanNutricional {
  id: string;
  actualizadoEn: string;
  objetivo?: ObjetivoPrograma;
  tmb: number;
  mantenimientoKcal: number;
  deficitPorcentaje: number;
  ajusteCaloricoPorcentaje?: number;
  metaRitmoSemanal?: string;
  diaEntreno: MacrosDiarios;
  diaDescanso: MacrosDiarios;
  alertaSeguridad?: string;
}

export interface Ejercicio {
  id: string;
  nombre: string;
  musculoPrincipal: GrupoMuscular;
  musculosSecundarios: GrupoMuscular[];
  equipo: EquipoEjercicio;
  tipo: TipoEjercicio;
  rol: RolEjercicio;
  notasTecnicas: string;
  evitarPorMolestia: boolean;
  notaMolestia?: string;
  fechaUltimaRotacion?: string;
  esPersonalizado: boolean;
}

export interface EjercicioPlantilla {
  id: string;
  ejercicioId: string;
  orden: number;
  seriesObjetivo: number;
  repsMin: number;
  repsMax: number;
  rirObjetivo: number;
  descansoSegundos: number;
  notas?: string;
}

export interface PlantillaRutina {
  id: string;
  diaSemana: 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1=Lunes ... 7=Domingo
  nombre: string;
  enfoque: string;
  esDescanso: boolean;
  ejercicios: EjercicioPlantilla[];
}

export interface EjercicioSesion {
  id: string;
  ejercicioId: string;
  orden: number;
  seriesObjetivo: number;
  repsMin: number;
  repsMax: number;
  rirObjetivo: number;
  descansoSegundos: number;
  notasSesion: string;
  sustituidoDesdeId?: string;
}

export interface SerieRegistrada {
  id: string;
  sesionId: string;
  ejercicioSesionId: string;
  ejercicioId: string;
  numeroSerie: number;
  tipo: TipoSerie;
  pesoKg: number;
  repeticiones: number;
  rirReal: number | null;
  completada: boolean;
  completadaEn?: string;
}

export interface SesionEntrenamiento {
  id: string;
  fechaISO: string; // YYYY-MM-DD
  plantillaId: string;
  nombreSesion: string;
  estado: 'en_curso' | 'completada' | 'cancelada';
  iniciadaEn: string;
  finalizadaEn?: string;
  duracionSegundos: number;
  notasGenerales: string;
  ejercicios: EjercicioSesion[];
}

// Entidades preparadas en esquema DB para Fases 2 a 5
export interface MedicionCorporal {
  id: string;
  fechaISO: string;
  pesoKg: number;
  cinturaCm?: number;
  pechoCm?: number;
  brazoCm?: number;
  musloCm?: number;
  notas?: string;
}

export interface Alimento {
  id: string;
  nombre: string;
  porcionG: number;
  unidadEtiqueta?: string;
  categoria?: 'proteina' | 'carbohidrato' | 'grasa' | 'verdura' | 'fruta' | 'lacteo' | 'otro';
  incompatibleCon?: RestriccionAlimentaria[];
  calorias: number;
  proteinaG: number;
  carbohidratosG: number;
  grasasG: number;
  esFavorito: boolean;
}

export interface ComidaRegistrada {
  id: string;
  fechaISO: string;
  momento: 'desayuno' | 'comida' | 'cena' | 'snack' | 'postentreno';
  alimentoId: string;
  nombreAlimento: string;
  multiplicador: number;
  calorias: number;
  proteinaG: number;
  carbohidratosG: number;
  grasasG: number;
}

export interface RevisionSemanal {
  id: string;
  semanaInicioISO: string;
  creadaEn: string;
  resumen: string;
  propuestaJson: string;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
}
