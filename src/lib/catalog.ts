import type { Discipline, Level, RoutineTemplate } from './types';

export const LEVEL_NAMES = ['Fácil', 'Intermedio', 'Difícil', 'Modo Diablo'] as const;
export const LEVEL_EMOJI = ['🟢', '🟡', '🔴', '😈'] as const;

export const DISCIPLINE_INFO: Record<Discipline, { nombre: string; emoji: string; color: string }> = {
  cardio: { nombre: 'Cardio', emoji: '🏃', color: '#3DDC97' },
  fuerza: { nombre: 'Fuerza', emoji: '🏋️', color: '#FF5A36' },
  potencia: { nombre: 'Potencia', emoji: '💥', color: '#FFB020' },
  velocidad: { nombre: 'Velocidad', emoji: '⚡', color: '#4DA3FF' },
};

/**
 * Velocidades de trotadora:
 *  {s:a:b|texto}  → rango a·v5k – b·v5k km/h (o "texto" si no hay tiempo en 5 km)
 *  {v:a|texto}    → valor único a·v5k km/h
 * donde v5k es la velocidad media del usuario en sus 5 km.
 */
const CALENTAMIENTO_DINAMICO = {
  nombre: 'Calentamiento dinámico',
  detalle: 'Trote suave, movilidad de cadera y tobillo, skipping, zancadas y 2 aceleraciones progresivas',
  min: 10,
  escalable: false,
};

