import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { initialLevels } from './engine';
import type { AppState, CalendarImport, Checkin, Discipline, Level, Profile, Recordatorios, SessionLog, SessionOverride, WeekFlags } from './types';

const KEY = 'ritmo:state:v1';

export const EMPTY_STATE: AppState = {
  version: 1,
  profile: null,
  levels: { cardio: 0, fuerza: 0, potencia: 0, velocidad: 0 },
  logs: [],
  checkins: {},
  weekFlags: {},
  calendario: null,
  recordatorios: { activos: false, minutosAntes: 30 },
  overrides: {},
};

interface Store {
  loaded: boolean;
  state: AppState;
  saveProfile: (p: Profile, resetLevels?: boolean) => void;
  setLevel: (d: Discipline, l: Level) => void;
  addLog: (l: Omit<SessionLog, 'id'>) => void;
  deleteLog: (id: string) => void;
  saveCheckin: (c: Checkin) => void;
  setWeekFlags: (weekStart: string, f: WeekFlags) => void;
  setCalendario: (c: CalendarImport | null) => void;
  setRecordatorios: (r: Recordatorios) => void;
  moveSession: (o: SessionOverride) => void;
  resetSession: (key: string) => void;
  clearOverrides: () => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [loaded, setLoaded] = useState(false);
  const skipSave = useRef(true);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState({ ...EMPTY_STATE, ...(JSON.parse(raw) as AppState) });
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, loaded]);

  const saveProfile = useCallback((p: Profile, resetLevels = false) => {
    setState((s) => ({ ...s, profile: p, levels: resetLevels || !s.profile ? initialLevels(p) : s.levels }));
  }, []);
  const setLevel = useCallback((d: Discipline, l: Level) => {
    setState((s) => ({ ...s, levels: { ...s.levels, [d]: l } }));
  }, []);
  const addLog = useCallback((l: Omit<SessionLog, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setState((s) => ({ ...s, logs: [...s.logs, { ...l, id }] }));
  }, []);
  const deleteLog = useCallback((id: string) => {
    setState((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== id) }));
  }, []);
  const saveCheckin = useCallback((c: Checkin) => {
    setState((s) => ({ ...s, checkins: { ...s.checkins, [c.date]: c } }));
  }, []);
  const setWeekFlags = useCallback((weekStart: string, f: WeekFlags) => {
    setState((s) => ({ ...s, weekFlags: { ...s.weekFlags, [weekStart]: f } }));
  }, []);
  const setCalendario = useCallback((c: CalendarImport | null) => setState((s) => ({ ...s, calendario: c })), []);
  const setRecordatorios = useCallback((r: Recordatorios) => setState((s) => ({ ...s, recordatorios: r })), []);
  const moveSession = useCallback(
    (o: SessionOverride) => setState((s) => ({ ...s, overrides: { ...s.overrides, [`${o.from}|${o.templateId}`]: o } })),
    [],
  );
  const resetSession = useCallback(
    (key: string) =>
      setState((s) => {
        const { [key]: _, ...rest } = s.overrides;
        return { ...s, overrides: rest };
      }),
    [],
  );
  const clearOverrides = useCallback(() => setState((s) => ({ ...s, overrides: {} })), []);
  const reset = useCallback(() => setState(EMPTY_STATE), []);

  const value = useMemo(
    () => ({
      loaded,
      state,
      saveProfile,
      setLevel,
      addLog,
      deleteLog,
      saveCheckin,
      setWeekFlags,
      setCalendario,
      setRecordatorios,
      moveSession,
      resetSession,
      clearOverrides,
      reset,
    }),
    [loaded, state, saveProfile, setLevel, addLog, deleteLog, saveCheckin, setWeekFlags, setCalendario, setRecordatorios, moveSession, resetSession, clearOverrides, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore debe usarse dentro de <StoreProvider>');
  return s;
}
