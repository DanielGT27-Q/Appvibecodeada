import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { DISCIPLINE_INFO, LEVEL_EMOJI, LEVEL_NAMES } from '../lib/catalog';
import type { PlannedSession } from '../lib/types';
import { Badge, C, Card, H2, P, Row } from './ui';

export function SessionCard({ session, compact, done }: { session: PlannedSession; compact?: boolean; done?: boolean }) {
  const info = DISCIPLINE_INFO[session.discipline];
  return (
    <Pressable onPress={() => router.push({ pathname: '/sesion/[fecha]', params: { fecha: session.date } })}>
      <Card accent={info.color}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row>
            <Text style={{ fontSize: 22 }}>{info.emoji}</Text>
            <View>
              <Text style={{ color: info.color, fontWeight: '700', fontSize: 13 }}>{info.nombre.toUpperCase()}</Text>
              <H2>{session.titulo}</H2>
            </View>
          </Row>
          {done ? <Badge text="✓ Hecha" color={C.ok} /> : null}
        </Row>
        <Row wrap>
          <Badge text={`${LEVEL_EMOJI[session.level]} ${LEVEL_NAMES[session.level]}`} color={C.levels[session.level]} />
          <Badge text={`⏱ ${session.minutos} min`} color={C.muted} />
          <Badge text={`RPE ${session.rpeObjetivo}`} color={C.muted} />
          {session.expres ? <Badge text="Exprés" color={C.warn} /> : null}
        </Row>
        {!compact ? (
          <>
            <P muted>{session.enfoque}</P>
            {session.notas.map((n) => (
              <P key={n} style={{ color: C.warn, fontSize: 13 }}>
                • {n}
              </P>
            ))}
          </>
        ) : null}
      </Card>
    </Pressable>
  );
}
