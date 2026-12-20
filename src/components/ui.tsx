import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const C = {
  bg: '#0F1115',
  card: '#1A1D24',
  cardAlt: '#232733',
  border: '#2C313D',
  text: '#F2F4F8',
  muted: '#9AA3B2',
  accent: '#FF5A36',
  ok: '#3DDC97',
  warn: '#FFB020',
  danger: '#FF4D4F',
  levels: ['#3DDC97', '#FFD23F', '#FF5A36', '#B36BFF'],
};

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: insets.top + 12, paddingBottom: 32, paddingHorizontal: 16 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: C.bg }, pad]}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[pad, { gap: 14 }]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return <Text style={s.h1}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.h2, style]}>{children}</Text>;
}
export function P({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: TextStyle }) {
  return <Text style={[s.p, muted && { color: C.muted }, style]}>{children}</Text>;
}

export function Card({ children, style, accent }: { children: ReactNode; style?: ViewStyle; accent?: string }) {
  return <View style={[s.card, accent ? { borderLeftWidth: 4, borderLeftColor: accent } : null, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const bg = { primary: C.accent, secondary: C.cardAlt, ghost: 'transparent', danger: '#3A1D20' }[variant];
  const color = variant === 'danger' ? C.danger : variant === 'ghost' ? C.muted : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }, style]}
    >
      <Text style={[s.btnText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color = C.accent }: { label: string; selected?: boolean; onPress?: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, selected && { backgroundColor: color + '33', borderColor: color }]}>
      <Text style={[s.chipText, selected && { color: C.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style, wrap }: { children: ReactNode; style?: ViewStyle; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={[s.badge, { backgroundColor: color + '26' }]}>
      <Text style={[s.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  suffix = '',
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <Row>
      <Pressable style={s.stepBtn} onPress={() => onChange(Math.max(min, value - step))}>
        <Text style={s.stepText}>−</Text>
      </Pressable>
      <Text style={[s.p, { minWidth: 56, textAlign: 'center', fontWeight: '700' }]}>
        {value}
        {suffix}
      </Text>
      <Pressable style={s.stepBtn} onPress={() => onChange(Math.min(max, value + step))}>
        <Text style={s.stepText}>+</Text>
      </Pressable>
    </Row>
  );
}

export function Scale({
  value,
  onChange,
  from = 1,
  to = 5,
  color = C.accent,
}: {
  value: number | null;
  onChange: (v: number) => void;
  from?: number;
  to?: number;
  color?: string;
}) {
  const items = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const size = items.length > 5 ? 28 : 38;
  return (
    <Row style={{ gap: items.length > 5 ? 4 : 6 }} wrap>
      {items.map((n) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          style={[s.scaleItem, { width: size, height: size }, value === n && { backgroundColor: color, borderColor: color }]}
        >
          <Text style={[s.scaleText, value === n && { color: '#0F1115' }]}>{n}</Text>
        </Pressable>
      ))}
    </Row>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric';
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#5C6370"
        keyboardType={keyboardType}
        style={s.input}
      />
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Bar({ value, color = C.accent, height = 8 }: { value: number; color?: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height, backgroundColor: C.cardAlt, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 28, fontWeight: '800' },
  h2: { color: C.text, fontSize: 18, fontWeight: '700' },
  p: { color: C.text, fontSize: 15, lineHeight: 21 },
  label: { color: C.muted, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: C.border },
  btn: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center' },
  btnText: { fontSize: 16, fontWeight: '700' },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipText: { color: C.muted, fontSize: 14, fontWeight: '600' },
  badge: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  stepBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.cardAlt, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: C.text, fontSize: 20, fontWeight: '700' },
  scaleItem: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  scaleText: { color: C.muted, fontWeight: '700' },
  input: { backgroundColor: C.cardAlt, color: C.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16, borderWidth: 1, borderColor: C.border },
});
