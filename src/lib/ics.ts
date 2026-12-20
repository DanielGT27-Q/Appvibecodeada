/**
 * Lector de calendarios iCalendar (.ics), el formato que exporta Google Calendar
 * ("Dirección secreta en formato iCal") y casi cualquier otro calendario.
 *
 * Soporta: eventos con hora o de día completo, TZID y UTC, DTEND o DURATION,
 * RRULE (DAILY / WEEKLY / MONTHLY por día del mes) con INTERVAL, BYDAY, UNTIL y COUNT,
 * EXDATE, instancias modificadas (RECURRENCE-ID), eventos cancelados y "libres" (TRANSP).
 */
import { addDays, toISO } from './dates';
import type { Busy } from './types';

interface Prop {
  value: string;
  params: Record<string, string>;
}
type VEvent = Record<string, Prop[]>;

export interface IcsResult {
  eventos: Record<string, Busy[]>;
  alertas: { date: string; titulo: string }[];
  totalEventos: number;
}

const EXAM_RE = /\b(parcial|examen|exam|quiz|quices|entrega|sustentaci[oó]n|final|evaluaci[oó]n|midterm)\b/i;

function unfold(text: string): string[] {
  return text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
}

function parseLine(line: string): { name: string; prop: Prop } | null {
  // Separador ':' fuera de comillas
  let inQ = false;
  let idx = -1;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQ = !inQ;
    else if (ch === ':' && !inQ) {
      idx = i;
      break;
    }
  }
  if (idx < 0) return null;
  const [rawName, ...rawParams] = line.slice(0, idx).split(';');
  const params: Record<string, string> = {};
  for (const p of rawParams) {
    const eq = p.indexOf('=');
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: rawName.toUpperCase(), prop: { value: line.slice(idx + 1), params } };
}

function unescapeText(s: string): string {
  return s.replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();
}

/** Diferencia (ms) entre la hora de `tz` y UTC en el instante `utcMs`. */
function tzOffset(utcMs: number, tz: string): number {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(utcMs))) if (p.type !== 'literal') parts[p.type] = Number(p.value);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second);
  return asUtc - utcMs;
}

function zonedToDate(y: number, mo: number, d: number, h: number, mi: number, s: number, tz: string): Date {
  try {
    const guess = Date.UTC(y, mo - 1, d, h, mi, s);
    let ms = guess - tzOffset(guess, tz);
    ms = guess - tzOffset(ms, tz); // segunda pasada por cambios de horario
    return new Date(ms);
  } catch {
    return new Date(y, mo - 1, d, h, mi, s);
  }
}

interface ParsedDate {
  date: Date;
  allDay: boolean;
}

function parseDate(p: Prop | undefined, fallbackTz?: string): ParsedDate | null {
  if (!p) return null;
  const v = p.value.trim();
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (!m[4] || p.params.VALUE === 'DATE') return { date: new Date(y, mo - 1, d), allDay: true };
  const [h, mi, s] = [Number(m[4]), Number(m[5]), Number(m[6] ?? 0)];
  if (m[7]) return { date: new Date(Date.UTC(y, mo - 1, d, h, mi, s)), allDay: false };
  const tz = p.params.TZID ?? fallbackTz;
  if (tz) return { date: zonedToDate(y, mo, d, h, mi, s, tz), allDay: false };
  return { date: new Date(y, mo - 1, d, h, mi, s), allDay: false };
}

function parseDuration(v: string): number {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return 3600000;
  const [, sign, w, d, h, mi, s] = m;
  const ms = ((Number(w ?? 0) * 7 + Number(d ?? 0)) * 86400 + Number(h ?? 0) * 3600 + Number(mi ?? 0) * 60 + Number(s ?? 0)) * 1000;
  return sign === '-' ? -ms : ms;
}

