import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { C } from '../theme';
import { FadeIn } from './anim';
import { Row } from './ui';

export function Header({ title, status, statusColor = C.muted, right }: { title: string; status?: string; statusColor?: string; right?: ReactNode }) {
  return (
    <FadeIn from={8}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ gap: 3, flex: 1 }}>
          <Text style={{ color: C.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.6 }}>{title}</Text>
          {status ? <Text style={{ color: statusColor, fontSize: 14, fontWeight: '500' }}>{status}</Text> : null}
        </View>
        {right}
      </Row>
    </FadeIn>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: C.surface2,
        borderWidth: 1,
        borderColor: C.borderStrong,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: C.text, fontWeight: '700', fontSize: size * 0.4 }}>{name.trim()[0]?.toUpperCase() ?? '?'}</Text>
    </View>
  );
}
