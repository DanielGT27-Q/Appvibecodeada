import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { SessionCard } from '../../components/SessionCard';
import { Button, C, Card, H1, H2, Label, P, Row, Scale, Screen } from '../../components/ui';
import { DISCIPLINE_INFO, LEVEL_NAMES } from '../../lib/catalog';
import { addDays, DIAS, startOfWeek, todayISO, weekdayOf } from '../../lib/dates';
import { generateWeekPlan, progressionSuggestions, readinessLabel, readinessScore } from '../../lib/engine';
import { useSessionFor } from '../../lib/hooks';
import { useStore } from '../../lib/store';
import type { Checkin } from '../../lib/types';

const QUESTIONS: { key: keyof Omit<Checkin, 'date'>; label: string; low: string; high: string }[] = [
  { key: 'sueno', label: '¿Cómo dormiste?', low: 'Fatal', high: 'Excelente' },
  { key: 'energia', label: 'Nivel de energía', low: 'Sin energía', high: 'A tope' },
  { key: 'dolor', label: 'Dolor muscular', low: 'Nada', high: 'Mucho' },
  { key: 'estres', label: 'Estrés (estudio/trabajo)', low: 'Tranquilo', high: 'Muy alto' },
];

export default function Hoy() {
  const { state, saveCheckin, setLevel } = useStore();
  const today = todayISO();
  const session = useSessionFor(today, today);
  const checkin = state.checkins[today];
  const [draft, setDraft] = useState<Partial<Checkin>>({});
  const [editing, setEditing] = useState(false);
  const doneToday = state.logs.some((l) => l.date === today);
  const suggestions = useMemo(() => progressionSuggestions(state), [state]);

  const next = useMemo(() => {
    if (session) return null;
    for (let i = 1; i <= 7; i++) {
      const d = addDays(today, i);
      const plan = generateWeekPlan(state, startOfWeek(d), today);
      const s = plan.days[weekdayOf(d)].session;
      if (s) return { date: d, s };
    }
    return null;
  }, [session, state, today]);

  const ws = startOfWeek(today);
  const flags = state.weekFlags[ws];
  const complete = QUESTIONS.every((q) => typeof draft[q.key] === 'number');
  const score = checkin ? readinessScore(checkin) : null;

  return (
    <Screen>
      <View>
        <P muted>{DIAS[weekdayOf(today)]}</P>
        <H1>Hola, {state.profile?.nombre ?? 'atleta'} 👋</H1>
      </View>

      {flags?.examenes || flags?.pesada ? (
        <Card accent={C.warn}>
          <P>{flags.examenes ? '📚 Semana de exámenes: plan más liviano.' : '⏳ Semana pesada: plan recortado.'}</P>
        </Card>
      ) : null}

      {checkin && !editing ? (
        <Card accent={readinessLabel(score!).color}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Label>Disponibilidad de hoy</Label>
              <H2 style={{ color: readinessLabel(score!).color }}>
                {score}/100 · {readinessLabel(score!).texto}
              </H2>
            </View>
          </Row>
          <Button
            title="Editar check-in"
            variant="ghost"
            onPress={() => {
              setDraft(checkin);
              setEditing(true);
            }}
          />
        </Card>
      ) : (
        <Card>
          <H2>Check-in de hoy</H2>
          <P muted style={{ fontSize: 13 }}>
            30 segundos para ajustar la sesión a cómo llegas hoy.
          </P>
          {QUESTIONS.map((q) => (
            <View key={q.key} style={{ gap: 6 }}>
              <Label>{q.label}</Label>
              <Scale value={draft[q.key] ?? null} onChange={(v) => setDraft({ ...draft, [q.key]: v })} />
              <Row style={{ justifyContent: 'space-between', width: 222 }}>
                <P muted style={{ fontSize: 11 }}>
                  {q.low}
                </P>
                <P muted style={{ fontSize: 11 }}>
                  {q.high}
                </P>
              </Row>
            </View>
          ))}
          <Button
            title="Guardar check-in"
            disabled={!complete}
            onPress={() => {
              saveCheckin({ ...(draft as Checkin), date: today });
              setEditing(false);
            }}
          />
        </Card>
      )}

      <H2 style={{ marginTop: 4 }}>{session ? 'Tu sesión de hoy' : 'Hoy es día de descanso'}</H2>
      {session ? (
        <SessionCard session={session} done={doneToday} />
      ) : (
        <Card>
          <P>Descansar también es entrenar: la adaptación ocurre durante la recuperación. 💤</P>
          {next ? (
            <P muted>
              Próxima sesión: {DIAS[weekdayOf(next.date)]} · {DISCIPLINE_INFO[next.s.discipline].nombre} · {next.s.titulo}
            </P>
          ) : null}
        </Card>
      )}

      {suggestions.map((s) => (
        <Card key={s.discipline} accent={s.tipo === 'subir' ? C.ok : C.warn}>
          <H2>
            {s.tipo === 'subir' ? '🚀' : '🛟'} {DISCIPLINE_INFO[s.discipline].nombre}: ¿{s.tipo} a {LEVEL_NAMES[s.nuevo]}?
          </H2>
          <P muted>{s.razon}</P>
          <Button title={`Sí, ${s.tipo} de nivel`} onPress={() => setLevel(s.discipline, s.nuevo)} />
        </Card>
      ))}

      <Button title="Ver plan de la semana" variant="secondary" onPress={() => router.push('/semana')} />
    </Screen>
  );
}
