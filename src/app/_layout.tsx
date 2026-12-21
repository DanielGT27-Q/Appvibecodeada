import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ReminderSync } from '../components/ReminderSync';
import { C, useMounted } from '../components/ui';
import { View } from 'react-native';
import { StoreProvider } from '../lib/store';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.surface, text: C.text, border: C.border, primary: C.text },
};

export default function RootLayout() {
  // En la web, la página no se dibuja en el servidor: allá no están los datos del usuario
  // (viven en el navegador) y la fecha/hora es la del servidor. Se dibuja al montar.
  const mounted = useMounted();
  if (!mounted) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ThemeProvider value={theme}>
          <StatusBar style="light" />
          <ReminderSync />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="horario"
              options={{ headerShown: true, title: '', headerStyle: { backgroundColor: C.bg }, headerTintColor: C.text, headerShadowVisible: false }}
            />
            <Stack.Screen
              name="sesion/[fecha]"
              options={{ headerShown: true, title: '', headerStyle: { backgroundColor: C.bg }, headerTintColor: C.text, headerShadowVisible: false }}
            />
          </Stack>
        </ThemeProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
