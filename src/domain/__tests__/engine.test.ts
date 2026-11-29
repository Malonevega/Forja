import {describe, expect, it} from 'vitest';
import {
  generarListaSuperSemanal,
  generarPlanAlimentacionSemanal,
  textoCoincideConRestriccion,
} from '../mealPlanGenerator';
import {
  calcularMantenimiento,
  calcularPlanNutricionalInicial,
  calcularTMB,
  LIMITES_SEGURIDAD_NUTRICION,
  validarLimitesSeguridadCalorica,
} from '../nutritionCalculator';
import {
  buscarSustitutosSeguros,
  calcular1RMEpley,
  calcularSugerenciaProgresion,
  calcularVolumenSemanalPorMusculo,
  detectarFatigaYDescarga,
  obtenerIncrementoEquipo,
} from '../progressionEngine';
import type {Ejercicio, PlantillaRutina} from '../types';

describe('Motor de Nutrición y Límites de Seguridad', () => {
  const perfilBase = {
    pesoActualKg: 82,
    estaturaCm: 178,
    edad: 30,
    sexo: 'masculino' as const,
    nivelActividad: 'oficina_gym' as const,
    proteinaPorKg: 2.0,
    deficitPorcentaje: 12,
  };

  it('calcula TMB con Mifflin-St Jeor correctamente', () => {
    // 10*82 + 6.25*178 - 5*30 + 5 = 820 + 1112.5 - 150 + 5 = 1787.5 -> 1788
    expect(calcularTMB(perfilBase)).toBe(1788);
  });

  it('genera plan de recomposición con proteína 1.8-2.2 g/kg, grasa >= 0.7 g/kg y más carbs en entreno', () => {
    const plan = calcularPlanNutricionalInicial(perfilBase);
    expect(plan.mantenimientoKcal).toBe(calcularMantenimiento(perfilBase));
    expect(plan.deficitPorcentaje).toBeGreaterThanOrEqual(10);
    expect(plan.deficitPorcentaje).toBeLessThanOrEqual(15);

    expect(plan.diaEntreno.proteinaG).toBe(164); // 82 * 2.0
    expect(plan.diaEntreno.grasasG).toBeGreaterThanOrEqual(
      Math.floor(perfilBase.pesoActualKg * LIMITES_SEGURIDAD_NUTRICION.GRASA_MIN_G_KG),
    );
    expect(plan.diaEntreno.carbohidratosG).toBeGreaterThan(plan.diaDescanso.carbohidratosG);
    expect(plan.diaEntreno.calorias).toBeGreaterThan(plan.diaDescanso.calorias);
  });

  it('bloquea déficits mayores al 25 % y calorías por debajo del piso mínimo', () => {
    const validacionExtrema = validarLimitesSeguridadCalorica(1300, 2600, 'masculino');
    expect(validacionExtrema.esSeguro).toBe(false);
    expect(validacionExtrema.caloriasAjustadas).toBe(1950); // 75% de 2600
    expect(validacionExtrema.deficitRealPct).toBeLessThanOrEqual(25);
    expect(validacionExtrema.alerta).toBeTruthy();

    const validacionPiso = validarLimitesSeguridadCalorica(1100, 1700, 'masculino');
    expect(validacionPiso.esSeguro).toBe(false);
    expect(validacionPiso.caloriasAjustadas).toBe(LIMITES_SEGURIDAD_NUTRICION.KCAL_MIN_HOMBRE);
  });

  it('adapta calorías y macros según el objetivo elegido (ganar músculo, perder grasa, mantenimiento)', () => {
    const planVolumen = calcularPlanNutricionalInicial({
      ...perfilBase,
      objetivo: 'ganar_musculo',
      ajusteCaloricoPorcentaje: 8,
    });
    const planDefinicion = calcularPlanNutricionalInicial({
      ...perfilBase,
      objetivo: 'perder_grasa',
      ajusteCaloricoPorcentaje: -18,
    });
    const planMantener = calcularPlanNutricionalInicial({
      ...perfilBase,
      objetivo: 'mantener',
      ajusteCaloricoPorcentaje: 0,
    });

    expect(planVolumen.diaEntreno.calorias).toBeGreaterThan(planVolumen.mantenimientoKcal);
    expect(planVolumen.ajusteCaloricoPorcentaje).toBeGreaterThan(0);
    expect(planDefinicion.diaEntreno.calorias).toBeLessThan(planMantener.diaEntreno.calorias);
    expect(planDefinicion.ajusteCaloricoPorcentaje).toBeLessThan(0);
    expect(planMantener.ajusteCaloricoPorcentaje).toBe(0);
  });
});

