import { Platform } from 'react-native';
import type { Discipline } from './lib/types';

export const C = {
  bg: '#09090B',
  surface: '#131316',
  surface2: '#1B1B1F',
  surface3: '#242429',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.28)',
  text: '#F4F4F6',
  muted: '#8B8B94',
  faint: '#55555C',
  ok: '#7EE2B8',
  warn: '#F5C26B',
  danger: '#FF7A7A',
  info: '#8FB8FF',
};

export const DCOLOR: Record<Discipline, string> = {
  fuerza: '#FF8A9B',
  cardio: '#7EE2B8',
  potencia: '#FFC56E',
  velocidad: '#A99BFF',
};

export const R = { sm: 8, md: 14, lg: 20, pill: 999 };

/** El driver nativo no existe en web. */
export const ND = Platform.OS !== 'web';

export const WIDE = 900;
