/**
 * Motor de personalización de Ritmo.
 *
 * 1. Niveles iniciales por disciplina (evaluación del onboarding).
 * 2. Plan semanal: cuántas sesiones, de qué disciplina y en qué días, según la
 *    disponibilidad, las horas de estudio/trabajo de cada día, las semanas de
 *    exámenes y la carga de entrenamiento reciente (ACWR).
 * 3. Ajuste diario según el check-in de disponibilidad (sueño, energía, dolor, estrés).
 * 4. Progresión: sugiere subir o bajar de nivel a partir del RPE registrado.
 */
import { CATALOG, LEVEL_NAMES, RECOVERY_TEMPLATE, templatesFor } from './catalog';
import { addDays, DIAS, daysBetween, startOfWeek, weekdayOf } from './dates';
import { approxBlocks, busyHours, DEFAULT_HORARIO, expandBusy, findSlot, fromMin, maxTrainable, toMin } from './time';
import type {
  AppState,
  Block,
  Busy,
  Checkin,
  DayPlan,
  Discipline,
  Level,
  PlannedSession,
  Profile,
  RoutineTemplate,
  SessionLog,
  WeekPlan,
} from './types';
import { DISCIPLINES } from './types';

// ─────────────────────────── Niveles iniciales ───────────────────────────

export function initialLevels(p: Pick<Profile, 'experiencia' | 'tiempo5k'>): Record<Discipline, Level> {
  const exp: Level = p.experiencia === 'principiante' ? 0 : p.experiencia === 'intermedio' ? 1 : 2;

  let cardio: Level;
  if (p.tiempo5k == null) cardio = exp === 2 ? 1 : 0;
  else if (p.tiempo5k > 40) cardio = 0;
  else if (p.tiempo5k > 32) cardio = 1;
  else if (p.tiempo5k > 23) cardio = 2;
  else cardio = 3;

  // Modo Diablo nunca se asigna de entrada en fuerza, potencia ni velocidad.
  return { cardio, fuerza: exp, potencia: exp, velocidad: exp };
}

// ─────────────────────────── Carga (ACWR) ───────────────────────────

export const sessionLoad = (l: Pick<SessionLog, 'rpe' | 'minutos'>) => l.rpe * l.minutos;

export interface AcwrResult {
  aguda: number; // carga de los últimos 7 días
  cronica: number; // promedio semanal de los últimos 28 días
  ratio: number | null;
  zona: 'sin datos' | 'baja' | 'óptima' | 'precaución' | 'riesgo';
}

export function computeACWR(logs: SessionLog[], today: string): AcwrResult {
  let aguda = 0;
  let total28 = 0;
  for (const l of logs) {
    const d = daysBetween(l.date, today);
    if (d < 0 || d >= 28) continue;
    total28 += sessionLoad(l);
    if (d < 7) aguda += sessionLoad(l);
  }
  const cronica = total28 / 4;
  // Con menos de 2 semanas de historial el ratio no es fiable.
  const first = logs.reduce<string | null>((m, l) => (m == null || l.date < m ? l.date : m), null);
  if (!first || daysBetween(first, today) < 14 || cronica === 0) {
    return { aguda, cronica, ratio: null, zona: 'sin datos' };
  }
  const ratio = aguda / cronica;
  const zona = ratio < 0.8 ? 'baja' : ratio <= 1.3 ? 'óptima' : ratio <= 1.5 ? 'precaución' : 'riesgo';
  return { aguda, cronica, ratio, zona };
}

export function weeklyLoads(logs: SessionLog[], today: string, weeks = 6): { weekStart: string; carga: number }[] {
  const current = startOfWeek(today);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(current, -7 * i);
    const we = addDays(ws, 7);
    const carga = logs.filter((l) => l.date >= ws && l.date < we).reduce((s, l) => s + sessionLoad(l), 0);
    out.push({ weekStart: ws, carga });
  }
  return out;
}

// ─────────────────────────── Velocidades personalizadas ───────────────────────────

