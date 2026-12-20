import { DISCIPLINE_INFO } from './catalog';
import { addDays, fromISO, startOfWeek, toISO, weekdayOf } from './dates';
import { adaptForToday, generateWeekPlan } from './engine';
import { formatRango, toMin } from './time';
import type { AppState } from './types';

export interface ReminderItem {
  id: string;
  at: Date;
  title: string;
  body: string;
}

/** Recordatorios para las sesiones programadas de los próximos `days` días. */
export function buildReminders(state: AppState, now: Date, days = 14): ReminderItem[] {
  if (!state.profile || !state.recordatorios.activos) return [];
  const lead = state.recordatorios.minutosAntes;
  const today = toISO(now);
  const logged = new Set(state.logs.map((l) => l.date));
  const plans = new Map<string, ReturnType<typeof generateWeekPlan>>();
  const out: ReminderItem[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    if (logged.has(date)) continue;
    const ws = startOfWeek(date);
    if (!plans.has(ws)) plans.set(ws, generateWeekPlan(state, ws, today));
    const raw = plans.get(ws)!.days[weekdayOf(date)].session;
    if (!raw?.hora) continue;
    const s = adaptForToday(raw, state.checkins[date], state.profile);
    const startMin = toMin(s.hora!);
    const start = fromISO(date);
    start.setHours(Math.floor(startMin / 60), startMin % 60, 0, 0);
    const at = new Date(start.getTime() - lead * 60000);
    if (at <= now) continue;
    out.push({
      id: `${date}-${s.templateId}`,
      at,
      title: `En ${lead} min: ${s.titulo}`,
      body: `${DISCIPLINE_INFO[s.discipline].nombre} · ${formatRango(s.hora!, s.horaFin!)} · ${s.minutos} min`,
    });
  }
  return out;
}
