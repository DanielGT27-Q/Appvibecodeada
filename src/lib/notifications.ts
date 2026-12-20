/**
 * Recordatorios en la versión web: notificaciones del navegador.
 * Sólo llegan mientras la pestaña de la app está abierta.
 * (En iOS/Android se usa notifications.native.ts.)
 */
export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
}

let timers: ReturnType<typeof setTimeout>[] = [];

export const notificationsNote =
  'En la versión web los avisos sólo llegan mientras la pestaña está abierta. En el celular llegan aunque la app esté cerrada.';

export async function ensurePermission(): Promise<boolean> {
  const N = (globalThis as { Notification?: typeof Notification }).Notification;
  if (!N) return false;
  if (N.permission === 'granted') return true;
  if (N.permission === 'denied') return false;
  return (await N.requestPermission()) === 'granted';
}

export async function scheduleReminders(items: Reminder[]): Promise<number> {
  await cancelReminders();
  const N = (globalThis as { Notification?: typeof Notification }).Notification;
  if (!N || N.permission !== 'granted') return 0;
  const now = Date.now();
  let n = 0;
  for (const it of items) {
    const delay = it.at.getTime() - now;
    if (delay <= 0 || delay > 2 ** 31 - 1) continue;
    timers.push(setTimeout(() => new N(it.title, { body: it.body, tag: it.id }), delay));
    n++;
  }
  return n;
}

export async function cancelReminders(): Promise<void> {
  timers.forEach(clearTimeout);
  timers = [];
}

export async function sendTest(title: string, body: string): Promise<boolean> {
  if (!(await ensurePermission())) return false;
  const N = (globalThis as { Notification?: typeof Notification }).Notification!;
  new N(title, { body });
  return true;
}