const round05 = (x: number) => Math.round(x * 2) / 2;
const fmt = (x: number) => String(Math.min(20, round05(x))).replace('.', ',');

export function personalizeText(text: string, tiempo5k: number | null): string {
  const v = tiempo5k ? 5 / (tiempo5k / 60) : null;
  return text
    .replace(/\{s:([\d.]+):([\d.]+)\|([^}]+)\}/g, (_, a, b, def) =>
      v ? `${fmt(Number(a) * v)}–${fmt(Number(b) * v)}` : def,
    )
    .replace(/\{v:([\d.]+)\|([^}]+)\}/g, (_, a, def) => (v ? fmt(Number(a) * v) : def));
}

// ─────────────────────────── Construcción de sesiones ───────────────────────────

export const fullMinutes = (t: RoutineTemplate) => t.bloques.reduce((s, b) => s + b.min, 0);

function scaleBlocks(bloques: Block[], f: number): Block[] {
  if (f >= 0.999) return bloques;
  return bloques.map((b) => {
    if (!b.escalable) return b;
    return {
      ...b,
      series: b.series ? Math.max(1, Math.round(b.series * f)) : undefined,
      min: Math.max(2, Math.round(b.min * f)),
    };
  });
}

export function buildSession(
  t: RoutineTemplate,
  date: string,
  factor: number,
  tiempo5k: number | null,
  notas: string[] = [],
): PlannedSession {
  const f = Math.max(0.4, Math.min(1, factor));
  const bloques = scaleBlocks(t.bloques, f).map((b) => ({
    ...b,
    detalle: b.detalle ? personalizeText(b.detalle, tiempo5k) : undefined,
  }));
  return {
    date,
    templateId: t.id,
    discipline: t.discipline,
    level: t.level,
    titulo: t.titulo,
    enfoque: t.enfoque,
    rpeObjetivo: t.rpeObjetivo,
    bloques,
    minutos: bloques.reduce((s, b) => s + b.min, 0),
    expres: f < 0.95,
    notas,
    avisos: t.avisos ?? [],
  };
}

// ─────────────────────────── Plan semanal ───────────────────────────

/** Reparte N sesiones entre los objetivos: el principal pesa el doble. */
export function allocateSessions(p: Pick<Profile, 'objetivos' | 'principal'>, n: number): Discipline[] {
  const objetivos = p.objetivos.length ? p.objetivos : [p.principal];
  const ordered = [p.principal, ...objetivos.filter((d) => d !== p.principal)];
  if (n <= ordered.length) return ordered.slice(0, n);

  const counts = new Map<Discipline, number>(ordered.map((d) => [d, 1]));
  const weights = ordered.map((d) => (d === p.principal ? 2 : 1));
  const wSum = weights.reduce((a, b) => a + b, 0);
  const extra = n - ordered.length;
  const ideal = ordered.map((_, i) => (weights[i] / wSum) * extra);
  const floors = ideal.map(Math.floor);
  let rest = extra - floors.reduce((a, b) => a + b, 0);
  ordered.forEach((d, i) => counts.set(d, counts.get(d)! + floors[i]));
  const byRemainder = ordered
    .map((d, i) => ({ d, r: ideal[i] - floors[i], i }))
    .sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { d } of byRemainder) {
    if (rest-- <= 0) break;
    counts.set(d, counts.get(d)! + 1);
  }
  return ordered.flatMap((d) => Array<Discipline>(counts.get(d)!).fill(d));
}

interface Candidate {
  template: RoutineTemplate;
  notas: string[];
}

