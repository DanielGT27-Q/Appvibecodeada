import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { ND } from '../theme';

/** Aparece con fundido + desplazamiento. Se repite cada vez que la pantalla gana foco. */
export function FadeIn({
  children,
  delay = 0,
  from = 14,
  style,
}: {
  children: ReactNode;
  delay?: number;
  from?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const a = useRef(new Animated.Value(0)).current;
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    a.setValue(0);
    Animated.timing(a, {
      toValue: 1,
      duration: 460,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: ND,
    }).start();
  }, [focused, a, delay]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Botón/tarjeta con rebote al presionar y estado hover en escritorio. */
export function PressableScale({
  children,
  onPress,
  disabled,
  style,
  scaleTo = 0.975,
}: {
  children: ReactNode | ((s: { hovered: boolean }) => ReactNode);
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const [hovered, setHovered] = useState(false);
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: ND, speed: 40, bounciness: 7 }).start();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale: s }], opacity: disabled ? 0.4 : 1 }}>
        {typeof children === 'function' ? children({ hovered }) : children}
      </Animated.View>
    </Pressable>
  );
}

/** Contenedor que se despliega animando su altura. */
export function Collapsible({ open, children, duration = 300 }: { open: boolean; children: ReactNode; duration?: number }) {
  const [h, setH] = useState(0);
  const a = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(a, {
      toValue: open ? 1 : 0,
      duration,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: false,
    }).start();
  }, [open, a, duration]);
  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      style={{ overflow: 'hidden', height: a.interpolate({ inputRange: [0, 1], outputRange: [0, h] }), opacity: a }}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0 }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}

/** Número que se anima hacia `target`. */
export function useAnimatedNumber(target: number, duration = 900, delay = 0): number {
  const a = useRef(new Animated.Value(0)).current;
  const [v, setV] = useState(0);
  const focused = useIsFocused();
  useEffect(() => {
    const id = a.addListener(({ value }) => setV(value));
    return () => a.removeListener(id);
  }, [a]);
  useEffect(() => {
    if (!focused) return;
    a.setValue(0);
    Animated.timing(a, { toValue: target, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [target, focused, a, duration, delay]);
  return v;
}

/** Rotación animada (por ejemplo, para el chevron de un acordeón). */
export function Rotate({ on, children, deg = 180 }: { on: boolean; children: ReactNode; deg?: number }) {
  const a = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: on ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [on, a]);
  return (
    <Animated.View style={{ transform: [{ rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${deg}deg`] }) }] }}>
      {children}
    </Animated.View>
  );
}
