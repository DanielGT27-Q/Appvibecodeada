/**
 * Cliente: envía la captura a la ruta del servidor /api/horario.
 * La clave de la API de Claude vive sólo en el servidor (ANTHROPIC_API_KEY).
 *
 * - En desarrollo (`npx expo start`) la ruta la sirve el propio servidor de Expo.
 * - En la web publicada (EAS Hosting) es la misma página.
 * - En el APK hay que indicar dónde está el servidor con EXPO_PUBLIC_API_URL
 *   (por ejemplo https://ritmo.expo.app). Es sólo una dirección, no un secreto.
 */
import type { WeeklyBlock } from './visionCore';

export type { WeeklyBlock } from './visionCore';
export { parseVisionResponse } from './visionCore';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export async function horarioDesdeImagen(base64: string, mediaType: string): Promise<WeeklyBlock[]> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/horario`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ image: base64, mediaType }),
    });
  } catch {
    throw new Error(
      API_URL
        ? `No se pudo conectar con ${API_URL}. Revisa tu conexión.`
        : 'No se pudo conectar con el servidor. Si es el APK, configura EXPO_PUBLIC_API_URL con la dirección de tu web publicada.',
    );
  }
  const data = (await res.json().catch(() => ({}))) as { bloques?: WeeklyBlock[]; error?: string };
  if (!res.ok || !data.bloques) throw new Error(data.error ?? `El servidor respondió ${res.status}.`);
  return data.bloques;
}
