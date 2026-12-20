import { useEffect, useRef } from 'react';
import { syncFromUrl } from '../lib/calendarSync';
import { todayISO } from '../lib/dates';
import { cancelReminders, scheduleReminders } from '../lib/notifications';
import { buildReminders } from '../lib/reminders';
import { useStore } from '../lib/store';

/** Reprograma los recordatorios cada vez que cambia el plan (sin UI). */
export function ReminderSync() {
  const { state, loaded, setCalendario } = useStore();
  const lastSig = useRef('');
  const synced = useRef(false);

  // Si el calendario viene de un enlace, se vuelve a leer una vez al día.
  useEffect(() => {
    const cal = state.calendario;
    if (!loaded || synced.current || !cal || cal.fuente !== 'enlace' || !cal.url) return;
    synced.current = true;
    if (cal.importadoEn === todayISO()) return;
    syncFromUrl(cal.url).then(setCalendario).catch(() => {});
  }, [loaded, state.calendario, setCalendario]);

  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => {
      const items = buildReminders(state, new Date());
      const sig = state.recordatorios.activos ? items.map((i) => `${i.id}@${i.at.getTime()}`).join('|') : 'off';
      if (sig === lastSig.current) return;
      lastSig.current = sig;
      (state.recordatorios.activos ? scheduleReminders(items) : cancelReminders()).catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [state, loaded]);

  return null;
}
