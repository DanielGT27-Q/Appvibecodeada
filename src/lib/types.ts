export type Discipline = 'cardio' | 'fuerza' | 'potencia' | 'velocidad';
export const DISCIPLINES: Discipline[] = ['cardio', 'fuerza', 'potencia', 'velocidad'];

/** 0 = Fácil, 1 = Intermedio, 2 = Difícil, 3 = Modo Diablo */
export type Level = 0 | 1 | 2 | 3;

export type Experience = 'principiante' | 'intermedio' | 'avanzado';
export type Occupation = 'estudiante' | 'trabajo' | 'ambos';

/** Dónde ocurre un compromiso. 'virtual' = desde casa; 'otro' = sin trayecto conocido. */
export type Lugar = 'universidad' | 'trabajo' | 'virtual' | 'otro';

/** Dónde entrena el usuario. */
export type LugarEntreno = 'casa' | 'universidad' | 'trabajo';

/** Bloque ocupado de un día, en horas 'HH:MM' (24 h). */
export interface Busy {
  inicio: string;
  fin: string;
  titulo?: string;
  /** Si no se indica, se deduce del título y de la ocupación del usuario. */
  lugar?: Lugar;
}

export type Momento = 'manana' | 'mediodia' | 'tarde' | 'noche' | 'cualquiera';

export interface Horario {
  /** Franja del día en la que se puede entrenar */
  ventanaInicio: string;
  ventanaFin: string;
  /** Momento preferido para entrenar */
  preferencia: Momento;
  /** Minutos de margen antes y después (cambiarse, ducha) */
  margen: number;
  /** Dónde entrena (gimnasio cerca de casa, de la U o del trabajo) */
  entrenoEn?: LugarEntreno;
  /** Minutos por trayecto (sólo ida) desde casa */
  trayectos?: { universidad: number; trabajo: number };
}

/** Índice 0 = lunes ... 6 = domingo */
export interface DayAvailability {
  disponible: boolean;
  /** Horas de clase + estudio + trabajo ese día (si no hay bloques) */
  horasOcupadas: number;
  /** Horario semanal fijo (clases, trabajo). Si existe, manda sobre horasOcupadas. */
  bloques?: Busy[];
}

export interface CalendarImport {
  fuente: 'enlace' | 'archivo';
  url?: string;
  importadoEn: string;
  desde: string;
  hasta: string;
  /** Eventos ocupados por fecha (YYYY-MM-DD) */
  eventos: Record<string, Busy[]>;
  /** Eventos que parecen parciales o entregas */
  alertas: { date: string; titulo: string }[];
  totalEventos: number;
}

export interface Recordatorios {
  activos: boolean;
  minutosAntes: number;
}

export interface Profile {
  nombre: string;
  ocupacion: Occupation;
  experiencia: Experience;
  /** Tiempo en 5 km en minutos, null si no lo sabe */
  tiempo5k: number | null;
  objetivos: Discipline[];
  principal: Discipline;
  sesionesSemana: number;
  minutosMax: number;
  semana: DayAvailability[]; // length 7
  horario?: Horario;
  creadoEn: string;
}

export interface Block {
  nombre: string;
  detalle?: string;
  series?: number;
  reps?: string;
  descanso?: string;
  /** Minutos estimados del bloque a volumen completo */
  min: number;
  /** Si se puede recortar en versión exprés (calentamiento/enfriamiento no) */
  escalable: boolean;
}

export interface RoutineTemplate {
  id: string;
  discipline: Discipline;
  level: Level;
  titulo: string;
  enfoque: string;
  rpeObjetivo: number;
  bloques: Block[];
  avisos?: string[];
  /** Lleva mucha carga en piernas / sistema nervioso */
  piernas: boolean;
}

export interface PlannedSession {
  date: string;
  templateId: string;
  discipline: Discipline;
  level: Level;
  titulo: string;
  enfoque: string;
  rpeObjetivo: number;
  bloques: Block[];
  minutos: number;
  expres: boolean;
  notas: string[];
  avisos: string[];
  /** Hora programada 'HH:MM' */
  hora?: string;
  horaFin?: string;
  /** true si la hora se calculó sin un horario real (sólo con horas ocupadas) */
  horaAproximada?: boolean;
  /** true si el usuario la movió a mano */
  horaManual?: boolean;
  /** Clave del ajuste manual (para poder deshacerlo) */
  overrideKey?: string;
}

/** Sesión movida a mano por el usuario (arrastrando en el calendario). */
export interface SessionOverride {
  /** Día en que el plan automático puso la sesión */
  from: string;
  templateId: string;
  /** Día y hora elegidos */
  to: string;
  hora: string;
}

export interface DayPlan {
  date: string;
  weekday: number;
  disponible: boolean;
  horasOcupadas: number;
  /** Bloques ocupados del día (horario semanal + calendario importado) */
  bloques: Busy[];
  /** Tiempo no disponible para entrenar contando trayectos (para dibujarlo) */
  ocupadoConTrayectos: { inicio: string; fin: string }[];
  session: PlannedSession | null;
}

export interface WeekPlan {
  weekStart: string;
  days: DayPlan[];
  notas: string[];
  factorVolumen: number;
}

export interface Checkin {
  date: string;
  sueno: number; // 1-5 (5 = durmió muy bien)
  energia: number; // 1-5
  dolor: number; // 1-5 (5 = mucho dolor muscular)
  estres: number; // 1-5 (5 = muy estresado)
}

export interface SessionLog {
  id: string;
  date: string;
  discipline: Discipline;
  level: Level;
  templateId: string;
  titulo: string;
  minutos: number;
  rpe: number;
  bloquesHechos: number;
  bloquesTotal: number;
  notas: string;
}

export interface WeekFlags {
  examenes: boolean;
  pesada: boolean;
}

export interface AppState {
  version: 1;
  profile: Profile | null;
  levels: Record<Discipline, Level>;
  logs: SessionLog[];
  checkins: Record<string, Checkin>;
  weekFlags: Record<string, WeekFlags>;
  calendario: CalendarImport | null;
  recordatorios: Recordatorios;
  /** Ajustes manuales de hora/día, por clave `${from}|${templateId}` */
  overrides: Record<string, SessionOverride>;
}
