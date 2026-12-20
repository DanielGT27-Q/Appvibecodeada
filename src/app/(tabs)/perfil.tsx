import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { BasicSection, DEFAULT_DRAFT, GoalsSection, WeekSection, type Draft } from '../../components/ProfileSections';
import { Button, C, Card, Chip, H1, H2, P, Row, Screen } from '../../components/ui';
import { DISCIPLINE_INFO, LEVEL_EMOJI, LEVEL_NAMES } from '../../lib/catalog';
import { useStore } from '../../lib/store';
import type { Level } from '../../lib/types';
import { DISCIPLINES } from '../../lib/types';

export default function Perfil() {
  const { state, saveProfile, setLevel, reset } = useStore();
  const [draft, setDraft] = useState<Draft>(state.profile ?? DEFAULT_DRAFT);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (state.profile) setDraft(state.profile);
  }, [state.profile]);

  const save = () => {
    if (!state.profile) return;
    saveProfile({ ...state.profile, ...draft });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const confirmReset = () => {
    const doReset = () => {
      reset();
      router.replace('/onboarding');
    };
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.('¿Borrar todos tus datos? No se puede deshacer.')) doReset();
    } else {
      Alert.alert('Borrar datos', '¿Borrar todos tus datos? No se puede deshacer.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar', style: 'destructive', onPress: doReset },
      ]);
    }
  };

  return (
    <Screen>
      <H1>Perfil</H1>

      <Card>
        <H2>Niveles</H2>
        <P muted style={{ fontSize: 13 }}>
          Ajústalos a mano si sientes que el plan va muy fácil o muy duro.
        </P>
        {DISCIPLINES.map((d) => (
          <View key={d} style={{ gap: 6 }}>
            <P style={{ fontWeight: '700' }}>
              {DISCIPLINE_INFO[d].emoji} {DISCIPLINE_INFO[d].nombre}
            </P>
            <Row wrap>
              {([0, 1, 2, 3] as Level[]).map((l) => (
                <Chip
                  key={l}
                  label={`${LEVEL_EMOJI[l]} ${LEVEL_NAMES[l]}`}
                  selected={state.levels[d] === l}
                  color={C.levels[l]}
                  onPress={() => setLevel(d, l)}
                />
              ))}
            </Row>
          </View>
        ))}
      </Card>

      <Card>
        <H2>Datos</H2>
        <BasicSection draft={draft} set={setDraft} />
      </Card>
      <Card>
        <H2>Objetivos</H2>
        <GoalsSection draft={draft} set={setDraft} />
      </Card>
      <Card>
        <H2>Semana tipo</H2>
        <WeekSection draft={draft} set={setDraft} />
      </Card>

      <Button title={saved ? '✓ Guardado' : 'Guardar cambios'} onPress={save} />
      <Button title="Borrar todos los datos" variant="danger" onPress={confirmReset} />
    </Screen>
  );
}
