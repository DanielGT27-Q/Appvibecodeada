import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { CalendarDays, ChartLine, House, User, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../../components/anim';
import { useWide } from '../../components/ui';
import { useStore } from '../../lib/store';
import { C, R } from '../../theme';

const ICONS: Record<string, LucideIcon> = { hoy: House, semana: CalendarDays, progreso: ChartLine, perfil: User };

function AppTabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const { state: app } = useStore();
  const items = state.routes.map((route, i) => ({
    key: route.key,
    name: route.name,
    title: descriptors[route.key]?.options.title ?? route.name,
    active: state.index === i,
  }));

  if (wide) {
    const nombre = app.profile?.nombre ?? '';
    return (
      <View style={{ width: 232, backgroundColor: C.bg, borderRightWidth: 1, borderRightColor: C.border, paddingVertical: 28, paddingHorizontal: 16, gap: 6 }}>
        <Text style={{ color: C.text, fontSize: 20, fontWeight: '700', letterSpacing: -0.4, paddingHorizontal: 12, marginBottom: 22 }}>
          Ritmo<Text style={{ color: C.ok }}>.</Text>
        </Text>
        {items.map((it) => {
          const Icon = ICONS[it.name] ?? House;
          return (
            <PressableScale key={it.key} onPress={() => navigateToTab(it.key)} scaleTo={0.97}>
              {({ hovered }) => (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 11,
                    paddingHorizontal: 12,
                    borderRadius: R.md,
                    backgroundColor: it.active ? C.surface2 : hovered ? C.surface : 'transparent',
                  }}
                >
                  <Icon size={18} color={it.active ? C.text : C.muted} />
                  <Text style={{ color: it.active ? C.text : C.muted, fontSize: 15, fontWeight: it.active ? '600' : '500' }}>{it.title}</Text>
                </View>
              )}
            </PressableScale>
          );
        })}
        <View style={{ flex: 1 }} />
        {nombre ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.surface3, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: C.text, fontWeight: '700' }}>{nombre[0]?.toUpperCase()}</Text>
            </View>
            <Text style={{ color: C.muted, fontSize: 14 }}>{nombre}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: C.surface,
        borderTopWidth: 1,
        borderTopColor: C.border,
        paddingBottom: Math.max(insets.bottom, 8),
        paddingTop: 8,
      }}
    >
      {items.map((it) => {
        const Icon = ICONS[it.name] ?? House;
        return (
          <PressableScale key={it.key} onPress={() => navigateToTab(it.key)} scaleTo={0.9} style={{ flex: 1 }}>
            <View style={{ alignItems: 'center', gap: 3, paddingVertical: 4 }}>
              <Icon size={20} color={it.active ? C.text : C.faint} />
              <Text style={{ color: it.active ? C.text : C.faint, fontSize: 11, fontWeight: '500' }}>{it.title}</Text>
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const wide = useWide();
  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        animation: 'fade',
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="hoy" options={{ title: 'Hoy' }} />
      <Tabs.Screen name="semana" options={{ title: 'Semana' }} />
      <Tabs.Screen name="progreso" options={{ title: 'Progreso' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
