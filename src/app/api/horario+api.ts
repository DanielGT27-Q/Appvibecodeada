/**
 * POST /api/horario  — lee un horario desde una captura.
 *
 * Corre en el servidor: la clave ANTHROPIC_API_KEY nunca llega a la app.
 * Cuerpo: { "image": "<base64>", "mediaType": "image/png" }
 * Respuesta: { "bloques": [...] }  o  { "error": "..." }
 */
import { callClaude, MEDIA_TYPES } from '../../lib/visionCore';

/** ~5 MB de imagen (el base64 ocupa un 33% más). */
const MAX_BASE64 = 7_000_000;
/** Límite por IP, en memoria (cada instancia del servidor lleva su propia cuenta). */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });

export async function POST(request: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return error(503, 'La lectura de capturas no está configurada en el servidor (falta ANTHROPIC_API_KEY).');

  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (rateLimited(ip)) return error(429, 'Demasiadas capturas seguidas. Espera unos minutos e inténtalo de nuevo.');

  let body: { image?: unknown; mediaType?: unknown };
  try {
    body = await request.json();
  } catch {
    return error(400, 'Cuerpo inválido: se esperaba JSON.');
  }
  const image = typeof body.image === 'string' ? body.image : '';
  const mediaType = typeof body.mediaType === 'string' ? body.mediaType : '';
  if (!image || !/^[A-Za-z0-9+/=\s]+$/.test(image.slice(0, 2000))) return error(400, 'Falta la imagen en base64.');
  if (image.length > MAX_BASE64) return error(413, 'La imagen es muy grande (máximo ~5 MB). Recórtala o comprímela.');
  if (!MEDIA_TYPES.includes(mediaType)) return error(400, 'Formato no soportado. Usa JPG, PNG, WEBP o GIF.');

  try {
    const bloques = await callClaude({
      apiKey,
      baseUrl: process.env.ANTHROPIC_BASE_URL,
      model: process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-5-5',
      base64: image,
      mediaType,
    });
    return Response.json({ bloques });
  } catch (e) {
    return error(502, e instanceof Error ? e.message : 'No se pudo analizar la imagen.');
  }
}
