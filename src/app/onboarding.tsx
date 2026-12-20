import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BasicSection, DEFAULT_DRAFT, GoalsSection, WeekSection, type Draft } from '../components/ProfileSections';
import { Bar, Button, C, Card, H1, P, Row, Screen } from '../components/ui';
import { DISCIPLINE_INFO, LEVEL_EMOJI, LEVEL_NAMES } from '../lib/catalog';
import { initialLevels } from '../lib/engine';
import { todayISO } from '../lib/dates';
import { useStore } from '../lib/store';

const STEPS = ['Sobre ti', 'Objetivos', 'Tu semana', 'Tu punto de partida'];

export default function Onboarding() {
  const { saveProfile } = useStore();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(DEFAULT_DRAFT);
  const levels = initialLevels(draft);
  const canNext = step !== 0 || draft.nombre.trim().length > 0;

  const finish = () => {
    saveProfile({ ...draft, nombre: draft.nombre.trim(), creadoEn: todayISO() }, true);
    router.replace('/hoy');
  };

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <Text style={{ color: C.accent, fontWeight: '800', letterSpacing: 1 }}>RITMO</Text>
        <H1>{STEPS[step]}</H1>
        <P muted>
          Paso {step + 1} de {STEPS.length}
        </P>
        <Bar value={(step + 1) / STEPS.length} />
      </View>

      {step === 0 && <BasicSection draft={draft} set={setDraft} />}
      {step === 1 && <GoalsSection draft={draft} set={setDraft} />}
      {step === 2 && <WeekSection draft={draft} set={setDraft} />}
      {step === 3 && (
        <View style={{ gap: 12 }}>
          <P muted>Estos son tus niveles iniciales. El plan los ajustará según cómo registres tus sesiones.</P>
          {draft.objetivos.map((d) => (
            <Card key={d} accent={DISCIPLINE_INFO[d].color}>
              <Row style={{ justifyContent: 'space-between' }}>
                <P style={{ fontWeight: '700' }}>
                  {DISCIPLINE_INFO[d].emoji} {DISCIPLINE_INFO[d].nombre}
                </P>
                <P style={{ color: C.levels[levels[d]], fontWeight: '700' }}>
                  {LEVEL_EMOJI[levels[d]]} {LEVEL_NAMES[levels[d]]}
                </P>
              </Row>
            </Card>
          ))}
          <Card>
            <P muted style={{ fontSize: 13 }}>
              Ritmo es una guía general y no reemplaza a un profesional de la salud. Si tienes alguna lesión o condición médica,
              consulta antes de empezar.
            </P>
          </Card>
        </View>
      )}

      <Row style={{ marginTop: 8 }}>
        {step > 0 ? <Button title="Atrás" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
        <Button
          title={step === STEPS.length - 1 ? 'Empezar' : 'Siguiente'}
          disabled={!canNext}
          onPress={() => (step === STEPS.length - 1 ? finish() : setStep(step + 1))}
          style={{ flex: 2 }}
        />
      </Row>
    </Screen>
  );
}
