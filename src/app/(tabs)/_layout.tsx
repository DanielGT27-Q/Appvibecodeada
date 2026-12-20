import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';
import { C } from '../../components/ui';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.border },
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
      }}
    >
      <Tabs.Screen name="hoy" options={{ title: 'Hoy', tabBarIcon: icon('🔥') }} />
      <Tabs.Screen name="semana" options={{ title: 'Semana', tabBarIcon: icon('📅') }} />
      <Tabs.Screen name="progreso" options={{ title: 'Progreso', tabBarIcon: icon('📈') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
