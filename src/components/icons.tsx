import { Dumbbell, Gauge, HeartPulse, Zap, type LucideIcon } from 'lucide-react-native';
import type { Discipline } from '../lib/types';
import { DCOLOR } from '../theme';

export const DISCIPLINE_ICON: Record<Discipline, LucideIcon> = {
  fuerza: Dumbbell,
  cardio: HeartPulse,
  potencia: Zap,
  velocidad: Gauge,
};

export function DisciplineIcon({ d, size = 18, color }: { d: Discipline; size?: number; color?: string }) {
  const Icon = DISCIPLINE_ICON[d];
  return <Icon size={size} color={color ?? DCOLOR[d]} strokeWidth={2} />;
}