const BYDAY: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const instanceKey = (d: Date) => `${toISO(d)}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;

function expand(start: Date, rrule: string | undefined, until: Date, exdates: Set<string>): Date[] {
  if (!rrule) return [start];
  const rule: Record<string, string> = {};
  for (const part of rrule.split(';')) {
    const [k, v] = part.split('=');
    if (k && v) rule[k.toUpperCase()] = v;
  }
  const freq = rule.FREQ;
  const interval = Math.max(1, Number(rule.INTERVAL ?? 1));
  const count = rule.COUNT ? Number(rule.COUNT) : Infinity;
  let end = until;
  if (rule.UNTIL) {
    const u = parseDate({ value: rule.UNTIL, params: {} });
    if (u) {
      const ud = u.allDay ? new Date(u.date.getFullYear(), u.date.getMonth(), u.date.getDate(), 23, 59, 59) : u.date;
      if (ud < end) end = ud;
    }
  }
  const out: Date[] = [];
  let n = 0;
  const push = (d: Date) => {
    n++;
    if (!exdates.has(instanceKey(d))) out.push(d);
  };
  const at = (base: Date, dayOffset: number) =>
    new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, start.getHours(), start.getMinutes(), start.getSeconds());

  if (freq === 'DAILY') {
    for (let i = 0; n < count; i += interval) {
      const d = at(start, i);
      if (d > end) break;
      push(d);
    }
  } else if (freq === 'WEEKLY') {
    const days = rule.BYDAY ? rule.BYDAY.split(',').map((x) => BYDAY[x.slice(-2)]).filter((x) => x != null) : [start.getDay()];
    days.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // lunes primero
    const weekStart = at(start, -((start.getDay() + 6) % 7));
    outer: for (let w = 0; ; w += interval) {
      for (const wd of days) {
        const d = at(weekStart, w * 7 + ((wd + 6) % 7));
        if (d < start) continue;
        if (d > end || n >= count) break outer;
        push(d);
      }
      if (w > 5000) break;
    }
  } else if (freq === 'MONTHLY') {
    for (let i = 0; n < count; i += interval) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, start.getDate(), start.getHours(), start.getMinutes());
      if (d > end) break;
      if (d.getDate() === start.getDate()) push(d);
    }
  } else {
    push(start);
  }
  return out;
}

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/**
 * Convierte un .ics en bloques ocupados por fecha entre `from` y `to` (YYYY-MM-DD, inclusive).
 */
export function parseICS(text: string, from: string, to: string): IcsResult {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('El archivo no parece un calendario iCal (.ics).');
  const lines = unfold(text);
  const events: VEvent[] = [];
  let calTz: string | undefined;
  let cur: VEvent | null = null;
  let depth = 0; // ignorar VALARM dentro de VEVENT
  for (const line of lines) {
    const pl = parseLine(line);
    if (!pl) continue;
    if (pl.name === 'X-WR-TIMEZONE') calTz = pl.prop.value.trim();
    if (pl.name === 'BEGIN' && pl.prop.value.toUpperCase() === 'VEVENT') {
      cur = {};
      depth = 0;
      continue;
    }
    if (!cur) continue;
    if (pl.name === 'BEGIN') depth++;
    else if (pl.name === 'END' && pl.prop.value.toUpperCase() === 'VEVENT') {
      events.push(cur);
      cur = null;
    } else if (pl.name === 'END') depth--;
    else if (depth === 0) (cur[pl.name] ??= []).push(pl.prop);
  }

  const rangeStart = new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, Number(from.slice(8, 10)));
  const rangeEnd = new Date(Number(to.slice(0, 4)), Number(to.slice(5, 7)) - 1, Number(to.slice(8, 10)), 23, 59, 59);

  // Instancias modificadas: se excluyen de la serie original.
  const overridden = new Set<string>();
  for (const e of events) {
    const rid = e['RECURRENCE-ID']?.[0];
    const uid = e.UID?.[0]?.value;
    if (rid && uid) {
      const d = parseDate(rid, calTz);
      if (d) overridden.add(`${uid}|${instanceKey(d.date)}`);
    }
  }

  const eventos: Record<string, Busy[]> = {};
  const alertas = new Map<string, { date: string; titulo: string }>();
  let total = 0;

  for (const e of events) {
    const status = e.STATUS?.[0]?.value.toUpperCase();
    if (status === 'CANCELLED') continue;
    const start = parseDate(e.DTSTART?.[0], calTz);
    if (!start) continue;
    const titulo = unescapeText(e.SUMMARY?.[0]?.value ?? 'Evento');
    const uid = e.UID?.[0]?.value ?? '';
    const isOverride = !!e['RECURRENCE-ID'];
    const endP = parseDate(e.DTEND?.[0], calTz);
    const durMs = endP
      ? endP.date.getTime() - start.date.getTime()
      : e.DURATION?.[0]
        ? parseDuration(e.DURATION[0].value)
        : start.allDay
          ? 86400000
          : 3600000;

    const ex = new Set<string>();
    for (const p of e.EXDATE ?? []) {
      for (const v of p.value.split(',')) {
        const d = parseDate({ value: v, params: p.params }, calTz);
        if (d) ex.add(d.allDay ? `${toISO(d.date)}T${hhmm(start.date).replace(':', '')}` : instanceKey(d.date));
      }
    }
    if (!isOverride) {
      for (const k of overridden) if (k.startsWith(`${uid}|`)) ex.add(k.slice(uid.length + 1));
    }

    const occurrences = expand(start.date, isOverride ? undefined : e.RRULE?.[0]?.value, rangeEnd, ex);
    for (const occ of occurrences) {
      const occEnd = new Date(occ.getTime() + durMs);
      if (occEnd <= rangeStart || occ > rangeEnd) continue;
      total++;
      const exam = EXAM_RE.test(titulo);
      if (start.allDay) {
        if (exam) alertas.set(`${toISO(occ)}|${titulo}`, { date: toISO(occ), titulo });
        continue; // un evento de día completo no ocupa horas
      }
      if (e.TRANSP?.[0]?.value.toUpperCase() === 'TRANSPARENT') continue;
      if (exam) alertas.set(`${toISO(occ)}|${titulo}`, { date: toISO(occ), titulo });
      // Partir en días si cruza la medianoche
      let dayIso = toISO(occ);
      let segStart = occ;
      while (segStart < occEnd) {
        const nextMidnight = new Date(segStart.getFullYear(), segStart.getMonth(), segStart.getDate() + 1);
        const segEnd = occEnd < nextMidnight ? occEnd : nextMidnight;
        if (dayIso >= from && dayIso <= to) {
          (eventos[dayIso] ??= []).push({ inicio: hhmm(segStart), fin: segEnd === nextMidnight ? '24:00' : hhmm(segEnd), titulo });
        }
        segStart = nextMidnight;
        dayIso = addDays(dayIso, 1);
      }
    }
  }
  for (const k of Object.keys(eventos)) eventos[k].sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
  return { eventos, alertas: [...alertas.values()].sort((a, b) => (a.date < b.date ? -1 : 1)), totalEventos: total };
}

/** Normaliza un enlace webcal:// o de Google a https://. */
export function normalizeIcsUrl(url: string): string {
  return url.trim().replace(/^webcal:\/\//i, 'https://');
}
