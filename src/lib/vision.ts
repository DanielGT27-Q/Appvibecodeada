/**
 * Lee un horario (clases, turnos de trabajo) desde una captura de pantalla
 * usando la API de Claude con visión.
 *
 * Configuración: crea un archivo `.env` en la raíz con
 *   EXPO_PUBLIC_ANTHROPIC_API_KEY=sk-ant-...
 * y reinicia `npx expo start`.
 *
 * Importante: las variables EXPO_PUBLIC_ quedan dentro de la app compilada.
 * Sirve para desarrollo personal; para publicar la app, esta llamada debe
 * pasar por un backend propio (por ejemplo, una función de Supabase) que guarde la clave.
 */
import { isHHMM } from './time';
import type { Busy, Lugar } from './types';

const API_KEY = process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY;
const MODEL = process.env.EXPO_PUBLIC_ANTHROPIC_MODEL ?? 'claude-sonnet-5-5';

export const visionDisponible = !!API_KEY;

export interface WeeklyBlock extends Busy {
  /** 0 = lunes ... 6 = domingo */
  dia: number;
}

const PROMPT = `Esta imagen es (probablemente) un horario semanal: clases de la universidad, turnos de trabajo o un calendario.
Extrae TODOS los bloques de tiempo ocupados de la semana.

Responde SOLO con JSON válido, sin texto adicional, con esta forma:
{"bloques":[{"dia":0,"inicio":"07:00","fin":"08:20","titulo":"Cálculo","lugar":"universidad"}]}

Reglas:
- "dia": 0 = lunes, 1 = martes, 2 = miércoles, 3 = jueves, 4 = viernes, 5 = sábado, 6 = domingo.
- "inicio" y "fin" en formato 24 h HH:MM. Convierte "2 p. m." en "14:00".
- Si un bloque se repite varios días, crea un objeto por día.
- "titulo": nombre corto de la clase o actividad (máximo 40 caracteres).
- "lugar": "universidad" (clases presenciales), "trabajo" (turnos u oficina), "virtual" (clases o reuniones en línea) u "otro". Si no hay pistas, usa "universidad" para clases y "trabajo" para turnos.
- Si la imagen no es un horario, responde {"bloques":[]}.`;

/** Valida y limpia la respuesta del modelo. */
export function parseVisionResponse(text: string): WeeklyBlock[] {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('La respuesta no contiene JSON.');
  const data = JSON.parse(text.slice(start, end + 1)) as { bloques?: unknown };
  if (!Array.isArray(data.bloques)) throw new Error('La respuesta no tiene la lista "bloques".');
  const pad = (s: string) => (/^\d:\d\d$/.test(s) ? `0${s}` : s);
  const out: WeeklyBlock[] = [];
  for (const raw of data.bloques as Record<string, unknown>[]) {
    const dia = Number(raw.dia);
    const inicio = pad(String(raw.inicio ?? ''));
    const fin = pad(String(raw.fin ?? ''));
    if (!Number.isInteger(dia) || dia < 0 || dia > 6 || !isHHMM(inicio) || !isHHMM(fin) || fin <= inicio) continue;
    const titulo = typeof raw.titulo === 'string' ? raw.titulo.slice(0, 40) : undefined;
    const lugar = ['universidad', 'trabajo', 'virtual', 'otro'].includes(String(raw.lugar)) ? (raw.lugar as Lugar) : undefined;
    out.push(lugar ? { dia, inicio, fin, titulo, lugar } : { dia, inicio, fin, titulo });
  }
  return out.sort((a, b) => a.dia - b.dia || (a.inicio < b.inicio ? -1 : 1));
}

export async function horarioDesdeImagen(base64: string, mediaType: string): Promise<WeeklyBlock[]> {
  if (!API_KEY) throw new Error('Falta EXPO_PUBLIC_ANTHROPIC_API_KEY en el archivo .env.');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      // Necesario para llamar a la API desde el navegador (versión web de Expo).
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2500,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`La API respondió ${res.status}. ${body.slice(0, 200)}`);
  }
  const json = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (json.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
  return parseVisionResponse(text);
}
