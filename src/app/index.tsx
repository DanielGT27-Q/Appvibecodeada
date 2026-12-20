import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { C } from '../components/ui';
import { useStore } from '../lib/store';

export default function Index() {
  const { loaded, state } = useStore();
  if (!loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }
  return <Redirect href={state.profile ? '/hoy' : '/onboarding'} />;
}
