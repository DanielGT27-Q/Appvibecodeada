import { router } from 'expo-router';
import { CalendarClock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Platform, Text, View } from 'react-native';
import { FadeIn } from '../../components/anim';
import { Avatar, Header } from '../../components/Header';
import { DisciplineIcon } from '../../components/icons';
import { BasicSection, DEFAULT_DRAFT, GoalsSection, WeekSection, type Draft } from '../../components/ProfileSections';
import { Button, Card, Chip, Columns, Label, Row, Screen, Small } from '../../components/ui';
import { DISCIPLINE_INFO, LEVEL_NAMES } from '../../lib/catalog';
import { useStore } from '../../lib/store';
import type { Level } from '../../lib/types';
import { DISCIPLINES } from '../../lib/types';
import { C, DCOLOR } from '../../theme';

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
    setTimeout(() => setSaved(false), 1600);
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
      <Header title="Perfil" status="Tus datos, objetivos y semana tipo" right={<Avatar name={state.profile?.nombre ?? '?'} />} />
      <Columns
        left={
          <>
            <FadeIn delay={40}>
              <Card>
                <Label>Semana tipo</Label>
                <WeekSection draft={draft} set={setDraft} />
              </Card>
            </FadeIn>
            <FadeIn delay={80}>
              <Card>
                <Label>Datos</Label>
                <BasicSection draft={draft} set={setDraft} />
              </Card>
            </FadeIn>
          </>
        }
        right={
          <>
            <FadeIn delay={30}>
              <Card>
                <Row gap={10}>
                  <CalendarClock size={18} color={C.text} />
                  <Text style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>Horario y recordatorios</Text>
                </Row>
                <Small>
                  {state.calendario ? 'Calendario conectado' : 'Sin calendario conectado'} ·{' '}
                  {state.recordatorios.activos ? `avisos ${state.recordatorios.minutosAntes} min antes` : 'avisos desactivados'}
                </Small>
                <Button title="Configurar horario" variant="secondary" onPress={() => router.push('/horario')} />
              </Card>
            </FadeIn>
            <FadeIn delay={60}>
              <Card>
                <Label>Objetivos</Label>
                <GoalsSection draft={draft} set={setDraft} />
              </Card>
            </FadeIn>
            <FadeIn delay={100}>
              <Card>
                <Label>Niveles</Label>
                <Small>Ajústalos a mano si el plan va muy fácil o muy duro.</Small>
                {DISCIPLINES.map((d) => (
                  <View key={d} style={{ gap: 8 }}>
                    <Row>
                      <DisciplineIcon d={d} size={15} />
                      <Text style={{ color: DCOLOR[d], fontWeight: '600' }}>{DISCIPLINE_INFO[d].nombre}</Text>
                    </Row>
                    <Row wrap gap={6}>
                      {([0, 1, 2, 3] as Level[]).map((l) => (
                        <Chip key={l} label={LEVEL_NAMES[l]} selected={state.levels[d] === l} color={DCOLOR[d]} onPress={() => setLevel(d, l)} />
                      ))}
                    </Row>
                  </View>
                ))}
              </Card>
            </FadeIn>
            <FadeIn delay={140}>
              <View style={{ gap: 10 }}>
                <Button title={saved ? 'Guardado' : 'Guardar cambios'} onPress={save} />
                <Button title="Borrar todos los datos" variant="danger" onPress={confirmReset} />
              </View>
            </FadeIn>
          </>
        }
      />
      <View style={{ height: 1 }} />
      <Small style={{ textAlign: 'center', color: C.faint, fontSize: 12 }}>Ritmo es una guía general y no reemplaza a un profesional de la salud.</Small>
    </Screen>
  );
}