function pickTemplates(disciplines: Discipline[], levels: Record<Discipline, Level>, maxLevel: Level): Candidate[] {
  const seen = new Map<Discipline, number>();
  return disciplines.map((d) => {
    const k = seen.get(d) ?? 0;
    seen.set(d, k + 1);
    const notas: string[] = [];
    let level = Math.min(levels[d], maxLevel) as Level;
    if (level < levels[d]) notas.push(`Nivel limitado a ${LEVEL_NAMES[level]} por la carga de esta semana.`);
    // A partir de la 3.ª sesión de la misma disciplina, día moderado.
    if (k >= 2 && level >= 2) {
      level = (level - 1) as Level;
      notas.push('Día moderado para variar el estímulo.');
    }
    // Modo Diablo en cardio: máximo 2 por semana (ya cubierto por la regla anterior).
    const options = templatesFor(d, level);
    const template = options[k % options.length] ?? CATALOG.find((t) => t.discipline === d)!;
    return { template, notas };
  });
}

const demand = (t: RoutineTemplate) => t.rpeObjetivo * fullMinutes(t);

function* combinations<T>(arr: T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) {
    yield acc.slice();
    return;
  }
  for (let i = start; i <= arr.length - (k - acc.length); i++) {
    acc.push(arr[i]);
    yield* combinations(arr, k, i + 1, acc);
    acc.pop();
  }
}

function* permutations(n: number): Generator<number[]> {
  const a = Array.from({ length: n }, (_, i) => i);
  const c = Array(n).fill(0);
  yield a.slice();
  let i = 0;
  while (i < n) {
    if (c[i] < i) {
      const j = i % 2 === 0 ? 0 : c[i];
      [a[j], a[i]] = [a[i], a[j]];
      yield a.slice();
      c[i]++;
      i = 0;
    } else {
      c[i] = 0;
      i++;
    }
  }
}

const intense = (t: RoutineTemplate) => t.level >= 2 || t.discipline === 'velocidad' || t.discipline === 'potencia';
const isLegDay = (t: RoutineTemplate) => t.discipline === 'fuerza' && t.piernas && t.level >= 1;

/** Costo de poner la sesión `t` en el día `wd` dadas las horas ocupadas. */
function assignmentCost(days: number[], ts: RoutineTemplate[], busy: number[]): number {
  let cost = 0;
  const maxDemand = Math.max(...ts.map(demand), 1);
  for (let i = 0; i < days.length; i++) {
    // Sesiones exigentes en días con poca carga académica/laboral.
    cost += (demand(ts[i]) / maxDemand) * busy[days[i]] * 1.5;
  }
  const order = days.map((d, i) => ({ d, t: ts[i] })).sort((a, b) => a.d - b.d);
  for (let i = 0; i < order.length; i++) {
    const a = order[i];
    const b = order[(i + 1) % order.length];
    const gap = (b.d - a.d + 7) % 7;
    if (order.length > 1 && gap === 1) {
      cost += 1; // preferimos repartir la semana
      if (intense(a.t) && intense(b.t)) cost += 6;
      if (a.t.piernas && b.t.piernas) cost += 8;
      if (a.t.discipline === b.t.discipline) cost += 3;
      if (isLegDay(a.t) && (b.t.discipline === 'velocidad' || b.t.discipline === 'potencia')) cost += 10;
    }
  }
  return cost;
}

/** Lugar que se asume para compromisos sin pista en el nombre. */
export function lugarPorDefecto(p: Profile | null | undefined): 'universidad' | 'trabajo' {
  return p?.ocupacion === 'trabajo' ? 'trabajo' : 'universidad';
}

/**
 * Bloques ocupados de una fecha: horario semanal fijo + eventos del calendario importado.
 * Si el usuario sólo indicó horas ocupadas, se aproxima un bloque desde las 7:00.
 */
export function dayBusy(state: AppState, date: string): { bloques: Busy[]; horas: number; real: boolean } {
  const tpl = state.profile?.semana[weekdayOf(date)];
  const cal = state.calendario;
  const inCal = !!cal && date >= cal.desde && date <= cal.hasta;
  const hasTpl = tpl?.bloques !== undefined;
  if (inCal || hasTpl) {
    const bloques = [...(tpl?.bloques ?? []), ...(inCal ? (cal!.eventos[date] ?? []) : [])];
    return { bloques, horas: busyHours(bloques), real: true };
  }
  const horas = tpl?.horasOcupadas ?? 0;
  return { bloques: approxBlocks(horas), horas, real: false };
}

