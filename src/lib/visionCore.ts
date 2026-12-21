/**
 * Lógica compartida para leer un horario desde una imagen con la API de Claude.
 * La usa la ruta del servidor (src/app/api/horario+api.ts). No contiene claves.
 */
import { isHHMM } from './time';
import type { Busy, Lugar } from './types';

export interface WeeklyBlock extends Busy {
  /** 0 = lunes ... 6 = domingo */
  dia: number;
}

export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export const PROMPT = `Esta imagen es (probablemente) un horario semanal: clases de la universidad, turnos de trabajo o un calendario.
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

/** Llama a la API de Claude. Sólo debe ejecutarse en el servidor. */
export async function callClaude(opts: {
  apiKey: string;
  baseUrl?: string;
  model: string;
  base64: string;
  mediaType: string;
}): Promise<WeeklyBlock[]> {
  const res = await fetch(`${opts.baseUrl ?? 'https://api.anthropic.com'}/v1/messages`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': opts.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: 2500,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: opts.mediaType, data: opts.base64 } },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`La API de Claude respondió ${res.status}. ${body.slice(0, 160)}`);
  }
  const json = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (json.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
  return parseVisionResponse(text);
}
