import { Platform } from 'react-native';
import { addDays, startOfWeek, todayISO } from './dates';
import { normalizeIcsUrl, parseICS } from './ics';
import type { CalendarImport } from './types';

/** Semanas hacia adelante que se leen del calendario. */
const WEEKS = 8;

export function importIcsText(text: string, fuente: CalendarImport['fuente'], url?: string): CalendarImport {
  const today = todayISO();
  const desde = addDays(startOfWeek(today), -7);
  const hasta = addDays(startOfWeek(today), 7 * WEEKS - 1);
  const r = parseICS(text, desde, hasta);
  return { fuente, url, importadoEn: today, desde, hasta, ...r };
}

export async function syncFromUrl(url: string): Promise<CalendarImport> {
  const clean = normalizeIcsUrl(url);
  if (!/^https:\/\//i.test(clean)) throw new Error('El enlace debe empezar por https:// (o webcal://).');
  let text: string;
  try {
    const res = await fetch(clean);
    if (!res.ok) throw new Error(`El servidor respondió ${res.status}. Revisa que el enlace sea la dirección secreta en formato iCal.`);
    text = await res.text();
  } catch (e) {
    if (Platform.OS === 'web') {
      throw new Error(
        'El navegador bloquea la descarga directa de Google Calendar. En la versión web abre el enlace en otra pestaña para descargar el .ics y súbelo con "Subir archivo .ics". En el celular el enlace funciona directo.',
      );
    }
    throw e instanceof Error ? e : new Error('No se pudo descargar el calendario.');
  }
  return importIcsText(text, 'enlace', clean);
}
