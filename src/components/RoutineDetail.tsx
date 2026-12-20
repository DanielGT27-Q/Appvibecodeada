import { Check, Info, TriangleAlert } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import type { PlannedSession } from '../lib/types';
import { C, DCOLOR } from '../theme';
import { FadeIn } from './anim';
import { P, Row, Small } from './ui';

export function prescription(b: PlannedSession['bloques'][number]): string | null {
  const parts = [
    b.series ? `${b.series} ${b.reps ? 'series' : 'rondas'}` : null,
    b.reps ? `× ${b.reps}` : null,
    b.descanso ? `· descanso ${b.descanso}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' ') : null;
}

/**
 * Rutina completa en forma de línea de tiempo.
 * Si se pasan `done` y `onToggle`, los bloques se pueden marcar.
 */
export function RoutineDetail({
  session,
  done,
  onToggle,
  animate = true,
}: {
  session: PlannedSession;
  done?: boolean[];
  onToggle?: (i: number) => void;
  animate?: boolean;
}) {
  const color = DCOLOR[session.discipline];
  const checkable = !!onToggle;
  return (
    <View style={{ gap: 14 }}>
      {session.notas.length ? (
        <View style={{ gap: 6 }}>
          {session.notas.map((n) => (
            <Row key={n} style={{ alignItems: 'flex-start' }}>
              <Info size={14} color={C.warn} style={{ marginTop: 2 }} />
              <Small color={C.warn} style={{ flex: 1 }}>
                {n}
              </Small>
            </Row>
          ))}
        </View>
      ) : null}

      <View>
        {session.bloques.map((b, i) => {
          const isDone = !!done?.[i];
          const last = i === session.bloques.length - 1;
          const presc = prescription(b);
          const content = (
            <Row style={{ alignItems: 'stretch' }} gap={14}>
              <View style={{ width: 22, alignItems: 'center' }}>
                <View
                  style={{
                    width: checkable ? 22 : 10,
                    height: checkable ? 22 : 10,
                    marginTop: checkable ? 0 : 6,
                    borderRadius: 11,
                    borderWidth: 2,
                    borderColor: isDone ? color : checkable ? C.faint : color,
                    backgroundColor: isDone ? color : checkable ? 'transparent' : C.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {isDone ? <Check size={13} color={C.bg} strokeWidth={3} /> : null}
                </View>
                {!last ? <View style={{ flex: 1, width: 2, backgroundColor: C.surface3, marginTop: 4 }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: last ? 0 : 18, gap: 3, opacity: isDone ? 0.5 : 1 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Text style={{ color: C.text, fontSize: 15, fontWeight: '600', flex: 1 }}>{b.nombre}</Text>
                  <Small style={{ fontVariant: ['tabular-nums'] }}>{b.min} min</Small>
                </Row>
                {presc ? <Text style={{ color, fontSize: 14, fontWeight: '600' }}>{presc}</Text> : null}
                {b.detalle ? <P muted style={{ fontSize: 14, lineHeight: 20 }}>{b.detalle}</P> : null}
              </View>
            </Row>
          );
          const node = checkable ? (
            <Pressable onPress={() => onToggle!(i)}>{content}</Pressable>
          ) : (
            content
          );
          return animate ? (
            <FadeIn key={`${b.nombre}-${i}`} delay={i * 45} from={8}>
              {node}
            </FadeIn>
          ) : (
            <View key={`${b.nombre}-${i}`}>{node}</View>
          );
        })}
      </View>

      {session.avisos.length ? (
        <View style={{ gap: 6, paddingTop: 4 }}>
          {session.avisos.map((a) => (
            <Row key={a} style={{ alignItems: 'flex-start' }}>
              <TriangleAlert size={14} color={C.muted} style={{ marginTop: 2 }} />
              <Small style={{ flex: 1 }}>{a}</Small>
            </Row>
          ))}
        </View>
      ) : null}
    </View>
  );
}