describe('Motor de Progresión Doble, 1RM y Fatiga', () => {
  it('calcula 1RM estimado con fórmula de Epley', () => {
    expect(calcular1RMEpley(100, 1)).toBe(100);
    expect(calcular1RMEpley(100, 10)).toBe(133.3);
    expect(calcular1RMEpley(0, 10)).toBe(0);
  });

  it('asigna incrementos predeterminados (2.5 kg barra, 2 kg mancuerna)', () => {
    expect(obtenerIncrementoEquipo('Barra')).toBe(2.5);
    expect(obtenerIncrementoEquipo('Mancuerna')).toBe(2);
  });

  it('sube peso en el siguiente incremento cuando se completa el tope de reps con RIR objetivo', () => {
    const sugerencia = calcularSugerenciaProgresion(
      [
        {pesoKg: 80, repeticiones: 10, rirReal: 2, tipo: 'efectiva', completada: true},
        {pesoKg: 80, repeticiones: 10, rirReal: 2, tipo: 'efectiva', completada: true},
        {pesoKg: 80, repeticiones: 10, rirReal: 2, tipo: 'efectiva', completada: true},
      ],
      {repsMin: 6, repsMax: 10, rirObjetivo: 2},
      2.5,
    );

    expect(sugerencia.accion).toBe('subir_peso');
    expect(sugerencia.pesoSugeridoKg).toBe(82.5);
    expect(sugerencia.repsSugeridas).toBe(6);
  });

  it('mantiene peso y pide subir reps en rango intermedio', () => {
    const sugerencia = calcularSugerenciaProgresion(
      [
        {pesoKg: 32, repeticiones: 9, rirReal: 2, tipo: 'efectiva', completada: true},
        {pesoKg: 32, repeticiones: 8, rirReal: 1, tipo: 'efectiva', completada: true},
      ],
      {repsMin: 8, repsMax: 12, rirObjetivo: 2},
      2,
    );

    expect(sugerencia.accion).toBe('subir_reps');
    expect(sugerencia.pesoSugeridoKg).toBe(32);
    expect(sugerencia.repsSugeridas).toBe(9);
  });

  it('reduce ligeramente si queda muy debajo del mínimo del rango', () => {
    const sugerencia = calcularSugerenciaProgresion(
      [
        {pesoKg: 100, repeticiones: 4, rirReal: 0, tipo: 'efectiva', completada: true},
        {pesoKg: 100, repeticiones: 4, rirReal: 0, tipo: 'efectiva', completada: true},
      ],
      {repsMin: 6, repsMax: 10, rirObjetivo: 2},
      2.5,
    );

    expect(sugerencia.accion).toBe('bajar_ligero');
    expect(sugerencia.pesoSugeridoKg).toBe(97.5);
  });

  it('propone descarga de -40 % tras 2 semanas seguidas de caída de fuerza en >= 2 principales', () => {
    const dx = detectarFatigaYDescarga([
      {semanaISO: '2026-11-09', ejerciciosPrincipalesConCaida: 2, promedioDiferenciaRir: -0.5},
      {semanaISO: '2026-11-16', ejerciciosPrincipalesConCaida: 3, promedioDiferenciaRir: -0.5},
    ]);
    expect(dx.proponerDescarga).toBe(true);
    expect(dx.reduccionVolumenPct).toBe(40);
  });

  it('calcula volumen semanal por músculo y filtra sustitutos seguros sin molestias', () => {
    const ej1: Ejercicio = {
      id: 'bench',
      nombre: 'Press de banca con barra',
      musculoPrincipal: 'Pecho',
      musculosSecundarios: ['Tríceps', 'Hombros'],
      equipo: 'Barra',
      tipo: 'compuesto',
      rol: 'base',
      notasTecnicas: 'Retracción escapular.',
      evitarPorMolestia: true,
      esPersonalizado: false,
    };
    const ej2: Ejercicio = {
      id: 'db-press',
      nombre: 'Press plano con mancuernas',
      musculoPrincipal: 'Pecho',
      musculosSecundarios: ['Tríceps'],
      equipo: 'Mancuerna',
      tipo: 'compuesto',
      rol: 'base',
      notasTecnicas: 'Codos a 45 grados.',
      evitarPorMolestia: false,
      esPersonalizado: false,
    };

    const sustitutos = buscarSustitutosSeguros(ej1, [ej1, ej2]);
    expect(sustitutos.map((e) => e.id)).toEqual(['db-press']);

    const plantillas: PlantillaRutina[] = [
      {
        id: 'lun',
        diaSemana: 1,
        nombre: 'Empuje',
        enfoque: 'Pecho',
        esDescanso: false,
        ejercicios: [
          {id: 'p1', ejercicioId: 'db-press', orden: 1, seriesObjetivo: 6, repsMin: 6, repsMax: 10, rirObjetivo: 2, descansoSegundos: 150},
        ],
      },
      {
        id: 'jue',
        diaSemana: 4,
        nombre: 'Torso',
        enfoque: 'Pecho y Espalda',
        esDescanso: false,
        ejercicios: [
          {id: 'p2', ejercicioId: 'db-press', orden: 1, seriesObjetivo: 6, repsMin: 8, repsMax: 12, rirObjetivo: 2, descansoSegundos: 120},
        ],
      },
    ];

    const volumen = calcularVolumenSemanalPorMusculo(plantillas, {'db-press': ej2});
    const pecho = volumen.find((v) => v.musculo === 'Pecho');
    expect(pecho?.seriesEfectivasSemana).toBe(12);
    expect(pecho?.sesionesPorSemana).toBe(2);
    expect(pecho?.estado).toBe('optimo');
  });
});

