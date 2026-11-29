import {obtenerConfigObjetivo} from './nutritionCalculator';
import type {
  MacrosDiarios,
  ObjetivoPrograma,
  PlanNutricional,
  PlantillaRutina,
  RestriccionAlimentaria,
} from './types';

export type MomentoComida = 'desayuno' | 'comida' | 'postentreno' | 'cena';

export interface ConfigRestriccionAlimentaria {
  id: RestriccionAlimentaria;
  titulo: string;
  tituloCorto: string;
  descripcion: string;
  consejoPractico: string;
}

export const RESTRICCIONES_ALIMENTARIAS: Record<
  RestriccionAlimentaria,
  ConfigRestriccionAlimentaria
> = {
  sin_lactosa: {
    id: 'sin_lactosa',
    titulo: 'Sin lactosa / lácteos',
    tituloCorto: 'Sin lactosa',
    descripcion: 'Elimina leche, yogur lácteo, queso panela y proteína whey tradicional.',
    consejoPractico:
      'Se reemplazan lácteos por huevo, claras, pollo, pescado o proteína vegetal sin lactosa.',
  },
  sin_gluten: {
    id: 'sin_gluten',
    titulo: 'Sin gluten',
    tituloCorto: 'Sin gluten',
    descripcion: 'Evita trigo, pan de caja, pasta y avena convencional; prioriza maíz, arroz, papa y camote.',
    consejoPractico:
      'Usa tortillas 100 % de maíz nixtamalizado, arroz, papa y camote como base de carbohidratos.',
  },
  bajo_fodmap: {
    id: 'bajo_fodmap',
    titulo: 'Colitis / Intestino irritable',
    tituloCorto: 'Colitis (FODMAP)',
    descripcion: 'Evita frijoles, lentejas, cebolla, ajo, trigo, manzana y lácteos para reducir inflamación.',
    consejoPractico:
      'Prioriza pollo, pescado, huevo, arroz, tortilla de maíz, calabacita, chayote, espinaca y papaya.',
  },
  gastritis_reflujo: {
    id: 'gastritis_reflujo',
    titulo: 'Gastritis / Reflujo',
    tituloCorto: 'Gastritis',
    descripcion: 'Elimina chile, salsas picantes o ácidas, cítricos fuertes y cortes grasosos.',
    consejoPractico:
      'Cocina a la plancha, comal o vapor sin picante ni irritantes; evita acostarte justo tras cenar.',
  },
  control_glucemico: {
    id: 'control_glucemico',
    titulo: 'Control glucémico / Insulina',
    tituloCorto: 'Glucosa estable',
    descripcion: 'Prioriza carbohidratos con fibra y menor carga glucémica acompañados siempre de proteína.',
    consejoPractico:
      'Empieza cada comida por la verdura (nopales, calabacita, hojas verdes) y la proteína antes del carbohidrato.',
  },
  bajo_sodio: {
    id: 'bajo_sodio',
    titulo: 'Bajo en sodio / Presión',
    tituloCorto: 'Bajo sodio',
    descripcion: 'Evita enlatados salados y quesos curados; prioriza cortes frescos y hierbas de olor.',
    consejoPractico:
      'Sazona con cilantro, epazote, orégano, pimienta y comino en lugar de cubos de consomé o sal excesiva.',
  },
  sin_mariscos_pescado: {
    id: 'sin_mariscos_pescado',
    titulo: 'Sin pescado ni mariscos',
    tituloCorto: 'Sin pescado',
    descripcion: 'Excluye atún, tilapia, salmón y mariscos por alergia o preferencia.',
    consejoPractico:
      'Cubre tu proteína con pollo, pavo, res magra, huevo y leguminosas o proteína en polvo.',
  },
  sin_carne_roja: {
    id: 'sin_carne_roja',
    titulo: 'Sin carne roja',
    tituloCorto: 'Sin res/cerdo',
    descripcion: 'Excluye bistec y carne molida de res; prioriza aves, huevo y pescado.',
    consejoPractico:
      'Alterna pechuga de pollo, pavo, pescado blanco, atún y huevo para buena variedad semanal.',
  },
  sin_frutos_secos: {
    id: 'sin_frutos_secos',
    titulo: 'Sin nueces ni cacahuate',
    tituloCorto: 'Sin nueces',
    descripcion: 'Elimina almendras, nueces y crema de cacahuate; usa aguacate, aceite de oliva y pepitas.',
    consejoPractico:
      'Obtén tus grasas saludables del aguacate Hass, aceite de oliva extra virgen y pepitas de calabaza.',
  },
};

export const LISTA_RESTRICCIONES_ALIMENTARIAS: ConfigRestriccionAlimentaria[] = [
  RESTRICCIONES_ALIMENTARIAS.sin_lactosa,
  RESTRICCIONES_ALIMENTARIAS.gastritis_reflujo,
  RESTRICCIONES_ALIMENTARIAS.bajo_fodmap,
  RESTRICCIONES_ALIMENTARIAS.sin_gluten,
  RESTRICCIONES_ALIMENTARIAS.control_glucemico,
  RESTRICCIONES_ALIMENTARIAS.bajo_sodio,
  RESTRICCIONES_ALIMENTARIAS.sin_carne_roja,
  RESTRICCIONES_ALIMENTARIAS.sin_mariscos_pescado,
  RESTRICCIONES_ALIMENTARIAS.sin_frutos_secos,
];

export interface IngredienteCalculado {
  nombre: string;
  cantidadG: number;
  medidaPractica: string;
  categoria: 'Proteínas' | 'Carbohidratos' | 'Grasas saludables' | 'Frutas y verduras';
}

export interface ComidaPlanificada {
  id: string;
  momento: MomentoComida;
  etiquetaMomento: string;
  horarioSugerido: string;
  nombrePlatillo: string;
  opcionIndice: number;
  totalOpciones: number;
  notaPreparacion: string;
  ingredientes: IngredienteCalculado[];
  calorias: number;
  proteinaG: number;
  carbohidratosG: number;
  grasasG: number;
}

export interface DiaPlanAlimentacion {
  diaSemana: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  nombreDia: string;
  esDiaEntreno: boolean;
  etiquetaEntreno: string;
  objetivoMacros: MacrosDiarios;
  totalesPlan: {
    calorias: number;
    proteinaG: number;
    carbohidratosG: number;
    grasasG: number;
  };
  comidas: ComidaPlanificada[];
}

