import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Minus, Plus } from 'lucide-react-native';
import { C, R, WIDE } from '../theme';
import { PressableScale, useAnimatedNumber } from './anim';

export { C };

/**
 * En la web publicada la página se genera primero en el servidor, que no conoce
 * el ancho de la pantalla. Para que el primer dibujo coincida (y no haya errores
 * de hidratación), se asume "angosto" hasta que la app se monta en el navegador.
 */
let mountedOnce = Platform.OS !== 'web';
export function useMounted(): boolean {
  const [m, setM] = useState(mountedOnce);
  useEffect(() => {
    mountedOnce = true;
    setM(true);
  }, []);
  return m;
}

export function useWide(): boolean {
  const width = useWindowDimensions().width;
  return useMounted() && width >= WIDE;
}

/** Contenedor de página: centra el contenido y limita el ancho en escritorio. */
export function Screen({
  children,
  maxWidth = 1180,
  scrollRef,
}: {
  children: ReactNode;
  maxWidth?: number;
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  const insets = useSafeAreaInsets();
  const wide = useWide();
  return (
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{
        paddingTop: (wide ? 36 : insets.top + 14),
        paddingBottom: 48,
        paddingHorizontal: wide ? 40 : 16,
        alignItems: 'center',
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth, gap: wide ? 20 : 14 }}>{children}</View>
    </ScrollView>
  );
}

/** Dos columnas en escritorio, una en móvil. */
export function Columns({ left, right, ratio = 1.4 }: { left: ReactNode; right: ReactNode; ratio?: number }) {
  const wide = useWide();
  if (!wide) {
    return (
      <View style={{ gap: 14 }}>
        {left}
        {right}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
      <View style={{ flex: ratio, gap: 14 }}>{left}</View>
      <View style={{ flex: 1, gap: 14 }}>{right}</View>
    </View>
  );
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h2, style]}>{children}</Text>;
}
export function P({ children, muted, style, numberOfLines }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[s.p, muted && { color: C.muted }, style]}>
      {children}
    </Text>
  );
}
export function Small({ children, style, color }: { children: ReactNode; style?: StyleProp<TextStyle>; color?: string }) {
  return <Text style={[s.small, color ? { color } : null, style]}>{children}</Text>;
}
export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Card({
  children,
  style,
  selected,
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
  padded?: boolean;
}) {
  return (
    <View style={[s.card, !padded && { padding: 0 }, selected && { borderColor: C.borderStrong, backgroundColor: '#17171B' }, style]}>
      {children}
    </View>
  );
}

/** Tarjeta interna, como la del aviso "Entrenamiento terminado". */
export function Inset({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.inset, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: ReactNode;
}) {
  const bg = { primary: C.text, secondary: C.surface2, ghost: 'transparent', danger: 'rgba(255,122,122,0.1)' }[variant];
  const color = { primary: C.bg, secondary: C.text, ghost: C.muted, danger: C.danger }[variant];
  return (
    <PressableScale onPress={onPress} disabled={disabled} style={style}>
      {({ hovered }) => (
        <View
          style={[
            s.btn,
            { backgroundColor: bg },
            variant === 'secondary' && { borderWidth: 1, borderColor: hovered ? C.borderStrong : C.border },
            variant === 'primary' && hovered && { backgroundColor: '#FFFFFF' },
          ]}
        >
          {icon}
          <Text style={[s.btnText, { color }]}>{title}</Text>
        </View>
      )}
    </PressableScale>
  );
}

export function IconButton({ onPress, children, disabled }: { onPress: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <PressableScale onPress={onPress} disabled={disabled} scaleTo={0.9}>
      {({ hovered }) => <View style={[s.iconBtn, hovered && { borderColor: C.borderStrong }]}>{children}</View>}
    </PressableScale>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color = C.text,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string;
  icon?: ReactNode;
}) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.94}>
      {({ hovered }) => (
        <View
          style={[
            s.chip,
            hovered && { borderColor: 'rgba(255,255,255,0.18)' },
            selected && { backgroundColor: color + '1F', borderColor: color },
          ]}
        >
          {icon}
          <Text style={[s.chipText, selected && { color: C.text }]}>{label}</Text>
        </View>
      )}
    </PressableScale>
  );
}

