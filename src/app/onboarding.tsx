import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { FadeIn } from '../components/anim';
import { DisciplineIcon } from '../components/icons';
import { BasicSection, DEFAULT_DRAFT, GoalsSection, WeekSection, type Draft } from '../components/ProfileSections';
import { Ring } from '../components/Ring';
import { Bar, Button, Card, Row, Screen, Small } from '../components/ui';
import { DISCIPLINE_INFO, LEVEL_NAMES } from '../lib/catalog';
import { todayISO } from '../lib/dates';
import { initialLevels } from '../lib/engine';
import { useStore } from '../lib/store';
import { C, DCOLOR } from '../theme';

const STEPS = [
  { t: 'Sobre ti', s: 'Para calibrar tu punto de partida.' },
  { t: 'Objetivos', s: 'Qué quieres entrenar y cuánto tiempo tienes.' },
  { t: 'Tu semana', s: 'Tu carga académica y laboral define el plan.' },
  { t: 'Tu punto de partida', s: 'El plan ajustará estos niveles con tus registros.' },
];

export default function Onboarding() {
  const { saveProfile } = useStore();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(DEFAULT_DRAFT);
  const levels = initialLevels(draft);
  const canNext = step !== 0 || draft.nombre.trim().length > 0;
  const last = step === STEPS.length - 1;

  const finish = () => {
    saveProfile({ ...draft, nombre: draft.nombre.trim(), creadoEn: todayISO() }, true);
    router.replace('/hoy');
  };

  return (
    <Screen maxWidth={620}>
      <View style={{ gap: 10 }}>
        <Text style={{ color: C.text, fontSize: 18, fontWeight: '700', letterSpacing: -0.3 }}>
          Ritmo<Text style={{ color: C.ok }}>.</Text>
        </Text>
        <Bar value={(step + 1) / STEPS.length} height={4} />
        <Small>
          Paso {step + 1} de {STEPS.length}
        </Small>
      </View>

      <FadeIn key={step} from={18}>
        <View style={{ gap: 22 }}>
          <View style={{ gap: 4 }}>
            <Text style={{ color: C.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.7 }}>{STEPS[step].t}</Text>
            <Small style={{ fontSize: 15 }}>{STEPS[step].s}</Small>
          </View>

          <Card style={{ padding: 20 }}>
            {step === 0 && <BasicSection draft={draft} set={setDraft} />}
            {step === 1 && <GoalsSection draft={draft} set={setDraft} />}
            {step === 2 && <WeekSection draft={draft} set={setDraft} />}
            {step === 3 && (
              <View style={{ gap: 16 }}>
                {draft.objetivos.map((d, i) => (
                  <Row key={d} style={{ justifyContent: 'space-between' }}>
                    <View style={{ gap: 3 }}>
                      <Text style={{ color: DCOLOR[d], fontSize: 16, fontWeight: '600' }}>{DISCIPLINE_INFO[d].largo}</Text>
                      <Small>
                        Nivel {levels[d] + 1}/4 · {LEVEL_NAMES[levels[d]]}
                      </Small>
                    </View>
                    <Ring progress={(levels[d] + 1) / 4} color={DCOLOR[d]} delay={i * 150}>
                      <DisciplineIcon d={d} size={18} color={C.text} />
                    </Ring>
                  </Row>
                ))}
                <View style={{ height: 1, backgroundColor: C.border }} />
                <Small style={{ fontSize: 12 }}>
                  Ritmo es una guía general y no reemplaza a un profesional de la salud. Si tienes alguna lesión o condición médica,
                  consulta antes de empezar.
                </Small>
              </View>
            )}
          </Card>
        </View>
      </FadeIn>

      <Row>
        {step > 0 ? <Button title="Atrás" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
        <Button
          title={last ? 'Empezar' : 'Siguiente'}
          disabled={!canNext}
          onPress={() => (last ? finish() : setStep(step + 1))}
          style={{ flex: 2 }}
        />
      </Row>
    </Screen>
  );
}