export interface ItemListaSuper {
  nombre: string;
  categoria: IngredienteCalculado['categoria'];
  totalGramos: number;
  cantidadFormateada: string;
}

interface FuenteMacro {
  nombre: string;
  proteinaPor100g: number;
  carbsPor100g: number;
  grasasPor100g: number;
  unidad?: {gramosPorUnidad: number; singular: string; plural: string};
  categoria: IngredienteCalculado['categoria'];
  incompatibleCon: RestriccionAlimentaria[];
}

interface PlantillaPlatillo {
  id: string;
  nombre: string;
  nota: string;
  proteina: FuenteMacro;
  carbohidrato: FuenteMacro;
  grasa: FuenteMacro;
  verduraOFruta: {
    nombre: string;
    gramosBase: number;
    kcal: number;
    proteinaG: number;
    carbsG: number;
    grasasG: number;
    incompatibleCon: RestriccionAlimentaria[];
  };
  incompatibleCon?: RestriccionAlimentaria[];
}

const FUENTES: Record<string, FuenteMacro> = {
  pollo: {
    nombre: 'Pechuga de pollo asada o deshebrada',
    proteinaPor100g: 31,
    carbsPor100g: 0,
    grasasPor100g: 3.6,
    categoria: 'Proteínas',
    incompatibleCon: [],
  },
  pavo: {
    nombre: 'Pechuga de pavo a la plancha',
    proteinaPor100g: 30,
    carbsPor100g: 0,
    grasasPor100g: 2.1,
    categoria: 'Proteínas',
    incompatibleCon: [],
  },
  res: {
    nombre: 'Bistec de res magro a la plancha',
    proteinaPor100g: 29,
    carbsPor100g: 0,
    grasasPor100g: 7,
    categoria: 'Proteínas',
    incompatibleCon: ['sin_carne_roja'],
  },
  molida90: {
    nombre: 'Carne molida de res magra (90/10)',
    proteinaPor100g: 26,
    carbsPor100g: 0,
    grasasPor100g: 10,
    categoria: 'Proteínas',
    incompatibleCon: ['sin_carne_roja', 'gastritis_reflujo'],
  },
  atun: {
    nombre: 'Atún en agua drenado',
    proteinaPor100g: 26,
    carbsPor100g: 0,
    grasasPor100g: 1,
    categoria: 'Proteínas',
    incompatibleCon: ['sin_mariscos_pescado', 'bajo_sodio'],
  },
  pescado: {
    nombre: 'Filete de pescado blanco (mojarra / tilapia / robalo)',
    proteinaPor100g: 26,
    carbsPor100g: 0,
    grasasPor100g: 2.5,
    categoria: 'Proteínas',
    incompatibleCon: ['sin_mariscos_pescado'],
  },
  salmon: {
    nombre: 'Filete de salmón a la plancha',
    proteinaPor100g: 22,
    carbsPor100g: 0,
    grasasPor100g: 12,
    categoria: 'Proteínas',
    incompatibleCon: ['sin_mariscos_pescado'],
  },
  huevosMix: {
    nombre: 'Huevo entero + claras (base proteica)',
    proteinaPor100g: 11.5,
    carbsPor100g: 0.7,
    grasasPor100g: 3.4,
    categoria: 'Proteínas',
    incompatibleCon: [],
  },
  panela: {
    nombre: 'Queso panela bajo en grasa',
    proteinaPor100g: 19,
    carbsPor100g: 3,
    grasasPor100g: 10,
    categoria: 'Proteínas',
    incompatibleCon: ['sin_lactosa', 'bajo_fodmap', 'bajo_sodio'],
  },
  yogurGriego: {
    nombre: 'Yogur griego natural 0 % grasa',
    proteinaPor100g: 10,
    carbsPor100g: 4,
    grasasPor100g: 0.4,
    categoria: 'Proteínas',
    incompatibleCon: ['sin_lactosa', 'bajo_fodmap'],
  },
  whey: {
    nombre: 'Proteína Whey en polvo',
    proteinaPor100g: 80,
    carbsPor100g: 10,
    grasasPor100g: 5,
    unidad: {gramosPorUnidad: 30, singular: 'scoop', plural: 'scoops'},
    categoria: 'Proteínas',
    incompatibleCon: ['sin_lactosa', 'bajo_fodmap'],
  },
  proteinaVegetal: {
    nombre: 'Proteína vegetal (arroz/chícharo sin lactosa)',
    proteinaPor100g: 74,
    carbsPor100g: 10,
    grasasPor100g: 6,
    unidad: {gramosPorUnidad: 30, singular: 'scoop', plural: 'scoops'},
    categoria: 'Proteínas',
    incompatibleCon: [],
  },
  tortillas: {
    nombre: 'Tortillas de maíz nixtamalizado',
    proteinaPor100g: 5.3,
    carbsPor100g: 45,
    grasasPor100g: 2.6,
    unidad: {gramosPorUnidad: 30, singular: 'pza', plural: 'pzas'},
    categoria: 'Carbohidratos',
    incompatibleCon: [],
  },
  arroz: {
    nombre: 'Arroz blanco o integral cocido',
    proteinaPor100g: 2.7,
    carbsPor100g: 28,
    grasasPor100g: 0.3,
    categoria: 'Carbohidratos',
    incompatibleCon: [],
  },
  avena: {
    nombre: 'Avena en hojuelas (seca)',
    proteinaPor100g: 13,
    carbsPor100g: 66,
    grasasPor100g: 7,
    categoria: 'Carbohidratos',
    incompatibleCon: ['sin_gluten'],
  },
  papa: {
    nombre: 'Papa cocida o al horno',
    proteinaPor100g: 2,
    carbsPor100g: 20,
    grasasPor100g: 0.1,
    categoria: 'Carbohidratos',
    incompatibleCon: [],
  },
  camote: {
    nombre: 'Camote cocido o horneado',
    proteinaPor100g: 2,
    carbsPor100g: 21,
    grasasPor100g: 0.2,
    categoria: 'Carbohidratos',
    incompatibleCon: [],
  },
  frijoles: {
    nombre: 'Frijoles de la olla drenados',
    proteinaPor100g: 8.7,
    carbsPor100g: 22.8,
    grasasPor100g: 0.5,
    categoria: 'Carbohidratos',
    incompatibleCon: ['bajo_fodmap'],
  },
  panIntegral: {
    nombre: 'Pan de caja integral',
    proteinaPor100g: 10.5,
    carbsPor100g: 44,
    grasasPor100g: 3,
    unidad: {gramosPorUnidad: 32, singular: 'rebanada', plural: 'rebanadas'},
    categoria: 'Carbohidratos',
    incompatibleCon: ['sin_gluten', 'bajo_fodmap'],
  },
  platano: {
    nombre: 'Plátano tabasco',
    proteinaPor100g: 1.1,
    carbsPor100g: 23,
    grasasPor100g: 0.3,
    unidad: {gramosPorUnidad: 115, singular: 'pza', plural: 'pzas'},
    categoria: 'Frutas y verduras',
    incompatibleCon: ['control_glucemico'],
  },
  papaya: {
    nombre: 'Papaya maradol fresca',
    proteinaPor100g: 0.5,
    carbsPor100g: 11,
    grasasPor100g: 0.2,
    categoria: 'Frutas y verduras',
    incompatibleCon: [],
  },
  aguacate: {
    nombre: 'Aguacate Hass',
    proteinaPor100g: 2,
    carbsPor100g: 8.5,
    grasasPor100g: 14.7,
    categoria: 'Grasas saludables',
    incompatibleCon: [],
  },
  aceiteOliva: {
    nombre: 'Aceite de oliva extra virgen',
    proteinaPor100g: 0,
    carbsPor100g: 0,
    grasasPor100g: 100,
    categoria: 'Grasas saludables',
    incompatibleCon: [],
  },
  pepitas: {
    nombre: 'Pepitas de calabaza naturales (sin sal)',
    proteinaPor100g: 30,
    carbsPor100g: 11,
    grasasPor100g: 47,
    categoria: 'Grasas saludables',
    incompatibleCon: [],
  },
  cremaCacahuate: {
    nombre: 'Crema de cacahuate natural sin azúcar',
    proteinaPor100g: 25,
    carbsPor100g: 20,
    grasasPor100g: 50,
    categoria: 'Grasas saludables',
    incompatibleCon: ['sin_frutos_secos', 'gastritis_reflujo'],
  },
  almendras: {
    nombre: 'Almendras o nueces naturales',
    proteinaPor100g: 21,
    carbsPor100g: 21,
    grasasPor100g: 50,
    categoria: 'Grasas saludables',
    incompatibleCon: ['sin_frutos_secos'],
  },
};

