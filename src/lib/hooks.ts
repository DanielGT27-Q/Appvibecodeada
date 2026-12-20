import { useMemo } from 'react';
import { startOfWeek, weekdayOf } from './dates';
import { adaptForToday, generateWeekPlan } from './engine';
import { useStore } from './store';
import type { PlannedSession } from './types';

/** Sesión del día ya ajustada con el check-in de ese día (si existe). */
export function useSessionFor(date: string, today: string): PlannedSession | null {
  const { state } = useStore();
  return useMemo(() => {
    if (!state.profile) return null;
    const plan = generateWeekPlan(state, startOfWeek(date), today);
    const s = plan.days[weekdayOf(date)].session;
    return s ? adaptForToday(s, state.checkins[date], state.profile) : null;
  }, [state, date, today]);
}