export const CATALOG: RoutineTemplate[] = [
  // ───────────── CARDIO (trotadora) ─────────────
  {
    id: 'cardio-0',
    discipline: 'cardio',
    level: 0,
    titulo: 'Caminata y trote',
    enfoque: 'Base aeróbica',
    rpeObjetivo: 5,
    piernas: false,
    bloques: [
      { nombre: 'Calentamiento', detalle: 'Caminar a 5 km/h, inclinación 1%', min: 5, escalable: false },
      {
        nombre: 'Intervalos trote / caminata',
        detalle: '1 min trotando a {s:0.62:0.7|7–8} km/h + 2 min caminando a 5,5 km/h',
        series: 5,
        min: 15,
        escalable: true,
      },
      { nombre: 'Enfriamiento', detalle: 'Caminar a 4,5 km/h', min: 5, escalable: false },
    ],
    avisos: ['Usa el clip de seguridad de la trotadora.'],
  },
  {
    id: 'cardio-1',
    discipline: 'cardio',
    level: 1,
    titulo: 'Intervalos 2×2',
    enfoque: 'Umbral aeróbico',
    rpeObjetivo: 7,
    piernas: false,
    bloques: [
      { nombre: 'Calentamiento', detalle: 'Trote a {s:0.55:0.62|6–7} km/h, inclinación 1%', min: 5, escalable: false },
      {
        nombre: 'Intervalos',
        detalle: '2 min rápido a {s:0.88:0.97|10–11} km/h + 2 min suave a {v:0.63|7} km/h',
        series: 5,
        min: 20,
        escalable: true,
      },
      { nombre: 'Enfriamiento', detalle: 'Caminar o trote muy suave', min: 5, escalable: false },
    ],
    avisos: ['Usa el clip de seguridad de la trotadora.'],
  },
  {
    id: 'cardio-2',
    discipline: 'cardio',
    level: 2,
    titulo: 'Pirámide con inclinación + sprints',
    enfoque: 'Potencia aeróbica',
    rpeObjetivo: 8,
    piernas: true,
    bloques: [
      { nombre: 'Calentamiento', detalle: 'Trote a {s:0.65:0.72|7–8} km/h', min: 5, escalable: false },
      {
        nombre: 'Pirámide',
        detalle:
          'A {s:0.9:0.98|10–11} km/h: 1 min 2% · 2 min 4% · 3 min 6% · 2 min 4% · 1 min 2%. Entre bloques 1 min a 6 km/h y 1%',
        min: 13,
        escalable: true,
      },
      {
        nombre: 'Sprints',
        detalle: '30 s a {s:1.35:1.45|15–16} km/h + 60 s caminando',
        series: 6,
        min: 9,
        escalable: true,
      },
      { nombre: 'Enfriamiento', detalle: 'Caminar y estirar', min: 5, escalable: false },
    ],
    avisos: ['Usa el clip de seguridad de la trotadora.', 'Para si sientes mareo o dolor en el pecho.'],
  },
  {
    id: 'cardio-3',
    discipline: 'cardio',
    level: 3,
    titulo: 'Modo Diablo en trotadora',
    enfoque: 'Capacidad anaeróbica',
    rpeObjetivo: 9,
    piernas: true,
    bloques: [
      { nombre: 'Calentamiento progresivo', detalle: 'Subir de 6 a 9 km/h', min: 6, escalable: false },
      {
        nombre: 'Bloque 1 · Sprints',
        detalle: '20 s a {s:1.45:1.55|16–17} km/h + 40 s en los rieles laterales (sin parar la banda)',
        series: 8,
        min: 8,
        escalable: true,
      },
      { nombre: 'Transición', detalle: 'Caminar 2 min', min: 2, escalable: false },
      {
        nombre: 'Bloque 2 · Cuesta',
        detalle: '6 km/h con inclinación 12–15%, sin agarrarse de las barras',
        min: 8,
        escalable: true,
      },
      { nombre: 'Transición', detalle: 'Caminar 2 min en plano', min: 2, escalable: false },
      {
        nombre: 'Bloque 3 · Escalera',
        detalle: '1 min en cada velocidad de {v:1.0|11} a {v:1.35|15} km/h + 90 s de recuperación',
        series: 2,
        min: 13,
        escalable: true,
      },
      { nombre: 'Enfriamiento', detalle: 'Caminar y estirar', min: 5, escalable: false },
    ],
    avisos: [
      'Máximo 1–2 veces por semana.',
      'Usa el clip de seguridad. Para ante mareo, dolor en el pecho o falta de aire que no se recupera.',
    ],
  },

  // ───────────── FUERZA (hipertrofia) ─────────────
  {
    id: 'fuerza-0-full',
    discipline: 'fuerza',
    level: 0,
    titulo: 'Cuerpo completo',
    enfoque: 'Técnica y base muscular',
    rpeObjetivo: 6,
    piernas: true,
    bloques: [
      { nombre: 'Movilidad general', min: 5, escalable: false },
      { nombre: 'Sentadilla en máquina', series: 3, reps: '10–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Press de pecho', series: 3, reps: '10–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Jalón al pecho', series: 3, reps: '10–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Remo en máquina', series: 3, reps: '10–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Prensa', series: 3, reps: '10–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Plancha', series: 3, reps: '30–45 s', descanso: '60 s', min: 4, escalable: true },
    ],
    avisos: ['Deja 2–3 repeticiones en reserva en cada serie.'],
  },
  {
    id: 'fuerza-1-torso',
    discipline: 'fuerza',
    level: 1,
    titulo: 'Torso',
    enfoque: 'Hipertrofia',
    rpeObjetivo: 7,
    piernas: false,
    bloques: [
      { nombre: 'Movilidad de hombro', min: 5, escalable: false },
      { nombre: 'Press banca', series: 4, reps: '8–10', descanso: '2 min', min: 10, escalable: true },
      { nombre: 'Remo con barra', series: 4, reps: '8–10', descanso: '2 min', min: 10, escalable: true },
      { nombre: 'Press militar', series: 3, reps: '8–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Dominadas asistidas', series: 3, reps: '8–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Bíceps + tríceps (superserie)', series: 3, reps: '10–12', descanso: '60 s', min: 6, escalable: true },
    ],
    avisos: ['Deja 1–2 repeticiones en reserva.'],
  },
  {
    id: 'fuerza-1-pierna',
    discipline: 'fuerza',
    level: 1,
    titulo: 'Pierna',
    enfoque: 'Hipertrofia',
    rpeObjetivo: 7,
    piernas: true,
    bloques: [
      { nombre: 'Movilidad de cadera y tobillo', min: 5, escalable: false },
      { nombre: 'Sentadilla', series: 4, reps: '8–10', descanso: '2 min', min: 11, escalable: true },
      { nombre: 'Peso muerto rumano', series: 3, reps: '8–10', descanso: '2 min', min: 8, escalable: true },
      { nombre: 'Prensa', series: 3, reps: '10–12', descanso: '90 s', min: 7, escalable: true },
      { nombre: 'Curl femoral', series: 3, reps: '10–12', descanso: '60 s', min: 5, escalable: true },
      { nombre: 'Pantorrilla', series: 3, reps: '12–15', descanso: '60 s', min: 4, escalable: true },
    ],
    avisos: ['Deja 1–2 repeticiones en reserva.'],
  },
  ...(['empuje', 'tiron', 'pierna'] as const).flatMap((parte) =>
    ([2, 3] as const).map((level): RoutineTemplate => {
      const diablo = level === 3;
      const base: Record<typeof parte, { titulo: string; ej: [string, string, boolean][] }> = {
        empuje: {
          titulo: 'Empuje',
          ej: [
            ['Press banca', '6–10', true],
            ['Press inclinado con mancuernas', '8–12', true],
            ['Press militar', '6–10', true],
            ['Elevaciones laterales', '12–15', false],
            ['Extensión de tríceps en polea', '12–15', false],
          ],
        },
        tiron: {
          titulo: 'Tirón',
          ej: [
            ['Dominadas', '6–10', true],
            ['Remo con barra', '6–10', true],
            ['Jalón al pecho agarre neutro', '8–12', true],
            ['Face pulls', '12–15', false],
            ['Curl de bíceps', '12–15', false],
          ],
        },
        pierna: {
          titulo: 'Pierna',
          ej: [
            ['Sentadilla', '6–10', true],
            ['Peso muerto rumano', '6–10', true],
            ['Zancadas búlgaras', '8–12', true],
            ['Curl femoral', '12–15', false],
            ['Pantorrilla', '12–15', false],
          ],
        },
      };
      const b = base[parte];
      return {
        id: `fuerza-${level}-${parte}`,
        discipline: 'fuerza',
        level,
        titulo: diablo ? `${b.titulo} · Diablo` : b.titulo,
        enfoque: diablo ? 'Hipertrofia con técnicas de intensidad' : 'Hipertrofia',
        rpeObjetivo: diablo ? 9 : 8,
        piernas: parte === 'pierna',
        bloques: [
          { nombre: 'Calentamiento y series de aproximación', min: 6, escalable: false },
          ...b.ej.map(([nombre, reps, basico], i) => ({
            nombre,
            series: 4,
            reps,
            descanso: basico ? '2 min' : '75 s',
            detalle:
              diablo && i === b.ej.length - 1
                ? 'Última serie: drop set + rest-pause. Bajada lenta (3–4 s)'
                : !basico
                  ? 'Última serie al fallo'
                  : undefined,
            min: basico ? 10 : 6,
            escalable: true,
          })),
        ],
        avisos: diablo
          ? ['Sostén este nivel máximo 4–6 semanas seguidas y luego descarga.']
          : ['Básicos: 1 repetición en reserva. Aislamiento: al fallo en la última serie.'],
      };
    }),
  ),

  // ───────────── POTENCIA ─────────────
  {
    id: 'potencia-0',
    discipline: 'potencia',
    level: 0,
    titulo: 'Potencia básica',
    enfoque: 'Aprender a saltar y lanzar',
    rpeObjetivo: 6,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      { nombre: 'Saltos de rana', series: 3, reps: '5', descanso: '2 min', min: 6, escalable: true },
      { nombre: 'Salto al cajón bajo', series: 3, reps: '5', descanso: '2 min', min: 6, escalable: true },
      { nombre: 'Lanzamiento de balón medicinal al pecho', series: 3, reps: '6', descanso: '2 min', min: 6, escalable: true },
      { nombre: 'Plancha lateral', series: 2, reps: '30 s por lado', descanso: '45 s', min: 4, escalable: true },
    ],
    avisos: ['Máxima intención en cada repetición. Termina si pierdes explosividad.'],
  },
  {
    id: 'potencia-1',
    discipline: 'potencia',
    level: 1,
    titulo: 'Saltos y kettlebell',
    enfoque: 'Potencia de cadera',
    rpeObjetivo: 7,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      { nombre: 'Salto al cajón alto', series: 4, reps: '4', descanso: '2–3 min', min: 9, escalable: true },
      { nombre: 'Swing con kettlebell', series: 4, reps: '8', descanso: '2 min', min: 8, escalable: true },
      { nombre: 'Lanzamiento rotacional con balón medicinal', series: 3, reps: '5 por lado', descanso: '2 min', min: 7, escalable: true },
      { nombre: 'Salto a una pierna', series: 3, reps: '4 por pierna', descanso: '2 min', min: 6, escalable: true },
    ],
    avisos: ['Descansos completos: la calidad importa más que el cansancio.'],
  },
  {
    id: 'potencia-2',
    discipline: 'potencia',
    level: 2,
    titulo: 'Olímpicos y saltos',
    enfoque: 'Producción de fuerza rápida',
    rpeObjetivo: 8,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      { nombre: 'Hang clean o power clean', series: 5, reps: '3', descanso: '2–3 min', min: 12, escalable: true },
      { nombre: 'Salto con barra ligera', series: 4, reps: '4', descanso: '2 min', min: 8, escalable: true },
      { nombre: 'Saltos laterales a una pierna', series: 3, reps: '5 por pierna', descanso: '2 min', min: 7, escalable: true },
      { nombre: 'Lanzamiento de balón medicinal por encima de la cabeza', series: 3, reps: '5', descanso: '90 s', min: 5, escalable: true },
    ],
    avisos: ['Técnica primero en los olímpicos. Si no los dominas, cámbialos por swing pesado.'],
  },
  {
    id: 'potencia-3',
    discipline: 'potencia',
    level: 3,
    titulo: 'Contraste · Diablo',
    enfoque: 'Potenciación post-activación',
    rpeObjetivo: 9,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      {
        nombre: 'Contraste',
        detalle: 'Sentadilla pesada ×3 e inmediatamente 4 saltos máximos',
        series: 5,
        descanso: '3 min',
        min: 18,
        escalable: true,
      },
      { nombre: 'Depth jumps', series: 4, reps: '4', descanso: '2 min', min: 8, escalable: true },
      { nombre: 'Empuje de trineo pesado', series: 5, reps: '15 m', descanso: '2 min', min: 9, escalable: true },
    ],
    avisos: ['Requiere buena base de fuerza (nivel Difícil en fuerza).'],
  },

  // ───────────── VELOCIDAD ─────────────
  {
    id: 'velocidad-0',
    discipline: 'velocidad',
    level: 0,
    titulo: 'Técnica de carrera',
    enfoque: 'Mecánica y aceleración',
    rpeObjetivo: 6,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      { nombre: 'Drills: skipping A, skipping B, talones', series: 3, reps: '20 m cada uno', descanso: 'caminar de vuelta', min: 8, escalable: true },
      { nombre: 'Aceleraciones', detalle: 'Al 80–90%', series: 6, reps: '20 m', descanso: '90 s', min: 8, escalable: true },
      { nombre: 'Movilidad final', min: 4, escalable: false },
    ],
    avisos: ['Superficie plana y antideslizante. Nada de sprints con fatiga de pierna.'],
  },
  {
    id: 'velocidad-1',
    discipline: 'velocidad',
    level: 1,
    titulo: 'Sprints cortos',
    enfoque: 'Aceleración',
    rpeObjetivo: 7,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      { nombre: 'Drills de carrera', series: 2, reps: '20 m cada uno', min: 5, escalable: true },
      { nombre: 'Sprints', detalle: 'Al 95%', series: 6, reps: '30 m', descanso: '2 min', min: 12, escalable: true },
      { nombre: 'Sprints en cuesta corta', series: 4, reps: '8 s', descanso: 'bajar caminando', min: 6, escalable: true },
    ],
    avisos: ['Descanso completo entre sprints. Si te vuelves más lento, termina.'],
  },
  {
    id: 'velocidad-2',
    discipline: 'velocidad',
    level: 2,
    titulo: 'Velocidad máxima',
    enfoque: 'Velocidad y resistencia a la velocidad',
    rpeObjetivo: 8,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      { nombre: 'Drills de carrera', series: 2, reps: '20 m cada uno', min: 5, escalable: true },
      { nombre: 'Sprints', detalle: 'Al 100%', series: 6, reps: '40–60 m', descanso: '3 min', min: 18, escalable: true },
      { nombre: 'Sprints en cuesta', series: 6, reps: '10 s', descanso: 'bajar caminando', min: 8, escalable: true },
    ],
    avisos: ['Descanso completo entre sprints.'],
  },
  {
    id: 'velocidad-3',
    discipline: 'velocidad',
    level: 3,
    titulo: 'Sprints volantes · Diablo',
    enfoque: 'Velocidad máxima absoluta',
    rpeObjetivo: 9,
    piernas: true,
    bloques: [
      CALENTAMIENTO_DINAMICO,
      { nombre: 'Drills + 3 aceleraciones progresivas', min: 6, escalable: false },
      { nombre: 'Sprints volantes', detalle: '20 m de impulso + 30 m a máxima velocidad', series: 6, descanso: '3–4 min', min: 20, escalable: true },
      { nombre: 'Sprints con trineo', series: 5, reps: '20 m', descanso: '2–3 min', min: 12, escalable: true },
    ],
    avisos: ['Solo con piernas frescas. No lo hagas el día después de pierna pesada.'],
  },
];

export const RECOVERY_TEMPLATE: RoutineTemplate = {
  id: 'recuperacion',
  discipline: 'cardio',
  level: 0,
  titulo: 'Recuperación activa',
  enfoque: 'Bajar el estrés y recuperar',
  rpeObjetivo: 3,
  piernas: false,
  bloques: [
    { nombre: 'Caminata o bici suave', detalle: 'Ritmo en el que puedas conversar', min: 15, escalable: false },
    { nombre: 'Movilidad', detalle: 'Cadera, columna torácica, tobillos y hombros', min: 8, escalable: false },
    { nombre: 'Respiración', detalle: '4 s inhalar · 6 s exhalar', min: 3, escalable: false },
  ],
};

export function templatesFor(discipline: Discipline, level: Level): RoutineTemplate[] {
  return CATALOG.filter((t) => t.discipline === discipline && t.level === level);
}

export function templateById(id: string): RoutineTemplate | undefined {
  if (id === RECOVERY_TEMPLATE.id) return RECOVERY_TEMPLATE;
  return CATALOG.find((t) => t.id === id);
}
