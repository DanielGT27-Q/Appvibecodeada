/** Utilidades de horas del día. Las horas se guardan como 'HH:MM' (24 h). */
import type { Busy, Horario, Momento } from './types';

export const DEFAULT_HORARIO: Horario = {
  ventanaInicio: '06:00',
  ventanaFin: '22:00',
  preferencia: 'tarde',
  margen: 20,
};

export const MOMENTOS: { id: Momento; nombre: string; hora: number | null }[] = [
  { id: 'manana', nombre: 'Mañana', hora: 6 * 60 + 30 },
  { id: 'mediodia', nombre: 'Mediodía', hora: 12 * 60 },
  { id: 'tarde', nombre: 'Tarde', hora: 17 * 60 + 30 },
  { id: 'noche', nombre: 'Noche', hora: 19 * 60 + 30 },
  { id: 'cualquiera', nombre: 'Cualquiera', hora: null },
];

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function fromMin(min: number): string {
  const m = Math.max(0, Math.min(24 * 60, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 17:30 → "5:30 p. m." */
export function formatHora(hhmm: string): string {
  const total = toMin(hhmm);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

export function formatRango(a: string, b: string): string {
  const fa = formatHora(a);
  const fb = formatHora(b);
  // "5:30 – 6:15 p. m." si comparten a. m./p. m.
  if (fa.slice(-5) === fb.slice(-5)) return `${fa.slice(0, -6)} – ${fb}`;
  return `${fa} – ${fb}`;
}

export const isHHMM = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Ordena y fusiona bloques que se solapan o se tocan. */
export function mergeBusy(blocks: Busy[]): { a: number; b: number }[] {
  const xs = blocks
    .map((x) => ({ a: toMin(x.inicio), b: toMin(x.fin) }))
    .filter((x) => x.b > x.a)
    .sort((p, q) => p.a - q.a);
  const out: { a: number; b: number }[] = [];
  for (const x of xs) {
    const last = out[out.length - 1];
    if (last && x.a <= last.b) last.b = Math.max(last.b, x.b);
    else out.push({ ...x });
  }
  return out;
}

export function busyHours(blocks: Busy[]): number {
  const mins = mergeBusy(blocks).reduce((s, x) => s + (x.b - x.a), 0);
  return Math.round((mins / 60) * 2) / 2;
}

/** Huecos libres dentro de la ventana de entrenamiento. */
export function freeGaps(blocks: Busy[], h: Horario): { a: number; b: number }[] {
  const lo = toMin(h.ventanaInicio);
  const hi = toMin(h.ventanaFin);
  const gaps: { a: number; b: number }[] = [];
  let cur = lo;
  for (const x of mergeBusy(blocks)) {
    if (x.b <= lo || x.a >= hi) continue;
    if (x.a > cur) gaps.push({ a: cur, b: Math.min(x.a, hi) });
    cur = Math.max(cur, x.b);
  }
  if (cur < hi) gaps.push({ a: cur, b: hi });
  return gaps.filter((g) => g.b > g.a);
}

/** Minutos máximos de entrenamiento que caben en el día (descontando el margen antes y después). */
export function maxTrainable(blocks: Busy[], h: Horario): number {
  return Math.max(0, ...freeGaps(blocks, h).map((g) => g.b - g.a - 2 * h.margen));
}

/**
 * Busca la mejor hora para una sesión de `minutos`: el hueco donde quepa,
 * lo más cerca posible del momento preferido, en múltiplos de 15 min.
 */
export function findSlot(blocks: Busy[], h: Horario, minutos: number, now?: number): { inicio: string; fin: string } | null {
  const pref = MOMENTOS.find((m) => m.id === h.preferencia)?.hora ?? null;
  let best: { start: number; score: number } | null = null;
  for (const g of freeGaps(blocks, h)) {
    let earliest = g.a + h.margen;
    if (now != null) earliest = Math.max(earliest, now + h.margen);
    const latest = g.b - h.margen - minutos;
    if (latest < earliest) continue;
    const target = pref ?? earliest;
    let start = Math.round(Math.min(Math.max(target, earliest), latest) / 15) * 15;
    if (start < earliest) start += 15;
    if (start > latest) start = earliest;
    const score = Math.abs(start - target);
    if (!best || score < best.score) best = { start, score };
  }
  return best ? { inicio: fromMin(best.start), fin: fromMin(best.start + minutos) } : null;
}

/** Bloques aproximados cuando el usuario sólo dio horas ocupadas (sin horario). */
export function approxBlocks(horas: number): Busy[] {
  if (horas <= 0) return [];
  const start = 7 * 60;
  return [{ inicio: fromMin(start), fin: fromMin(Math.min(23 * 60, start + horas * 60)), titulo: 'Ocupado' }];
}