describe('Generador de Planes de Alimentación por Objetivo', () => {
  it('genera 7 días con 4 comidas escaladas a los macros del objetivo y lista de súper consolidada', () => {
    const planVolumen = calcularPlanNutricionalInicial({
      pesoActualKg: 75,
      estaturaCm: 175,
      edad: 30,
      sexo: 'masculino',
      nivelActividad: 'oficina_gym',
      objetivo: 'ganar_musculo',
      proteinaPorKg: 2.0,
      deficitPorcentaje: 0,
      ajusteCaloricoPorcentaje: 8,
    });

    const planDeficit = calcularPlanNutricionalInicial({
      pesoActualKg: 75,
      estaturaCm: 175,
      edad: 30,
      sexo: 'masculino',
      nivelActividad: 'oficina_gym',
      objetivo: 'perder_grasa',
      proteinaPorKg: 2.1,
      deficitPorcentaje: 18,
      ajusteCaloricoPorcentaje: -18,
    });

    const diasVolumen = generarPlanAlimentacionSemanal(planVolumen, 'ganar_musculo', []);
    const diasDeficit = generarPlanAlimentacionSemanal(planDeficit, 'perder_grasa', []);

    expect(diasVolumen).toHaveLength(7);
    expect(diasVolumen[0].comidas).toHaveLength(4);
    expect(diasVolumen[0].esDiaEntreno).toBe(true);
    expect(diasVolumen[5].esDiaEntreno).toBe(false);

    // El menú de ganar músculo tiene significativamente más calorías que el de perder grasa
    expect(diasVolumen[0].totalesPlan.calorias).toBeGreaterThan(diasDeficit[0].totalesPlan.calorias + 400);

    // La lista de súper consolida proteínas, carbohidratos, grasas y verduras
    const lista = generarListaSuperSemanal(diasDeficit);
    expect(lista.length).toBeGreaterThan(5);
    expect(lista.every((item) => item.totalGramos > 0)).toBe(true);
  });

  it('respeta restricciones digestivas y de salud combinadas en menú regional de México', () => {
    const plan = calcularPlanNutricionalInicial({
      pesoActualKg: 64,
      estaturaCm: 162,
      edad: 32,
      sexo: 'femenino',
      nivelActividad: 'oficina_gym',
      objetivo: 'bajar_peso',
      proteinaPorKg: 2.0,
      deficitPorcentaje: 15,
      ajusteCaloricoPorcentaje: -15,
    });

    const diasSeguros = generarPlanAlimentacionSemanal(plan, 'bajar_peso', [], {}, [
      'sin_lactosa',
      'sin_gluten',
      'bajo_fodmap',
      'gastritis_reflujo',
      'sin_frutos_secos',
      'sin_carne_roja',
    ]);

    expect(diasSeguros).toHaveLength(7);
    const textosIngredientes = diasSeguros.flatMap((d) =>
      d.comidas.flatMap((c) => [
        c.nombrePlatillo.toLowerCase(),
        ...c.ingredientes.map((i) => i.nombre.toLowerCase()),
      ]),
    );

    const prohibidos = ['yogur', 'panela', 'whey', 'frijol', 'pan de caja', 'avena', 'almendra', 'cacahuate', 'bistec', 'molida', 'chile', 'cebolla'];
    for (const palabra of prohibidos) {
      expect(textosIngredientes.some((t) => t.includes(palabra))).toBe(false);
    }
  });

  it('excluye restricciones escritas por texto (con prefijos, acentos y sinónimos) en el menú semanal', () => {
    expect(textoCoincideConRestriccion('Claras con huevo entero a la mexicana', ['sin huevo'])).toBe(
      true,
    );
    expect(textoCoincideConRestriccion('Filete de tilapia a la plancha', ['alergia al pescado'])).toBe(
      true,
    );
    expect(textoCoincideConRestriccion('Licuado con plátano maduro', ['platano'])).toBe(true);

    const plan = calcularPlanNutricionalInicial({
      pesoActualKg: 78,
      estaturaCm: 175,
      edad: 31,
      sexo: 'masculino',
      nivelActividad: 'oficina_gym',
      objetivo: 'recomposicion',
      proteinaPorKg: 2.0,
      deficitPorcentaje: 12,
      ajusteCaloricoPorcentaje: -12,
    });

    const diasPersonalizados = generarPlanAlimentacionSemanal(
      plan,
      'recomposicion',
      [],
      {},
      ['sin_lactosa'],
      ['sin huevo', 'aguacate', 'plátano'],
    );

    expect(diasPersonalizados).toHaveLength(7);
    const textos = diasPersonalizados.flatMap((d) =>
      d.comidas.flatMap((c) => [
        c.nombrePlatillo.toLowerCase(),
        ...c.ingredientes.map((i) => i.nombre.toLowerCase()),
      ]),
    );

    for (const prohibido of ['huevo', 'claras', 'aguacate', 'plátano', 'platano']) {
      expect(textos.some((t) => t.includes(prohibido))).toBe(false);
    }
  });
});

