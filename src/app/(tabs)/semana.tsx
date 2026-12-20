import { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';
import { SessionCard } from '../../components/SessionCard';
import { Button, C, Card, H1, Label, P, Row, Screen } from '../../components/ui';
import { addDays, DIAS, formatShort, startOfWeek, todayISO } from '../../lib/dates';
import { adaptForToday, generateWeekPlan } from '../../lib/engine';
import { useStore } from '../../lib/store';

export default function Semana() {
  const { state, setWeekFlags } = useStore();
  const today = todayISO();
  const [offset, setOffset] = useState(0);
  const ws = addDays(startOfWeek(today), offset * 7);
  const plan = useMemo(() => generateWeekPlan(state, ws, today), [state, ws, today]);
  const flags = state.weekFlags[ws] ?? { examenes: false, pesada: false };
  const doneDates = new Set(state.logs.map((l) => l.date));
  const total = plan.days.reduce((s, d) => s + (d.session?.minutos ?? 0), 0);

  return (
    <Screen>
      <H1>Semana</H1>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button title="‹" variant="secondary" onPress={() => setOffset(offset - 1)} disabled={offset <= -4} />
        <View style={{ alignItems: 'center' }}>
          <P style={{ fontWeight: '700' }}>
            {formatShort(ws)} – {formatShort(addDays(ws, 6))}
          </P>
          <P muted style={{ fontSize: 13 }}>
            {offset === 0 ? 'Esta semana' : offset === 1 ? 'Próxima semana' : offset < 0 ? 'Semana pasada' : `En ${offset} semanas`}
          </P>
        </View>
        <Button title="›" variant="secondary" onPress={() => setOffset(offset + 1)} disabled={offset >= 4} />
      </Row>

      <Card>
        <Label>¿Cómo viene esta semana?</Label>
        <Row style={{ justifyContent: 'space-between' }}>
          <P>📚 Semana de exámenes / entregas</P>
          <Switch
            value={flags.examenes}
            onValueChange={(v) => setWeekFlags(ws, { examenes: v, pesada: v ? false : flags.pesada })}
            trackColor={{ true: C.warn, false: C.cardAlt }}
          />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <P>⏳ Semana pesada (más trabajo de lo normal)</P>
          <Switch
            value={flags.pesada}
            disabled={flags.examenes}
            onValueChange={(v) => setWeekFlags(ws, { ...flags, pesada: v })}
            trackColor={{ true: C.warn, false: C.cardAlt }}
          />
        </Row>
      </Card>

      {plan.notas.length ? (
        <Card accent={C.warn}>
          {plan.notas.map((n) => (
            <P key={n} style={{ fontSize: 14 }}>
              • {n}
            </P>
          ))}
        </Card>
      ) : null}

      <P muted>
        {plan.days.filter((d) => d.session).length} sesiones · {total} min en total
      </P>

      {plan.days.map((d) => {
        const s = d.session && state.profile ? adaptForToday(d.session, state.checkins[d.date], state.profile) : null;
        return (
          <View key={d.date} style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <P style={{ fontWeight: '700', color: d.date === today ? C.accent : C.text }}>
                {DIAS[d.weekday]} {formatShort(d.date)}
                {d.date === today ? ' · hoy' : ''}
              </P>
              <P muted style={{ fontSize: 13 }}>
                {d.disponible ? `${d.horasOcupadas} h ocupadas` : 'No disponible'}
              </P>
            </Row>
            {s ? (
              <SessionCard session={s} compact done={doneDates.has(d.date)} />
            ) : (
              <Card style={{ paddingVertical: 12 }}>
                <P muted>Descanso</P>
              </Card>
            )}
          </View>
        );
      })}
    </Screen>
  );
}