export function generateWeekPlan(state: AppState, weekStart: string, today: string): WeekPlan {
  const p = state.profile;
  const horario = { ...DEFAULT_HORARIO, ...p?.horario };
  const lugarDefecto = lugarPorDefecto(p);
  const notas: string[] = [];
  const dayInfo = Array.from({ length: 7 }, (_, i) => dayBusy(state, addDays(weekStart, i)));
  const days: DayPlan[] = dayInfo.map((b, i) => {
    let disponible = p?.semana[i]?.disponible ?? false;
    if (disponible && maxTrainable(b.bloques, horario, lugarDefecto) < 20) {
      disponible = false;
      notas.push(`${DIAS[i]}: contando trayectos, no queda un hueco libre de al menos 20 min para entrenar.`);
    }
    const ocupadoConTrayectos = b.real
      ? expandBusy(b.bloques, horario, lugarDefecto).map((x) => ({ inicio: fromMin(x.a), fin: fromMin(x.b) }))
      : [];
    return { date: addDays(weekStart, i), weekday: i, disponible, horasOcupadas: b.horas, bloques: b.bloques, ocupadoConTrayectos, session: null };
  });
  if (!p) return { weekStart, days, notas: [], factorVolumen: 1 };

  const flags = state.weekFlags[weekStart] ?? { examenes: false, pesada: false };
  let factor = 1;
  let maxLevel: Level = 3;
  const available = days.filter((d) => d.disponible).map((d) => d.weekday);
  let n = Math.min(p.sesionesSemana, available.length);

  if (flags.examenes) {
    n = Math.max(Math.min(2, n), Math.round(n * 0.6));
    factor *= 0.7;
    maxLevel = 2;
    notas.push('Semana de exámenes: menos sesiones, 30% menos volumen y sin Modo Diablo.');
  } else if (flags.pesada) {
    n = Math.max(Math.min(2, n), n - 1);
    factor *= 0.85;
    notas.push('Semana pesada: una sesión menos y 15% menos volumen.');
  }

  const totalBusy = days.reduce((s, d) => s + d.horasOcupadas, 0);
  if (totalBusy >= 55 && !flags.examenes) {
    n = Math.max(Math.min(2, n), n - 1);
    notas.push(`Tienes ${totalBusy} h de estudio/trabajo esta semana: se quitó una sesión para que te recuperes.`);
  }

  // La carga reciente sólo se conoce para la semana actual o la siguiente.
  if (daysBetween(today, weekStart) <= 7) {
    const acwr = computeACWR(state.logs, today);
    if (acwr.zona === 'riesgo') {
      factor *= 0.8;
      maxLevel = Math.min(maxLevel, 2) as Level;
      notas.push('Tu carga de las últimas semanas subió muy rápido: semana de descarga (−20% de volumen).');
    } else if (acwr.zona === 'precaución') {
      factor *= 0.9;
      notas.push('Tu carga reciente está subiendo rápido: volumen −10% por precaución.');
    }
  }

  if (n === 0) {
    notas.push('No marcaste días disponibles esta semana.');
    return { weekStart, days, notas, factorVolumen: factor };
  }

  const candidates = pickTemplates(allocateSessions(p, n), state.levels, maxLevel);
  const ts = candidates.map((c) => c.template);
  const busy = days.map((d) => d.horasOcupadas);

  // Búsqueda exhaustiva (como máximo 7! · C(7,k) combinaciones, es instantáneo).
  let best: { days: number[]; perm: number[]; cost: number } | null = null;
  for (const subset of combinations(available, n)) {
    for (const perm of permutations(n)) {
      const cost = assignmentCost(subset, perm.map((i) => ts[i]), busy);
      if (!best || cost < best.cost - 1e-9) best = { days: subset, perm, cost };
    }
  }

  best!.days.forEach((wd, i) => {
    const c = candidates[best!.perm[i]];
    const day = days[wd];
    const extra = [...c.notas];
    let minutesAvailable = p.minutosMax;
    if (day.horasOcupadas >= 10) minutesAvailable = Math.min(minutesAvailable, 25);
    else if (day.horasOcupadas >= 8) minutesAvailable = Math.round(minutesAvailable * 0.75);
    const gap = maxTrainable(day.bloques, horario, lugarDefecto);
    const limitedByGap = gap < minutesAvailable;
    minutesAvailable = Math.min(minutesAvailable, gap);
    const full = fullMinutes(c.template);
    const fixed = c.template.bloques.filter((b) => !b.escalable).reduce((s, b) => s + b.min, 0);
    const timeFactor = full <= minutesAvailable ? 1 : Math.max(0, minutesAvailable - fixed) / Math.max(1, full - fixed);
    if (timeFactor < 1) {
      extra.push(
        limitedByGap
          ? `Tu hueco libre más largo deja ${gap} min para entrenar: versión recortada.`
          : minutesAvailable < p.minutosMax
            ? `Día de ${day.horasOcupadas} h ocupadas: versión de ${minutesAvailable} min.`
            : `Recortada para caber en tus ${p.minutosMax} min.`,
      );
    }
    const session = buildSession(c.template, day.date, Math.min(factor, timeFactor), p.tiempo5k, extra);
    const slot = findSlot(day.bloques, horario, session.minutos, lugarDefecto);
    if (slot) {
      session.hora = slot.inicio;
      session.horaFin = slot.fin;
      session.horaAproximada = !dayInfo[wd].real;
    }
    day.session = session;
  });

  applyOverrides(state, days);
  return { weekStart, days, notas, factorVolumen: factor };
}

