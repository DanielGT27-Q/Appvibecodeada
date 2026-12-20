import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ReminderSync } from '../components/ReminderSync';
import { C } from '../components/ui';
import { StoreProvider } from '../lib/store';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.surface, text: C.text, border: C.border, primary: C.text },
};

export default function RootLayout() {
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