/**
 * Banco amplio de platillos diseñados para la región de México (ingredientes cotidianos
 * de mercado/súper en México), cubriendo variantes tradicionales y variantes digestivas suaves.
 */
const BANCO_PLATILLOS: Record<MomentoComida, PlantillaPlatillo[]> = {
  desayuno: [
    {
      id: 'des-huevos-nopales',
      nombre: 'Huevo con ejotes, nopales asados y tortillas de maíz',
      nota: 'Usa 2 huevos enteros y completa con claras; sazona con pizca de orégano o cilantro, sin picante si cuidas tu estómago.',
      proteina: FUENTES.huevosMix,
      carbohidrato: FUENTES.tortillas,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Nopales asados, ejotes y espinaca fresca',
        gramosBase: 140,
        kcal: 30,
        proteinaG: 2.2,
        carbsG: 5.5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'des-huevos-mexicana',
      nombre: 'Huevos a la mexicana con frijoles de la olla y tortilla de maíz',
      nota: 'Clásico desayuno mexicano alto en proteína y fibra; cocina en sartén antiadherente con aguacate fresco.',
      proteina: FUENTES.huevosMix,
      carbohidrato: FUENTES.frijoles,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Jitomate, cebolla morada y chile serrano al gusto',
        gramosBase: 120,
        kcal: 30,
        proteinaG: 1.5,
        carbsG: 6,
        grasasG: 0.2,
        incompatibleCon: ['bajo_fodmap', 'gastritis_reflujo'],
      },
    },
    {
      id: 'des-tacos-pollo-suave',
      nombre: 'Tacos mañaneros de pechuga deshebrada con calabacita y aguacate',
      nota: 'Desayuno salado ligero, libre de lácteos, gluten e irritantes; ideal para digestión sensible.',
      proteina: FUENTES.pollo,
      carbohidrato: FUENTES.tortillas,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Calabacita tierna a la plancha y cilantro fresco',
        gramosBase: 140,
        kcal: 28,
        proteinaG: 1.8,
        carbsG: 5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'des-bowl-avena-griego',
      nombre: 'Bowl de avena con yogur griego, fresas y crema de cacahuate',
      nota: 'Cuece la avena en agua con canela y mezcla en frío con el yogur griego natural sin azúcar.',
      proteina: FUENTES.yogurGriego,
      carbohidrato: FUENTES.avena,
      grasa: FUENTES.cremaCacahuate,
      verduraOFruta: {
        nombre: 'Fresas o zarzamoras frescas',
        gramosBase: 100,
        kcal: 38,
        proteinaG: 0.8,
        carbsG: 8.5,
        grasasG: 0.3,
        incompatibleCon: ['gastritis_reflujo'],
      },
    },
    {
      id: 'des-chilaquiles-horneados',
      nombre: 'Chilaquiles ligeros al comal con pechuga y queso panela',
      nota: 'Tuesta tortillas de maíz al comal o freidora de aire; usa salsa verde casera suave.',
      proteina: FUENTES.pollo,
      carbohidrato: FUENTES.tortillas,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Salsa verde casera de tomate, cilantro y cebolla',
        gramosBase: 110,
        kcal: 32,
        proteinaG: 1.2,
        carbsG: 6,
        grasasG: 0.2,
        incompatibleCon: ['gastritis_reflujo', 'bajo_fodmap'],
      },
      incompatibleCon: ['gastritis_reflujo'],
    },
    {
      id: 'des-omelette-papa-espinaca',
      nombre: 'Omelette de claras y huevo con papa al comal y espinaca',
      nota: 'Muy suave para gastritis y colitis; cocina la papa hervida o dorada sin freír con aceite de oliva.',
      proteina: FUENTES.huevosMix,
      carbohidrato: FUENTES.papa,
      grasa: FUENTES.aceiteOliva,
      verduraOFruta: {
        nombre: 'Espinaca fresca y chayote cocido',
        gramosBase: 140,
        kcal: 30,
        proteinaG: 2.5,
        carbsG: 5.5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
  ],
  comida: [
    {
      id: 'com-pechuga-arroz-calabacita',
      nombre: 'Pechuga a las hierbas con arroz casero y calabacitas al vapor',
      nota: 'Sazona con orégano, pimienta y cilantro; agrega el aceite de oliva al final. Muy amable con el estómago.',
      proteina: FUENTES.pollo,
      carbohidrato: FUENTES.arroz,
      grasa: FUENTES.aceiteOliva,
      verduraOFruta: {
        nombre: 'Calabacita, chayote y zanahoria al vapor',
        gramosBase: 180,
        kcal: 45,
        proteinaG: 2.4,
        carbsG: 9,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'com-bistec-frijoles-nopales',
      nombre: 'Bistec de res a la plancha con frijoles de la olla y nopales',
      nota: 'Comida mexicana completa rica en hierro, fibra y proteína; acompaña con limón si lo toleras.',
      proteina: FUENTES.res,
      carbohidrato: FUENTES.frijoles,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Nopales asados y ensalada verde',
        gramosBase: 180,
        kcal: 40,
        proteinaG: 2.5,
        carbsG: 7,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'com-caldo-tlalpeno-ligero',
      nombre: 'Caldo tlalpeño ligero de pollo deshebrado con arroz y aguacate',
      nota: 'Caldo casero desgrasado con zanahoria, ejotes y cilantro (omite el chipotle si tienes gastritis o reflujo).',
      proteina: FUENTES.pollo,
      carbohidrato: FUENTES.arroz,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Ejotes, zanahoria, chayote y cilantro en caldo ligero',
        gramosBase: 180,
        kcal: 45,
        proteinaG: 2.2,
        carbsG: 8.5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'com-picadillo-papa',
      nombre: 'Picadillo casero de res magra (90/10) con papa y verduras',
      nota: 'Guisado en caldillo natural de jitomate sin aceite añadido; ideal para meal prep semanal.',
      proteina: FUENTES.molida90,
      carbohidrato: FUENTES.papa,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Chayote, ejotes y caldillo natural de jitomate',
        gramosBase: 170,
        kcal: 45,
        proteinaG: 2,
        carbsG: 9,
        grasasG: 0.2,
        incompatibleCon: ['gastritis_reflujo'],
      },
    },
    {
      id: 'com-pavo-camote-nopales',
      nombre: 'Fajitas de pechuga de pavo con camote horneado y nopales',
      nota: 'Opción baja en grasa saturada, sin gluten ni lácteos y de bajo índice glucémico.',
      proteina: FUENTES.pavo,
      carbohidrato: FUENTES.camote,
      grasa: FUENTES.aceiteOliva,
      verduraOFruta: {
        nombre: 'Nopales asados y calabacita salteada',
        gramosBase: 180,
        kcal: 40,
        proteinaG: 2.4,
        carbsG: 7.5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'com-pescado-tortillas-ensalada',
      nombre: 'Filete de mojarra o tilapia a la plancha con tortillas de maíz y aguacate',
      nota: 'Preparado al comal con epazote o cilantro; ligero y rápido de digerir.',
      proteina: FUENTES.pescado,
      carbohidrato: FUENTES.tortillas,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Pepino, lechuga romana y jícama en bastones',
        gramosBase: 170,
        kcal: 38,
        proteinaG: 1.6,
        carbsG: 8,
        grasasG: 0.1,
        incompatibleCon: [],
      },
    },
  ],
  postentreno: [
    {
      id: 'post-licuado-whey-platano',
      nombre: 'Licuado post-entreno de proteína Whey con plátano y almendras',
      nota: 'Rápida absorción tras entrenar; prepáralo con agua fría, hielo y una pizca de canela.',
      proteina: FUENTES.whey,
      carbohidrato: FUENTES.platano,
      grasa: FUENTES.almendras,
      verduraOFruta: {
        nombre: 'Canela y agua fría / hielo',
        gramosBase: 50,
        kcal: 5,
        proteinaG: 0,
        carbsG: 1,
        grasasG: 0,
        incompatibleCon: [],
      },
    },
    {
      id: 'post-licuado-vegetal-papaya',
      nombre: 'Licuado digestivo de proteína vegetal con papaya y pepitas de calabaza',
      nota: 'La papaya aporta enzimas digestivas (papaína); 100 % libre de lactosa, gluten, irritantes y frutos secos.',
      proteina: FUENTES.proteinaVegetal,
      carbohidrato: FUENTES.papaya,
      grasa: FUENTES.pepitas,
      verduraOFruta: {
        nombre: 'Hojas de menta o canela en agua natural',
        gramosBase: 50,
        kcal: 5,
        proteinaG: 0,
        carbsG: 1,
        grasasG: 0,
        incompatibleCon: [],
      },
    },
    {
      id: 'post-tacos-pollo-pepitas',
      nombre: 'Tacos suaves de pollo deshebrado con pepino y aguacate',
      nota: 'Colación salada mexicana muy práctica para llevar al trabajo o gimnasio; apta para estómagos sensibles.',
      proteina: FUENTES.pollo,
      carbohidrato: FUENTES.tortillas,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Pepino sin semillas y jícama fresca',
        gramosBase: 140,
        kcal: 30,
        proteinaG: 1.2,
        carbsG: 6.5,
        grasasG: 0.1,
        incompatibleCon: [],
      },
    },
    {
      id: 'post-sandwich-atun',
      nombre: 'Sándwich integral de atún en agua con aguacate y pepino',
      nota: 'Mezcla atún drenado con aguacate machacado en lugar de mayonesa comercial.',
      proteina: FUENTES.atun,
      carbohidrato: FUENTES.panIntegral,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Pepino, lechuga y jitomate',
        gramosBase: 140,
        kcal: 25,
        proteinaG: 1.2,
        carbsG: 5,
        grasasG: 0.1,
        incompatibleCon: ['gastritis_reflujo'],
      },
    },
    {
      id: 'post-bowl-pavo-camote',
      nombre: 'Bowl tibio de pavo picado con camote y pepitas tostadas',
      nota: 'Carbohidrato limpio de liberación gradual; cero lácteos, cero gluten y cero frutos secos.',
      proteina: FUENTES.pavo,
      carbohidrato: FUENTES.camote,
      grasa: FUENTES.pepitas,
      verduraOFruta: {
        nombre: 'Espinaca baby o pepino',
        gramosBase: 120,
        kcal: 24,
        proteinaG: 2,
        carbsG: 4,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'post-parfait-griego',
      nombre: 'Parfait de yogur griego con avena, manzana y nueces',
      nota: 'Colación fresca de alta saciedad para tardes calurosas.',
      proteina: FUENTES.yogurGriego,
      carbohidrato: FUENTES.avena,
      grasa: FUENTES.almendras,
      verduraOFruta: {
        nombre: 'Manzana en cubos con canela',
        gramosBase: 130,
        kcal: 65,
        proteinaG: 0.4,
        carbsG: 17,
        grasasG: 0.2,
        incompatibleCon: ['bajo_fodmap'],
      },
    },
  ],
  cena: [
    {
      id: 'cen-pescado-camote',
      nombre: 'Filete de pescado blanco a la plancha con camote y ejotes',
      nota: 'Cena ligera de excelente digestibilidad nocturna; sazona con hierbas finas.',
      proteina: FUENTES.pescado,
      carbohidrato: FUENTES.camote,
      grasa: FUENTES.aceiteOliva,
      verduraOFruta: {
        nombre: 'Ejotes y calabacita al vapor',
        gramosBase: 160,
        kcal: 40,
        proteinaG: 2.5,
        carbsG: 7.5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'cen-tacos-pollo-comal',
      nombre: 'Tacos de pechuga asada al comal con aguacate y nopales',
      nota: 'Cena 100 % mexicana, rápida y saciante; controla la porción de tortillas de maíz.',
      proteina: FUENTES.pollo,
      carbohidrato: FUENTES.tortillas,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Nopales asados, cilantro y pepino',
        gramosBase: 160,
        kcal: 32,
        proteinaG: 2,
        carbsG: 6,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'cen-huevos-calabacita-arroz',
      nombre: 'Revuelto suave de claras y huevo con calabacita y arroz blanco',
      nota: 'Ideal para cenar sin pesadez; libre de lácteos, gluten, carnes rojas, pescados e irritantes.',
      proteina: FUENTES.huevosMix,
      carbohidrato: FUENTES.arroz,
      grasa: FUENTES.aceiteOliva,
      verduraOFruta: {
        nombre: 'Calabacita picada y espinaca salteada suave',
        gramosBase: 160,
        kcal: 35,
        proteinaG: 2.6,
        carbsG: 6,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'cen-salmon-papa',
      nombre: 'Salmón a la plancha con papa hervida y calabacitas',
      nota: 'Rico en ácidos grasos omega-3 antiinflamatorios y fácil de preparar en sartén.',
      proteina: FUENTES.salmon,
      carbohidrato: FUENTES.papa,
      grasa: FUENTES.aceiteOliva,
      verduraOFruta: {
        nombre: 'Calabacitas y espinaca salteada',
        gramosBase: 160,
        kcal: 38,
        proteinaG: 2.5,
        carbsG: 6.5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'cen-panela-nopales',
      nombre: 'Queso panela asado con nopales, tortillas de maíz y aguacate',
      nota: 'Cena rápida en comal; agrega orégano o epazote para sabor tradicional mexicano.',
      proteina: FUENTES.panela,
      carbohidrato: FUENTES.tortillas,
      grasa: FUENTES.aguacate,
      verduraOFruta: {
        nombre: 'Nopales asados y lechuga fresca',
        gramosBase: 160,
        kcal: 32,
        proteinaG: 2,
        carbsG: 6,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
    {
      id: 'cen-pavo-papa-chayote',
      nombre: 'Pechuga de pavo en cubos a la plancha con papa y chayote',
      nota: 'Cena limpia de bajo residuo y alta proteína; excelente para noches con reflujo o inflamación.',
      proteina: FUENTES.pavo,
      carbohidrato: FUENTES.papa,
      grasa: FUENTES.aceiteOliva,
      verduraOFruta: {
        nombre: 'Chayote y zanahoria al vapor',
        gramosBase: 160,
        kcal: 42,
        proteinaG: 1.8,
        carbsG: 8.5,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
  ],
};

// Reparto porcentual por momento según día de entreno vs. descanso
const DISTRIBUCION_ENTRENO: Record<
  MomentoComida,
  {p: number; c: number; g: number; hora: string; label: string}
> = {
  desayuno: {p: 0.25, c: 0.24, g: 0.28, hora: '08:00', label: 'Desayuno'},
  comida: {p: 0.30, c: 0.34, g: 0.32, hora: '14:00', label: 'Comida fuerte'},
  postentreno: {p: 0.22, c: 0.24, g: 0.15, hora: '17:30', label: 'Pre / Post Entreno'},
  cena: {p: 0.23, c: 0.18, g: 0.25, hora: '21:00', label: 'Cena'},
};

const DISTRIBUCION_DESCANSO: Record<
  MomentoComida,
  {p: number; c: number; g: number; hora: string; label: string}
> = {
  desayuno: {p: 0.26, c: 0.28, g: 0.30, hora: '09:00', label: 'Desayuno'},
  comida: {p: 0.30, c: 0.34, g: 0.30, hora: '14:30', label: 'Comida'},
  postentreno: {p: 0.20, c: 0.20, g: 0.18, hora: '18:00', label: 'Colación'},
  cena: {p: 0.24, c: 0.18, g: 0.22, hora: '21:00', label: 'Cena'},
};

const DIAS_NOMBRES: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

export function normalizarTextoFiltro(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(sin|no|evitar|alergia a la|alergia al|alergia a|intolerancia a la|intolerancia al|intolerancia a|nada de)\s+/i, '')
    .trim();
}

const SINONIMOS_TEXTO: Record<string, string[]> = {
  huevo: ['huevo', 'huevos', 'claras', 'omelette'],
  pollo: ['pollo', 'pechuga de pollo'],
  pavo: ['pavo'],
  res: ['res', 'bistec', 'molida', 'picadillo'],
  pescado: ['pescado', 'mojarra', 'tilapia', 'robalo', 'salmon', 'atun'],
  mariscos: ['pescado', 'mojarra', 'tilapia', 'robalo', 'salmon', 'atun', 'camaron'],
  lacteos: ['yogur', 'panela', 'queso', 'whey', 'leche', 'requeson'],
  frijoles: ['frijol', 'frijoles', 'lentejas'],
  frijol: ['frijol', 'frijoles'],
  maiz: ['maiz', 'tortilla', 'tortillas', 'chilaquiles', 'tacos'],
  tortilla: ['tortilla', 'tortillas', 'chilaquiles', 'tacos'],
  platano: ['platano'],
  papaya: ['papaya'],
  aguacate: ['aguacate'],
  nopal: ['nopal', 'nopales'],
  nopales: ['nopal', 'nopales'],
  camote: ['camote'],
  papa: ['papa'],
  arroz: ['arroz'],
  avena: ['avena'],
  calabacita: ['calabacita', 'calabacitas'],
  cilantro: ['cilantro'],
  chile: ['chile', 'salsa', 'picante'],
  picante: ['chile', 'salsa', 'picante'],
  nueces: ['almendra', 'nueces', 'cacahuate'],
  cacahuate: ['cacahuate'],
};

export function textoCoincideConRestriccion(
  textoObjetivo: string,
  restriccionesTexto: string[],
): boolean {
  if (restriccionesTexto.length === 0) return false;
  const objetivoNorm = normalizarTextoFiltro(textoObjetivo);
  if (!objetivoNorm) return false;

  for (const raw of restriccionesTexto) {
    const token = normalizarTextoFiltro(raw);
    if (token.length < 2) continue;

    const variantes = SINONIMOS_TEXTO[token] ?? [token];
    if (variantes.some((v) => objetivoNorm.includes(v))) {
      return true;
    }
  }
  return false;
}

function esPlatilloCompatible(
  tpl: PlantillaPlatillo,
  restricciones: RestriccionAlimentaria[],
  restriccionesTexto: string[] = [],
): boolean {
  if (restricciones.length > 0) {
    const bloqueadas = new Set<RestriccionAlimentaria>([
      ...(tpl.incompatibleCon ?? []),
      ...tpl.proteina.incompatibleCon,
      ...tpl.carbohidrato.incompatibleCon,
      ...tpl.grasa.incompatibleCon,
      ...tpl.verduraOFruta.incompatibleCon,
    ]);
    if (!restricciones.every((r) => !bloqueadas.has(r))) {
      return false;
    }
  }

  if (restriccionesTexto.length > 0) {
    const textoCompleto = [
      tpl.nombre,
      tpl.proteina.nombre,
      tpl.carbohidrato.nombre,
      tpl.grasa.nombre,
      tpl.verduraOFruta.nombre,
    ].join(' ');
    if (textoCoincideConRestriccion(textoCompleto, restriccionesTexto)) {
      return false;
    }
  }

  return true;
}

function obtenerOpcionesCompatibles(
  momento: MomentoComida,
  restricciones: RestriccionAlimentaria[],
  restriccionesTexto: string[] = [],
): PlantillaPlatillo[] {
  const filtradas = BANCO_PLATILLOS[momento].filter((tpl) =>
    esPlatilloCompatible(tpl, restricciones, restriccionesTexto),
  );
  if (filtradas.length > 0) return filtradas;

  // Respaldo dinámico: busca la primera proteína, carbohidrato y grasa que cumplan TODAS las restricciones
  const proteinasCandidatas = [
    FUENTES.pollo,
    FUENTES.pavo,
    FUENTES.huevosMix,
    FUENTES.pescado,
    FUENTES.proteinaVegetal,
    FUENTES.res,
  ];
  const carbsCandidatos = [
    FUENTES.arroz,
    FUENTES.papa,
    FUENTES.camote,
    FUENTES.tortillas,
    FUENTES.papaya,
  ];
  const grasasCandidatas = [FUENTES.aceiteOliva, FUENTES.aguacate, FUENTES.pepitas];

  const fuenteCompatible = (f: FuenteMacro) =>
    restricciones.every((r) => !f.incompatibleCon.includes(r)) &&
    !textoCoincideConRestriccion(f.nombre, restriccionesTexto);

  const prot = proteinasCandidatas.find(fuenteCompatible) ?? FUENTES.pollo;
  const carb = carbsCandidatos.find(fuenteCompatible) ?? FUENTES.arroz;
  const grasa = grasasCandidatas.find(fuenteCompatible) ?? FUENTES.aceiteOliva;

  return [
    {
      id: `fallback-${momento}`,
      nombre: `${prot.nombre} con ${carb.nombre.toLowerCase()} y verduras suaves`,
      nota: 'Combinación adaptada automáticamente a todas tus restricciones digestivas y personalizadas.',
      proteina: prot,
      carbohidrato: carb,
      grasa,
      verduraOFruta: {
        nombre: 'Verduras suaves de temporada al vapor',
        gramosBase: 160,
        kcal: 35,
        proteinaG: 2,
        carbsG: 7,
        grasasG: 0.2,
        incompatibleCon: [],
      },
    },
  ];
}

function formatearMedida(gramos: number, fuente: FuenteMacro): string {
  if (gramos <= 0) return '0 g';
  if (fuente.unidad) {
    const u = Math.max(0.5, Math.round((gramos / fuente.unidad.gramosPorUnidad) * 2) / 2);
    const etiqueta = u === 1 ? fuente.unidad.singular : fuente.unidad.plural;
    return `${gramos} g (~${u} ${etiqueta})`;
  }
  if (fuente.nombre.toLowerCase().includes('aceite')) {
    const cditas = Math.max(0.5, Math.round((gramos / 5) * 2) / 2);
    return `${gramos} ml (~${cditas} cdita${cditas === 1 ? '' : 's'})`;
  }
  return `${gramos} g`;
}

/**
 * Escala deterministamente los gramos de proteína, carbohidrato y grasa de una plantilla
 * compatible para ajustarse a la cuota de macros de esa comida.
 */
function construirComidaEscalada(
  diaSemana: number,
  momento: MomentoComida,
  opcionIndice: number,
  metaP: number,
  metaC: number,
  metaG: number,
  esDiaEntreno: boolean,
  objetivo: ObjetivoPrograma,
  restricciones: RestriccionAlimentaria[],
  restriccionesTexto: string[] = [],
): ComidaPlanificada {
  const opciones = obtenerOpcionesCompatibles(momento, restricciones, restriccionesTexto);
  const idx = ((opcionIndice % opciones.length) + opciones.length) % opciones.length;
  const tpl = opciones[idx];
  const dist = esDiaEntreno ? DISTRIBUCION_ENTRENO[momento] : DISTRIBUCION_DESCANSO[momento];

  const factorVerdura = objetivo === 'perder_grasa' || objetivo === 'bajar_peso' ? 1.25 : 1;
  const verduraG = Math.round((tpl.verduraOFruta.gramosBase * factorVerdura) / 10) * 10;
  const verduraP = tpl.verduraOFruta.proteinaG * factorVerdura;
  const verduraC = tpl.verduraOFruta.carbsG * factorVerdura;
  const verduraGrasa = tpl.verduraOFruta.grasasG * factorVerdura;

  const carbsRestantesInicial = Math.max(0, metaC - verduraC);
  let gramosCarb =
    tpl.carbohidrato.carbsPor100g > 0
      ? Math.round(((carbsRestantesInicial / tpl.carbohidrato.carbsPor100g) * 100) / 5) * 5
      : 0;
  gramosCarb = Math.max(0, Math.min(450, gramosCarb));

  const protDesdeCarb = (gramosCarb * tpl.carbohidrato.proteinaPor100g) / 100;

  const protRestante = Math.max(8, metaP - verduraP - protDesdeCarb * 0.85);
  let gramosProt =
    tpl.proteina.proteinaPor100g > 0
      ? Math.round(((protRestante / tpl.proteina.proteinaPor100g) * 100) / 5) * 5
      : 0;
  gramosProt = Math.max(30, Math.min(350, gramosProt));

  const carbsDesdeProt = (gramosProt * tpl.proteina.carbsPor100g) / 100;
  const carbsNeto = Math.max(0, metaC - verduraC - carbsDesdeProt);
  gramosCarb =
    tpl.carbohidrato.carbsPor100g > 0
      ? Math.round(((carbsNeto / tpl.carbohidrato.carbsPor100g) * 100) / 5) * 5
      : 0;
  gramosCarb = Math.max(0, Math.min(450, gramosCarb));

  const grasaDesdeProtYCarb =
    (gramosProt * tpl.proteina.grasasPor100g) / 100 +
    (gramosCarb * tpl.carbohidrato.grasasPor100g) / 100 +
    verduraGrasa;

  const grasaRestante = Math.max(0, metaG - grasaDesdeProtYCarb);
  let gramosGrasa =
    tpl.grasa.grasasPor100g > 0
      ? Math.round(((grasaRestante / tpl.grasa.grasasPor100g) * 100) / 5) * 5
      : 0;
  gramosGrasa = Math.max(0, Math.min(120, gramosGrasa));

  const proteinaTotal = Math.round(
    (gramosProt * tpl.proteina.proteinaPor100g) / 100 +
      (gramosCarb * tpl.carbohidrato.proteinaPor100g) / 100 +
      (gramosGrasa * tpl.grasa.proteinaPor100g) / 100 +
      verduraP,
  );

  const carbsTotal = Math.round(
    (gramosProt * tpl.proteina.carbsPor100g) / 100 +
      (gramosCarb * tpl.carbohidrato.carbsPor100g) / 100 +
      (gramosGrasa * tpl.grasa.carbsPor100g) / 100 +
      verduraC,
  );

  const grasasTotal = Math.round(
    (gramosProt * tpl.proteina.grasasPor100g) / 100 +
      (gramosCarb * tpl.carbohidrato.grasasPor100g) / 100 +
      (gramosGrasa * tpl.grasa.grasasPor100g) / 100 +
      verduraGrasa,
  );

  const caloriasTotal = proteinaTotal * 4 + carbsTotal * 4 + grasasTotal * 9;

  const ingredientes: IngredienteCalculado[] = [
    {
      nombre: tpl.proteina.nombre,
      cantidadG: gramosProt,
      medidaPractica: formatearMedida(gramosProt, tpl.proteina),
      categoria: tpl.proteina.categoria,
    },
  ];

  if (gramosCarb > 0) {
    ingredientes.push({
      nombre: tpl.carbohidrato.nombre,
      cantidadG: gramosCarb,
      medidaPractica: formatearMedida(gramosCarb, tpl.carbohidrato),
      categoria: tpl.carbohidrato.categoria,
    });
  }

  if (gramosGrasa > 0) {
    ingredientes.push({
      nombre: tpl.grasa.nombre,
      cantidadG: gramosGrasa,
      medidaPractica: formatearMedida(gramosGrasa, tpl.grasa),
      categoria: tpl.grasa.categoria,
    });
  }

  ingredientes.push({
    nombre: tpl.verduraOFruta.nombre,
    cantidadG: verduraG,
    medidaPractica: `${verduraG} g`,
    categoria: 'Frutas y verduras',
  });

  return {
    id: `plan-d${diaSemana}-${momento}-${tpl.id}`,
    momento,
    etiquetaMomento: dist.label,
    horarioSugerido: dist.hora,
    nombrePlatillo: tpl.nombre,
    opcionIndice: idx,
    totalOpciones: opciones.length,
    notaPreparacion: tpl.nota,
    ingredientes,
    calorias: caloriasTotal,
    proteinaG: proteinaTotal,
    carbohidratosG: carbsTotal,
    grasasG: grasasTotal,
  };
}

export function obtenerEstrategiaNutricionalObjetivo(
  objetivo: ObjetivoPrograma,
  restricciones: RestriccionAlimentaria[] = [],
  restriccionesTexto: string[] = [],
): {
  resumen: string;
  pautas: string[];
} {
  let base: {resumen: string; pautas: string[]};

  switch (objetivo) {
    case 'recomposicion':
      base = {
        resumen:
          'Menú mexicano alto en proteína repartida en 4 tomas, con más carbohidratos en días de entreno y déficit ligero sostenible.',
        pautas: [
          'Prioriza tortillas de maíz, arroz, papa o camote alrededor de tu entrenamiento.',
          'Mantén las 4 tomas de proteína repartidas cada 3.5 a 5 horas.',
          'En Sábado y Domingo baja carbohidratos y sostén la misma proteína.',
        ],
      };
      break;
    case 'perder_grasa':
      base = {
        resumen:
          'Platillos regionales de alta saciedad con +25 % de verduras (nopales, calabacita, chayote) y proteína alta para proteger músculo.',
        pautas: [
          'Usa proteínas magras (pollo, pavo, pescado blanco, claras) y mide el aguacate y aceite.',
          'Incluye verduras en desayuno, comida y cena para controlar el apetito.',
          'No recortes proteína en fin de semana; protege tu masa magra.',
        ],
      };
      break;
    case 'bajar_peso':
      base = {
        resumen:
          'Comida casera mexicana práctica y económica con porciones exactas, fibra alta y déficit moderado sostenible.',
        pautas: [
          'Toma 2.5 a 3.5 L de agua simple o agua de jamaica/limón sin azúcar.',
          'Respeta las porciones de tortillas, arroz y grasas saludables sin pasar hambre.',
          'Rota entre las opciones de cada comida usando ingredientes de mercado local.',
        ],
      };
      break;
    case 'ganar_musculo':
      base = {
        resumen:
          'Superávit limpio con carbohidratos regionales (maíz, arroz, papa, camote, avena) para máximo rendimiento en gimnasio.',
        pautas: [
          'No te saltes la colación post-entreno: ayuda a cubrir calorías sin pesadez digestiva.',
          'Aprovecha arroz, camote y tortillas de maíz para recargar glucógeno muscular.',
          'Acompaña el superávit con progresión doble estricta para ganar músculo limpio.',
        ],
      };
      break;
    case 'mantener':
      base = {
        resumen:
          'Plan regional mexicano equilibrado al 100 % de tu mantenimiento para sostener peso y mejorar marcas de fuerza.',
        pautas: [
          'Alterna entre las variantes compatibles para disfrutar variedad toda la semana.',
          'Mantén horarios y proteína estables también en sábado y domingo.',
          'Usa esta etapa para consolidar hábitos y recuperación metabólica.',
        ],
      };
      break;
  }

  const pautasRestricciones = restricciones
    .map((r) => RESTRICCIONES_ALIMENTARIAS[r]?.consejoPractico)
    .filter((t): t is string => Boolean(t));

  if (restriccionesTexto.length > 0) {
    pautasRestricciones.push(
      `Exclusiones personalizadas activas en tu menú: ${restriccionesTexto.join(', ')}.`,
    );
  }

  return {
    resumen: base.resumen,
    pautas: [...base.pautas, ...pautasRestricciones],
  };
}

/**
 * Genera el plan semanal completo (Lunes a Domingo) adaptado al objetivo,
 * las restricciones digestivas/salud (predefinidas y por texto) y los días de entreno vs. descanso.
 */
export function generarPlanAlimentacionSemanal(
  plan: PlanNutricional,
  objetivo: ObjetivoPrograma,
  plantillas: Pick<PlantillaRutina, 'diaSemana' | 'nombre' | 'esDescanso'>[],
  overridesOpciones: Record<string, number> = {},
  restricciones: RestriccionAlimentaria[] = [],
  restriccionesTexto: string[] = [],
): DiaPlanAlimentacion[] {
  const cfg = obtenerConfigObjetivo(objetivo);
  const offsetObjetivo: Record<ObjetivoPrograma, number> = {
    recomposicion: 0,
    perder_grasa: 0,
    bajar_peso: 1,
    ganar_musculo: 1,
    mantener: 2,
  };

  const dias: DiaPlanAlimentacion[] = [];
  const momentos: MomentoComida[] = ['desayuno', 'comida', 'postentreno', 'cena'];

  for (let d = 1; d <= 7; d++) {
    const diaSemana = d as 1 | 2 | 3 | 4 | 5 | 6 | 7;
    const plantillaDia = plantillas.find((p) => p.diaSemana === diaSemana);
    const esDiaEntreno = plantillaDia ? !plantillaDia.esDescanso : diaSemana <= 5;
    const macrosDia = esDiaEntreno ? plan.diaEntreno : plan.diaDescanso;
    const dist = esDiaEntreno ? DISTRIBUCION_ENTRENO : DISTRIBUCION_DESCANSO;

    const comidas: ComidaPlanificada[] = momentos.map((momento, mIdx) => {
      const claveOverride = `${diaSemana}-${momento}`;
      const compatibles = obtenerOpcionesCompatibles(momento, restricciones, restriccionesTexto);
      const opcionDefault = (diaSemana + mIdx + offsetObjetivo[cfg.id]) % compatibles.length;
      const opcionElegida =
        overridesOpciones[claveOverride] !== undefined
          ? overridesOpciones[claveOverride]
          : opcionDefault;

      return construirComidaEscalada(
        diaSemana,
        momento,
        opcionElegida,
        macrosDia.proteinaG * dist[momento].p,
        macrosDia.carbohidratosG * dist[momento].c,
        macrosDia.grasasG * dist[momento].g,
        esDiaEntreno,
        objetivo,
        restricciones,
        restriccionesTexto,
      );
    });

    const totalesPlan = comidas.reduce(
      (acc, c) => ({
        calorias: acc.calorias + c.calorias,
        proteinaG: acc.proteinaG + c.proteinaG,
        carbohidratosG: acc.carbohidratosG + c.carbohidratosG,
        grasasG: acc.grasasG + c.grasasG,
      }),
      {calorias: 0, proteinaG: 0, carbohidratosG: 0, grasasG: 0},
    );

    dias.push({
      diaSemana,
      nombreDia: DIAS_NOMBRES[diaSemana],
      esDiaEntreno,
      etiquetaEntreno: plantillaDia
        ? plantillaDia.esDescanso
          ? 'Descanso'
          : plantillaDia.nombre
        : esDiaEntreno
          ? 'Entreno'
          : 'Descanso',
      objetivoMacros: macrosDia,
      totalesPlan,
      comidas,
    });
  }

  return dias;
}

/**
 * Consolida todos los ingredientes del plan semanal en una lista de súper práctica.
 */
export function generarListaSuperSemanal(dias: DiaPlanAlimentacion[]): ItemListaSuper[] {
  const mapa = new Map<
    string,
    {categoria: IngredienteCalculado['categoria']; totalGramos: number}
  >();

  for (const dia of dias) {
    for (const comida of dia.comidas) {
      for (const ing of comida.ingredientes) {
        if (ing.cantidadG <= 0) continue;
        const existente = mapa.get(ing.nombre);
        if (existente) {
          existente.totalGramos += ing.cantidadG;
        } else {
          mapa.set(ing.nombre, {categoria: ing.categoria, totalGramos: ing.cantidadG});
        }
      }
    }
  }

  const ordenCat: Record<IngredienteCalculado['categoria'], number> = {
    Proteínas: 1,
    Carbohidratos: 2,
    'Grasas saludables': 3,
    'Frutas y verduras': 4,
  };

  return Array.from(mapa.entries())
    .map(([nombre, info]) => {
      const cantidadFormateada =
        info.totalGramos >= 1000
          ? `${(info.totalGramos / 1000).toFixed(2)} kg`
          : `${Math.round(info.totalGramos)} g`;
      return {
        nombre,
        categoria: info.categoria,
        totalGramos: Math.round(info.totalGramos),
        cantidadFormateada,
      };
    })
    .sort((a, b) => {
      const diffCat = ordenCat[a.categoria] - ordenCat[b.categoria];
      if (diffCat !== 0) return diffCat;
      return b.totalGramos - a.totalGramos;
    });
}