/** Aplica las sesiones que el usuario movió a mano (misma semana). */
function applyOverrides(state: AppState, days: DayPlan[]) {
  const ovs = Object.entries(state.overrides ?? {}).filter(([, o]) => days.some((d) => d.date === o.from));
  if (!ovs.length) return;
  const original = new Map(days.map((d) => [d.date, d.session]));
  const moved = new Set<string>();
  for (const [key, o] of ovs) {
    const s = original.get(o.from);
    const toDay = days.find((d) => d.date === o.to);
    if (!s || s.templateId !== o.templateId || !toDay) continue;
    const fromDay = days.find((d) => d.date === o.from)!;
    // No se pisa una sesión que sigue en su día
    if (toDay !== fromDay && toDay.session && !moved.has(toDay.date)) continue;
    if (fromDay.session?.templateId === o.templateId) {
      fromDay.session = null;
      moved.add(fromDay.date);
    }
    toDay.session = {
      ...s,
      date: o.to,
      hora: o.hora,
      horaFin: fromMin(toMin(o.hora) + s.minutos),
      horaAproximada: false,
      horaManual: true,
      overrideKey: key,
      notas: [...s.notas.filter((n) => !n.startsWith('Hora elegida')), 'Hora elegida por ti.'],
    };
  }
}

// ─────────────────────────── Ajuste diario ───────────────────────────

export function readinessScore(c: Checkin): number {
  const raw = c.sueno + c.energia + (6 - c.dolor) + (6 - c.estres) - 4; // 0..16
  return Math.round((raw / 16) * 100);
}

export function readinessLabel(score: number): { texto: string; color: string } {
  if (score >= 75) return { texto: 'Listo para darlo todo', color: '#3DDC97' };
  if (score >= 55) return { texto: 'Bien, entrena según el plan', color: '#9BE15D' };
  if (score >= 40) return { texto: 'Algo cansado: bajamos un poco', color: '#FFB020' };
  return { texto: 'Hoy toca recuperar', color: '#FF5A36' };
}