export function Row({ children, style, wrap, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; wrap?: boolean; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Pill({ text, color = C.muted, icon }: { text: string; color?: string; icon?: ReactNode }) {
  return (
    <View style={[s.pill, { backgroundColor: color + '1A' }]}>
      {icon}
      <Text style={[s.pillText, { color }]}>{text}</Text>
    </View>
  );
}

/** Cuatro segmentos para el nivel (1/4 … 4/4). */
export function LevelBars({ level, color }: { level: number; color: string }) {
  return (
    <Row gap={3}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: i <= level ? color : C.surface3 }} />
      ))}
    </Row>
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
      <IconButton onPress={() => onChange(Math.max(min, value - step))} disabled={value <= min}>
        <Minus size={16} color={C.text} />
      </IconButton>
      <Text style={[s.p, { minWidth: 58, textAlign: 'center', fontWeight: '600', fontVariant: ['tabular-nums'] }]}>
        {value}
        {suffix}
      </Text>
      <IconButton onPress={() => onChange(Math.min(max, value + step))} disabled={value >= max}>
        <Plus size={16} color={C.text} />
      </IconButton>
    </Row>
  );
}

export function TimeStepper({
  value,
  onChange,
  step = 30,
  min = 0,
  max = 24 * 60,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format: (v: number) => string;
}) {
  return (
    <Row>
      <IconButton onPress={() => onChange(Math.max(min, value - step))} disabled={value <= min}>
        <Minus size={16} color={C.text} />
      </IconButton>
      <Text style={[s.p, { minWidth: 92, textAlign: 'center', fontWeight: '600', fontVariant: ['tabular-nums'] }]}>{format(value)}</Text>
      <IconButton onPress={() => onChange(Math.min(max, value + step))} disabled={value >= max}>
        <Plus size={16} color={C.text} />
      </IconButton>
    </Row>
  );
}

export function Scale({
  value,
  onChange,
  from = 1,
  to = 5,
  color = C.text,
}: {
  value: number | null;
  onChange: (v: number) => void;
  from?: number;
  to?: number;
  color?: string;
}) {
  const items = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const size = items.length > 5 ? 28 : 36;
  return (
    <Row gap={items.length > 5 ? 4 : 6} wrap>
      {items.map((n) => (
        <PressableScale key={n} onPress={() => onChange(n)} scaleTo={0.88}>
          {({ hovered }) => (
            <View
              style={[
                s.scaleItem,
                { width: size, height: size },
                hovered && { borderColor: 'rgba(255,255,255,0.2)' },
                value === n && { backgroundColor: color, borderColor: color },
              ]}
            >
              <Text style={[s.scaleText, value === n && { color: C.bg }]}>{n}</Text>
            </View>
          )}
        </PressableScale>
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
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        keyboardType={keyboardType}
        style={s.input}
      />
    </View>
  );
}

export function Toggle({ value, onChange, disabled, color = C.ok }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean; color?: string }) {
  const p = useAnimatedNumber(value ? 1 : 0, 220);
  return (
    <Pressable onPress={() => !disabled && onChange(!value)} style={{ opacity: disabled ? 0.4 : 1 }}>
      <View style={[s.toggle, { backgroundColor: value ? color : C.surface3 }]}>
        <View style={[s.knob, { transform: [{ translateX: p * 18 }] }]} />
      </View>
    </Pressable>
  );
}

export function Bar({ value, color = C.text, height = 6, delay = 0 }: { value: number; color?: string; height?: number; delay?: number }) {
  const v = useAnimatedNumber(Math.max(0, Math.min(1, value)), 900, delay);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: C.surface3, overflow: 'hidden' }}>
      <View style={{ width: `${v * 100}%`, height, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.border }} />;
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  h2: { color: C.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  p: { color: C.text, fontSize: 15, lineHeight: 21 },
  small: { color: C.muted, fontSize: 13, lineHeight: 18 },
  label: { color: C.muted, fontSize: 13, fontWeight: '500' },
  card: { backgroundColor: C.surface, borderRadius: R.lg, padding: 18, gap: 12, borderWidth: 1, borderColor: C.border },
  inset: { backgroundColor: C.surface2, borderRadius: R.md, padding: 14, gap: 6, borderWidth: 1, borderColor: C.border },
  btn: { paddingVertical: 13, paddingHorizontal: 18, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  btnText: { fontSize: 15, fontWeight: '600' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface2, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { color: C.muted, fontSize: 14, fontWeight: '500' },
  pill: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: R.pill, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5 },
  pillText: { fontSize: 12, fontWeight: '600' },
  scaleItem: { borderRadius: 10, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface2 },
  scaleText: { color: C.muted, fontWeight: '600', fontSize: 13 },
  input: { backgroundColor: C.surface2, color: C.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, borderWidth: 1, borderColor: C.border },
  toggle: { width: 42, height: 24, borderRadius: 12, padding: 3 },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
});