export function adaptForToday(s: PlannedSession, c: Checkin | undefined, p: Profile): PlannedSession {
  const keepTime = (x: PlannedSession): PlannedSession => {
    if (!s.hora) return x;
    const start = s.hora;
    const [h, m] = start.split(':').map(Number);
    const end = h * 60 + m + x.minutos;
    const horaFin = `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
    return { ...x, hora: start, horaFin, horaAproximada: s.horaAproximada, horaManual: s.horaManual, overrideKey: s.overrideKey };
  };
  if (!c) return s;
  const score = readinessScore(c);
  if (score < 40) {
    return keepTime({
      ...buildSession(RECOVERY_TEMPLATE, s.date, 1, p.tiempo5k),
      notas: [`Disponibilidad baja (${score}/100): cambiamos "${s.titulo}" por recuperación activa.`],
    });
  }
  if (score < 55 && s.level > 0) {
    const lower = (s.level - 1) as Level;
    const t = templatesFor(s.discipline, lower)[0];
    if (t) {
      return keepTime(
        buildSession(t, s.date, 0.8, p.tiempo5k, [
          ...s.notas,
          `Disponibilidad ${score}/100: bajamos a ${LEVEL_NAMES[lower]} con 20% menos volumen.`,
        ]),
      );
    }
  }
  if (score < 55) {
    return { ...s, notas: [...s.notas, `Disponibilidad ${score}/100: ve con calma y deja más repeticiones en reserva.`] };
  }
  return s;
}

// ─────────────────────────── Progresión ───────────────────────────

export interface Suggestion {
  discipline: Discipline;
  tipo: 'subir' | 'bajar';
  nuevo: Level;
  razon: string;
}

export function progressionSuggestions(state: AppState): Suggestion[] {
  const out: Suggestion[] = [];
  for (const d of DISCIPLINES) {
    const level = state.levels[d];
    const logs = state.logs
      .filter((l) => l.discipline === d && l.level === level && l.templateId !== RECOVERY_TEMPLATE.id)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    const target = CATALOG.find((t) => t.discipline === d && t.level === level)?.rpeObjetivo ?? 7;
    const completion = (l: SessionLog) => (l.bloquesTotal ? l.bloquesHechos / l.bloquesTotal : 1);

    const last2 = logs.slice(0, 2);
    if (level > 0 && last2.length === 2 && last2.every((l) => l.rpe >= 9.5 || completion(l) < 0.7)) {
      out.push({
        discipline: d,
        tipo: 'bajar',
        nuevo: (level - 1) as Level,
        razon: 'Las últimas 2 sesiones fueron al límite o quedaron incompletas.',
      });
      continue;
    }

    const last4 = logs.slice(0, 4);
    if (level < 3 && last4.length === 4) {
      const span = daysBetween(last4[3].date, last4[0].date);
      const avg = last4.reduce((s, l) => s + l.rpe, 0) / 4;
      if (span >= 12 && avg <= target - 0.5 && last4.every((l) => completion(l) >= 0.9)) {
        if (d === 'potencia' && level === 2 && state.levels.fuerza < 2) continue; // Diablo exige base de fuerza
        out.push({
          discipline: d,
          tipo: 'subir',
          nuevo: (level + 1) as Level,
          razon: `4 sesiones completas en ${span} días con RPE medio ${avg.toFixed(1)} (objetivo ${target}).`,
        });
      }
    }
  }
  return out;
}

export function todaySession(state: AppState, date: string): PlannedSession | null {
  const plan = generateWeekPlan(state, startOfWeek(date), date);
  return plan.days[weekdayOf(date)].session;
}

/**
 * Progreso hacia el siguiente nivel (0..1): sesiones completas y cómodas
 * registradas en el nivel actual, sobre las 4 que se necesitan para subir.
 */
export function levelProgress(state: AppState, d: Discipline): number {
  const level = state.levels[d];
  if (level === 3) return 1;
  const target = CATALOG.find((t) => t.discipline === d && t.level === level)?.rpeObjetivo ?? 7;
  const good = state.logs.filter(
    (l) =>
      l.discipline === d &&
      l.level === level &&
      l.templateId !== RECOVERY_TEMPLATE.id &&
      l.rpe <= target &&
      (l.bloquesTotal ? l.bloquesHechos / l.bloquesTotal : 1) >= 0.9,
  ).length;
  return Math.min(4, good) / 4;
}
